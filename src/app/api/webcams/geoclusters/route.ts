import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getClusterIndex, getClustersInBounds } from '@/lib/clustering';
import { getImageUrl } from '@/lib/utils/cdn';
import type { WebcamCoordinates } from '@/lib/types/webcam';

/**
 * GET /api/webcams/geoclusters
 * 
 * Returns clustered webcam locations for map rendering
 * 
 * Query params:
 * - bbox: Bounding box as "minLng,minLat,maxLng,maxLat" (required)
 * - zoom: Zoom level 0-20 (required)
 * - active: Filter by active status (optional, default: true)
 * 
 * Example: /api/webcams/geoclusters?bbox=-4,40,-3,41&zoom=10
 */
export async function GET(request: NextRequest) {
    try {
        const searchParams = request.nextUrl.searchParams;

        // Parse bounding box
        const bboxParam = searchParams.get('bbox');
        if (!bboxParam) {
            return NextResponse.json(
                { error: 'Missing required parameter: bbox' },
                { status: 400 }
            );
        }

        const bboxParts = bboxParam.split(',').map(Number);
        if (bboxParts.length !== 4 || bboxParts.some(isNaN)) {
            return NextResponse.json(
                { error: 'Invalid bbox format. Expected: minLng,minLat,maxLng,maxLat' },
                { status: 400 }
            );
        }

        const bbox: [number, number, number, number] = [
            bboxParts[0], // minLng
            bboxParts[1], // minLat
            bboxParts[2], // maxLng
            bboxParts[3], // maxLat
        ];

        // Parse zoom level
        const zoomParam = searchParams.get('zoom');
        if (!zoomParam) {
            return NextResponse.json(
                { error: 'Missing required parameter: zoom' },
                { status: 400 }
            );
        }

        const zoom = parseInt(zoomParam);
        if (isNaN(zoom) || zoom < 0 || zoom > 20) {
            return NextResponse.json(
                { error: 'Invalid zoom level. Expected: 0-20' },
                { status: 400 }
            );
        }

        // Parse active filter
        const activeParam = searchParams.get('active');
        const activeOnly = activeParam !== 'false' && activeParam !== 'all';

        // Fetch webcams with coordinates from database
        const webcams = await prisma.webcam.findMany({
            where: {
                active: activeOnly ? true : undefined,
                latitude: { not: null },
                longitude: { not: null },
            },
            select: {
                id: true,
                name: true,
                latitude: true,
                longitude: true,
                active: true,
                snapshots: {
                    orderBy: { capturedAt: 'desc' },
                    take: 1,
                    select: {
                        s3Url: true,
                    },
                },
            },
        });

        // Transform to coordinate format
        const coordinates: WebcamCoordinates[] = webcams
            .filter((w) => w.latitude !== null && w.longitude !== null)
            .map((w) => ({
                id: w.id,
                name: w.name,
                latitude: w.latitude!,
                longitude: w.longitude!,
                active: w.active,
                thumbnailUrl: w.snapshots[0] ? getImageUrl(w.snapshots[0].s3Url) : undefined,
            }));

        // Get or create cluster index
        const clusterIndex = getClusterIndex(coordinates);

        // Get clusters for the requested bounds
        const clusters = getClustersInBounds(clusterIndex, bbox, zoom);

        return NextResponse.json({
            clusters,
            total: coordinates.length,
            zoom,
        });
    } catch (error) {
        if (process.env.NODE_ENV === 'development') {
            console.error('Geoclustering API Error:', error);
        }
        return NextResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
        );
    }
}
