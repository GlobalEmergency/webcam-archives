import { prisma } from '../../../lib/prisma.js';
import { getSignedS3Url } from '../../../lib/s3.js';
import { corsHeaders, schemas } from '../../../lib/middleware.js';

export default async function handler(req, res) {
    corsHeaders(req, res);

    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const { webcamId, limit = '50', offset = '0' } = req.query;

    // Validate webcamId
    const webcamIdValidation = schemas.webcamId.safeParse(webcamId);
    if (!webcamIdValidation.success) {
        return res.status(400).json({
            error: 'Invalid webcam ID format',
            details: webcamIdValidation.error.errors,
        });
    }

    // Validate pagination parameters
    const paginationValidation = schemas.pagination.safeParse({ limit, offset });
    if (!paginationValidation.success) {
        return res.status(400).json({
            error: 'Invalid pagination parameters',
            details: paginationValidation.error.errors,
        });
    }

    const validatedLimit = paginationValidation.data.limit || 50;
    const validatedOffset = paginationValidation.data.offset || 0;

    try {
        // Fetch snapshots and total count in parallel
        const [snapshots, total] = await Promise.all([
            prisma.snapshot.findMany({
                where: { webcamId },
                orderBy: { capturedAt: 'desc' },
                take: validatedLimit,
                skip: validatedOffset,
            }),
            prisma.snapshot.count({
                where: { webcamId },
            }),
        ]);

        // Generate signed URLs in parallel
        const snapshotsWithSignedUrls = await Promise.all(snapshots.map(async (snapshot) => {
            const keyToSign = snapshot.s3Key || snapshot.s3Url;
            const signedUrl = await getSignedS3Url(keyToSign);

            if (signedUrl) {
                return {
                    ...snapshot,
                    s3Url: signedUrl
                };
            }
            return snapshot;
        }));

        return res.status(200).json({
            snapshots: snapshotsWithSignedUrls,
            total,
            limit: validatedLimit,
            offset: validatedOffset,
        });
    } catch (error) {
        if (process.env.NODE_ENV === 'development') {
            console.error('History error:', error);
        }
        return res.status(500).json({ error: 'Internal server error' });
    }
}
