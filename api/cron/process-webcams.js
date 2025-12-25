import { WebcamRepository } from '../../lib/repositories/WebcamRepository.js';
import { ImageStorage } from '../../lib/storage/ImageStorage.js';
import { ImageProcessor } from '../../lib/processors/ImageProcessor.js';
import { WebcamFetcher } from '../../lib/fetchers/WebcamFetcher.js';
import { CaptureSnapshotUseCase } from '../../lib/use-cases/CaptureSnapshotUseCase.js';
import { ProcessAllWebcamsUseCase } from '../../lib/use-cases/ProcessAllWebcamsUseCase.js';

// Dependency Injection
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
const processAllWebcamsUseCase = new ProcessAllWebcamsUseCase(
    webcamRepository,
    captureSnapshotUseCase
);

export default async function handler(req, res) {
    // Verify cron authentication
    const authHeader = req.headers.authorization;
    const cronSecret = process.env.CRON_SECRET;

    // In production, require CRON_SECRET. In development, allow if CRON_SECRET is not set.
    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    try {
        const results = await processAllWebcamsUseCase.execute();
        return res.status(200).json({
            message: 'Cron job completed',
            results,
        });
    } catch (error) {
        console.error('Cron job error:', error);
        return res.status(500).json({ error: error.message });
    }
}
