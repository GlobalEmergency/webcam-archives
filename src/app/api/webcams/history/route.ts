import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { transformSnapshotsArray } from '@/lib/utils/cdn';

export async function GET(req: NextRequest) {
    try {
        const searchParams = req.nextUrl.searchParams;
        const timestamp = searchParams.get('timestamp');
        const webcamIdsParam = searchParams.get('webcamIds');

        if (!webcamIdsParam || !timestamp) {
            return NextResponse.json(
                { error: 'Invalid parameters. Required: timestamp and webcamIds (comma separated)' },
                { status: 400 }
            );
        }

        const webcamIds = webcamIdsParam.split(',');
        const targetDate = new Date(timestamp);

        // Fetch the most recent snapshot before the target date for each webcam
        const snapshotsPromises = webcamIds.map(async (webcamId) => {
            const snapshot = await prisma.snapshot.findFirst({
                where: {
                    webcamId: webcamId,
                    capturedAt: {
                        lte: targetDate, // Less than or equal to target date
                    },
                },
                orderBy: {
                    capturedAt: 'desc',
                },
                take: 1,
            });

            return {
                webcamId,
                snapshot: snapshot ? transformSnapshotsArray([snapshot])[0] : null,
            };
        });

        const results = await Promise.all(snapshotsPromises);

        // Convert array to map for easier frontend consumption
        const snapshotsMap = results.reduce((acc, curr) => {
            if (curr.snapshot) {
                acc[curr.webcamId] = curr.snapshot;
            }
            return acc;
        }, {} as Record<string, any>);

        return NextResponse.json({ snapshots: snapshotsMap }, {
            headers: {
                'Cache-Control': 'public, max-age=31536000, immutable',
            },
        });
    } catch (error) {
        console.error('Error fetching historical snapshots:', error);
        return NextResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
        );
    }
}
