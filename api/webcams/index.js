import { prisma } from '../../lib/prisma.js';

export default async function handler(req, res) {
    // Enable CORS
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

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

            return res.status(200).json(webcams);
        }

        if (req.method === 'POST') {
            // Add a new webcam (or update if URL already exists)
            const { name, url, refreshRate } = req.body;

            if (!name || !url) {
                return res.status(400).json({ error: 'Name and URL are required' });
            }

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
        console.error('API Error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
