import pg from 'pg';

/**
 * PostGIS-based spatial clustering for webcams
 * Uses grid-based clustering with ST_SnapToGrid for efficient server-side clustering
 */

export interface GeoClusterResult {
  type: 'cluster' | 'webcam';
  id: string;
  latitude: number;
  longitude: number;
  count: number;
  webcam?: {
    id: string;
    name: string;
    latitude: number;
    longitude: number;
    active: boolean;
    thumbnailUrl?: string;
    capturedAt?: string;
  };
  expansionZoom?: number;
}

export interface BBox {
  minLng: number;
  minLat: number;
  maxLng: number;
  maxLat: number;
}

/**
 * Calculate grid cell size based on zoom level
 * At zoom 0, cell size is ~40 degrees (world view)
 * At zoom 20, cell size is ~0.00001 degrees (street level)
 */
function getGridCellSize(zoom: number): number {
  // Base cell size at zoom 0, halving with each zoom level
  // This creates a smooth transition from world view to street level
  const baseCellSize = 40;
  return baseCellSize / Math.pow(2, zoom);
}

/**
 * Calculate the next zoom level where clusters would expand
 */
function getExpansionZoom(count: number, currentZoom: number): number {
  // Estimate how many zoom levels needed to show individual points
  // Based on count and current density
  const zoomIncrement = Math.ceil(Math.log2(count));
  return Math.min(currentZoom + zoomIncrement, 18);
}

/**
 * Fetch clustered webcams using PostGIS grid-based clustering
 * This is much faster than client-side clustering as it:
 * 1. Filters by bounding box using spatial index (GIST)
 * 2. Performs clustering in PostgreSQL
 * 3. Returns only aggregated results
 */
export async function getGeoClusters(
  pool: pg.Pool,
  bbox: BBox,
  zoom: number,
  activeOnly: boolean = true
): Promise<GeoClusterResult[]> {
  const cellSize = getGridCellSize(zoom);

  // At high zoom levels (>=16), return individual webcams instead of clusters
  if (zoom >= 16) {
    return getIndividualWebcams(pool, bbox, activeOnly);
  }

  const query = `
        WITH webcams_in_bounds AS (
            SELECT
                w.id,
                w.name,
                w.latitude,
                w.longitude,
                w.active,
                w.location,
                s.s3_url as thumbnail_url,
                s.captured_at,
                ST_SnapToGrid(w.location, $5) as grid_cell
            FROM webcams w
            LEFT JOIN LATERAL (
                SELECT s3_url, captured_at
                FROM snapshots
                WHERE webcam_id = w.id
                ORDER BY captured_at DESC
                LIMIT 1
            ) s ON true
            WHERE w.location IS NOT NULL
              AND ST_Within(
                  w.location,
                  ST_MakeEnvelope($1, $2, $3, $4, 4326)
              )
              ${activeOnly ? 'AND w.active = true' : ''}
        ),
        clustered AS (
            SELECT
                grid_cell,
                COUNT(*) as point_count,
                ST_X(ST_Centroid(ST_Collect(location))) as center_lng,
                ST_Y(ST_Centroid(ST_Collect(location))) as center_lat,
                CASE
                    WHEN COUNT(*) = 1 THEN (array_agg(id))[1]
                    ELSE NULL
                END as single_id,
                CASE
                    WHEN COUNT(*) = 1 THEN (array_agg(name))[1]
                    ELSE NULL
                END as single_name,
                CASE
                    WHEN COUNT(*) = 1 THEN (array_agg(latitude))[1]
                    ELSE NULL
                END as single_lat,
                CASE
                    WHEN COUNT(*) = 1 THEN (array_agg(longitude))[1]
                    ELSE NULL
                END as single_lng,
                CASE
                    WHEN COUNT(*) = 1 THEN (array_agg(active))[1]
                    ELSE NULL
                END as single_active,
                CASE
                    WHEN COUNT(*) = 1 THEN (array_agg(thumbnail_url))[1]
                    ELSE NULL
                END as single_thumbnail,
                CASE
                    WHEN COUNT(*) = 1 THEN (array_agg(captured_at))[1]
                    ELSE NULL
                END as single_captured_at
            FROM webcams_in_bounds
            GROUP BY grid_cell
        )
        SELECT
            point_count,
            center_lng,
            center_lat,
            single_id,
            single_name,
            single_lat,
            single_lng,
            single_active,
            single_thumbnail,
            single_captured_at
        FROM clustered
        ORDER BY point_count DESC
    `;

  const result = await pool.query(query, [
    bbox.minLng,
    bbox.minLat,
    bbox.maxLng,
    bbox.maxLat,
    cellSize,
  ]);

  return result.rows.map((row, index) => {
    const count = parseInt(row.point_count, 10);

    if (count === 1 && row.single_id) {
      // Single webcam - return as webcam point
      return {
        type: 'webcam' as const,
        id: row.single_id,
        latitude: parseFloat(row.single_lat),
        longitude: parseFloat(row.single_lng),
        count: 1,
        webcam: {
          id: row.single_id,
          name: row.single_name,
          latitude: parseFloat(row.single_lat),
          longitude: parseFloat(row.single_lng),
          active: row.single_active,
          thumbnailUrl: row.single_thumbnail || undefined,
          capturedAt: row.single_captured_at ? row.single_captured_at.toISOString() : undefined,
        },
      };
    } else {
      // Cluster - return as cluster point
      return {
        type: 'cluster' as const,
        id: `cluster_${index}_${zoom}`,
        latitude: parseFloat(row.center_lat),
        longitude: parseFloat(row.center_lng),
        count,
        expansionZoom: getExpansionZoom(count, zoom),
      };
    }
  });
}

