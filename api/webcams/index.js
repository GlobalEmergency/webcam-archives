import { prisma } from '../../lib/prisma.js';
import { getSignedS3Url } from '../../lib/s3.js';
import { corsHeaders, schemas } from '../../lib/middleware.js';

export default async function handler(req, res) {
    // Enable CORS
    corsHeaders(req, res);

    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    try {
        if (req.method === 'GET') {
            // Get all webcams
            const webcams = await prisma.webcam.findMany({
                where: { active: true },
                include: {
                    snapshots: {
                        orderBy: { capturedAt: 'desc' },
                        take: 1,
                    },
                },
            });

            // Generate signed URLs for latest snapshots
            const webcamsWithSignedUrls = await Promise.all(webcams.map(async (webcam) => {
                if (webcam.snapshots && webcam.snapshots.length > 0) {
                    const snapshot = webcam.snapshots[0];
                    // Prefer using the s3Key if available, otherwise fallback to parsing s3Url
                    const keyToSign = snapshot.s3Key || snapshot.s3Url;
                    const signedUrl = await getSignedS3Url(keyToSign);

                    if (signedUrl) {
                        return {
                            ...webcam,
                            snapshots: [{
                                ...snapshot,
                                s3Url: signedUrl
                            }]
                        };
                    }
                }
                return webcam;
            }));

            return res.status(200).json(webcamsWithSignedUrls);
        }

        if (req.method === 'POST') {
            // Validate request body
            const validation = schemas.addWebcam.safeParse(req.body);

            if (!validation.success) {
                return res.status(400).json({
                    error: 'Validation failed',
                    details: validation.error.errors,
                });
            }

            const { name, url, refreshRate } = validation.data;

            const webcam = await prisma.webcam.upsert({
                where: { url },
                update: {
                    name,
                    refreshRate: refreshRate || 900,
                    active: true,
                },
                create: {
                    name,
                    url,
                    refreshRate: refreshRate || 900,
                },
            });

            return res.status(201).json(webcam);
        }

        return res.status(405).json({ error: 'Method not allowed' });
    } catch (error) {
        // Don't expose internal error details
        if (process.env.NODE_ENV === 'development') {
            console.error('API Error:', error);
        }
        return res.status(500).json({ error: 'Internal server error' });
    }
}
