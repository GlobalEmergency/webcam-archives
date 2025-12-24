import { prisma } from '../../../lib/prisma.js';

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

        return res.status(200).json({
            snapshots,
            total,
            limit: parseInt(limit),
            offset: parseInt(offset),
        });
    } catch (error) {
        console.error('History error:', error);
        return res.status(500).json({ error: error.message });
    }
}