/**
 * Fetch individual webcams without clustering (for high zoom levels)
 */
async function getIndividualWebcams(
  pool: pg.Pool,
  bbox: BBox,
  activeOnly: boolean
): Promise<GeoClusterResult[]> {
  const query = `
        SELECT
            w.id,
            w.name,
            w.latitude,
            w.longitude,
            w.active,
            s.s3_url as thumbnail_url,
            s.captured_at
        FROM webcams w
        LEFT JOIN LATERAL (
            SELECT s3_url, captured_at
            FROM snapshots
            WHERE webcam_id = w.id
            ORDER BY captured_at DESC
            LIMIT 1
        ) s ON true
        WHERE w.location IS NOT NULL
          AND ST_Within(
              w.location,
              ST_MakeEnvelope($1, $2, $3, $4, 4326)
          )
          ${activeOnly ? 'AND w.active = true' : ''}
        ORDER BY w.name
        LIMIT 500
    `;

  const result = await pool.query(query, [bbox.minLng, bbox.minLat, bbox.maxLng, bbox.maxLat]);

  return result.rows.map((row) => ({
    type: 'webcam' as const,
    id: row.id,
    latitude: parseFloat(row.latitude),
    longitude: parseFloat(row.longitude),
    count: 1,
    webcam: {
      id: row.id,
      name: row.name,
      latitude: parseFloat(row.latitude),
      longitude: parseFloat(row.longitude),
      active: row.active,
      thumbnailUrl: row.thumbnail_url || undefined,
      capturedAt: row.captured_at ? row.captured_at.toISOString() : undefined,
    },
  }));
}

/**
 * Get total count of webcams in bounds (for stats)
 */
export async function getWebcamCountInBounds(
  pool: pg.Pool,
  bbox: BBox,
  activeOnly: boolean = true
): Promise<number> {
  const query = `
        SELECT COUNT(*) as total
        FROM webcams
        WHERE location IS NOT NULL
          AND ST_Within(
              location,
              ST_MakeEnvelope($1, $2, $3, $4, 4326)
          )
          ${activeOnly ? 'AND active = true' : ''}
    `;

  const result = await pool.query(query, [bbox.minLng, bbox.minLat, bbox.maxLng, bbox.maxLat]);

  return parseInt(result.rows[0].total, 10);
}
