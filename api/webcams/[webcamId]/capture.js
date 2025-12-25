import { WebcamRepository } from '../../../lib/repositories/WebcamRepository.js';
import { ImageStorage } from '../../../lib/storage/ImageStorage.js';
import { ImageProcessor } from '../../../lib/processors/ImageProcessor.js';
import { WebcamFetcher } from '../../../lib/fetchers/WebcamFetcher.js';
import { CaptureSnapshotUseCase } from '../../../lib/use-cases/CaptureSnapshotUseCase.js';
import { getSignedS3Url } from '../../../lib/s3.js';
import { corsHeaders, schemas } from '../../../lib/middleware.js';

// Dependency Injection (simplified for JS)
const webcamRepository = new WebcamRepository();
const imageStorage = new ImageStorage();
const imageProcessor = new ImageProcessor();
const webcamFetcher = new WebcamFetcher();
const captureSnapshotUseCase = new CaptureSnapshotUseCase(
    webcamRepository,
    imageStorage,
    imageProcessor,
    webcamFetcher
);

export default async function handler(req, res) {
    corsHeaders(req, res);

    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const { webcamId } = req.query;

    // Validate webcamId format
    const validation = schemas.webcamId.safeParse(webcamId);
    if (!validation.success) {
        return res.status(400).json({
            error: 'Invalid webcam ID format',
            details: validation.error.errors,
        });
    }

    try {
        const snapshot = await captureSnapshotUseCase.execute(webcamId);

        // Generate signed URL for the response
        const keyToSign = snapshot.s3Key || snapshot.s3Url;
        const signedUrl = await getSignedS3Url(keyToSign);

        if (signedUrl) {
            snapshot.s3Url = signedUrl;
        }

        return res.status(201).json(snapshot);
    } catch (error) {
        if (process.env.NODE_ENV === 'development') {
            console.error('Capture error:', error);
        }

        if (error.message.includes('not found')) {
            return res.status(404).json({ error: 'Webcam not found' });
        }

        return res.status(500).json({ error: 'Internal server error' });
    }
}

export const config = {
    api: {
        bodyParser: {
            sizeLimit: '10mb',
        },
    },
};
