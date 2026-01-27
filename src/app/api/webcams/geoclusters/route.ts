import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/lib/prisma';
import { getGeoClusters, getWebcamCountInBounds, type BBox } from '@/lib/geo-clustering';
import { getImageUrl } from '@/lib/utils/cdn';

/**
 * GET /api/webcams/geoclusters
 *
 * Returns clustered webcam locations for map rendering using PostGIS
 *
 * Query params:
 * - bbox: Bounding box as "minLng,minLat,maxLng,maxLat" (required)
 * - zoom: Zoom level 0-20 (required)
 * - active: Filter by active status (optional, default: true)
 *
 * Example: /api/webcams/geoclusters?bbox=-4,40,-3,41&zoom=10
 *
 * Performance: Uses PostGIS spatial index (GIST) and server-side clustering
 * for sub-100ms response times regardless of dataset size.
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;

    // Parse bounding box
    const bboxParam = searchParams.get('bbox');
    if (!bboxParam) {
      return NextResponse.json({ error: 'Missing required parameter: bbox' }, { status: 400 });
    }

    const bboxParts = bboxParam.split(',').map(Number);
    if (bboxParts.length !== 4 || bboxParts.some(isNaN)) {
      return NextResponse.json(
        { error: 'Invalid bbox format. Expected: minLng,minLat,maxLng,maxLat' },
        { status: 400 }
      );
    }

    const bbox: BBox = {
      minLng: bboxParts[0],
      minLat: bboxParts[1],
      maxLng: bboxParts[2],
      maxLat: bboxParts[3],
    };

    // Validate bbox values
    if (bbox.minLng > bbox.maxLng || bbox.minLat > bbox.maxLat) {
      return NextResponse.json(
        { error: 'Invalid bbox: min values must be less than max values' },
        { status: 400 }
      );
    }

    // Parse zoom level
    const zoomParam = searchParams.get('zoom');
    if (!zoomParam) {
      return NextResponse.json({ error: 'Missing required parameter: zoom' }, { status: 400 });
    }

    const zoom = parseInt(zoomParam);
    if (isNaN(zoom) || zoom < 0 || zoom > 20) {
      return NextResponse.json({ error: 'Invalid zoom level. Expected: 0-20' }, { status: 400 });
    }

    // Parse active filter
    const activeParam = searchParams.get('active');
    const activeOnly = activeParam !== 'false' && activeParam !== 'all';

    // Get PostgreSQL connection pool
    const pool = getPool();

    // Fetch clusters using PostGIS
    const clusters = await getGeoClusters(pool, bbox, zoom, activeOnly);

    // Transform thumbnail URLs
    const transformedClusters = clusters.map((cluster) => {
      if (cluster.type === 'webcam' && cluster.webcam?.thumbnailUrl) {
        return {
          ...cluster,
          webcam: {
            ...cluster.webcam,
            thumbnailUrl: getImageUrl(cluster.webcam.thumbnailUrl),
          },
        };
      }
      return cluster;
    });

    // Get total count for stats (cached query, very fast with spatial index)
    const total = await getWebcamCountInBounds(pool, bbox, activeOnly);

    return NextResponse.json({
      clusters: transformedClusters,
      total,
      zoom,
    });
  } catch (error) {
    console.error('Geoclustering API Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
