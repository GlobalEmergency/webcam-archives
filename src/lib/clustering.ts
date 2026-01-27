import Supercluster from 'supercluster';
import type { WebcamCoordinates, MapPoint, ClusterPoint, WebcamPoint } from './types/webcam';

// Cache configuration
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
let clusterCache: {
    index: Supercluster<WebcamCoordinates>;
    timestamp: number;
} | null = null;

/**
 * Create or retrieve cached Supercluster index
 */
export function getClusterIndex(
    webcams: WebcamCoordinates[]
): Supercluster<WebcamCoordinates> {
    const now = Date.now();

    // Return cached index if still valid
    if (clusterCache && now - clusterCache.timestamp < CACHE_TTL_MS) {
        return clusterCache.index;
    }

    // Create new Supercluster index
    const index = new Supercluster<WebcamCoordinates>({
        radius: 60, // Cluster radius in pixels
        maxZoom: 16, // Max zoom to cluster points on
        minZoom: 0,
        minPoints: 2, // Minimum points to form a cluster
    });

    // Convert webcams to GeoJSON features
    const features = webcams.map((webcam) => ({
        type: 'Feature' as const,
        properties: webcam,
        geometry: {
            type: 'Point' as const,
            coordinates: [webcam.longitude, webcam.latitude] as [number, number],
        },
    }));

    index.load(features);

    // Update cache
    clusterCache = {
        index,
        timestamp: now,
    };

    return index;
}

/**
 * Get clusters and points for a given bounding box and zoom level
 */
export function getClustersInBounds(
    index: Supercluster<WebcamCoordinates>,
    bbox: [number, number, number, number],
    zoom: number
): MapPoint[] {
    const clusters = index.getClusters(bbox, zoom);

    return clusters.map((cluster) => {
        const [longitude, latitude] = cluster.geometry.coordinates;
        const props = cluster.properties as any; // Supercluster adds dynamic properties

        if (props.cluster) {
            // This is a cluster
            const clusterId = cluster.id as number;
            const expansionZoom = index.getClusterExpansionZoom(clusterId);

            return {
                type: 'cluster',
                id: `cluster_${clusterId}`,
                latitude,
                longitude,
                count: props.point_count || 0,
                expansionZoom,
            } as ClusterPoint;
        } else {
            // This is an individual webcam point
            const webcam = props as WebcamCoordinates;
            return {
                type: 'webcam',
                id: webcam.id,
                latitude,
                longitude,
                webcam,
            } as WebcamPoint;
        }
    });
}

/**
 * Invalidate the cluster cache (call when webcams are added/removed/updated)
 */
export function invalidateClusterCache(): void {
    clusterCache = null;
}
