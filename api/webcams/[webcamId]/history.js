import { prisma } from '../../../lib/prisma.js';
import { getSignedS3Url } from '../../../lib/s3.js';

export default async function handler(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const { webcamId } = req.params;
    const { limit = '50', offset = '0' } = req.query;

    try {
        const snapshots = await prisma.snapshot.findMany({
            where: { webcamId },
            orderBy: { capturedAt: 'desc' },
            take: parseInt(limit),
            skip: parseInt(offset),
        });

        const total = await prisma.snapshot.count({
            where: { webcamId },
        });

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
            limit: parseInt(limit),
            offset: parseInt(offset),
        });
    } catch (error) {
        console.error('History error:', error);
        return res.status(500).json({ error: error.message });
    }
}
