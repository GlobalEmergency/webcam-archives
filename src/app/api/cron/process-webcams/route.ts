import { NextRequest, NextResponse } from 'next/server';
import { WebcamRepository } from '../../../../../lib/repositories/WebcamRepository.js';
import { ImageStorage } from '../../../../../lib/storage/ImageStorage.js';
import { ImageProcessor } from '../../../../../lib/processors/ImageProcessor.js';
import { WebcamFetcher } from '../../../../../lib/fetchers/WebcamFetcher.js';
import { CaptureSnapshotUseCase } from '../../../../../lib/use-cases/CaptureSnapshotUseCase.js';
import { ProcessAllWebcamsUseCase } from '../../../../../lib/use-cases/ProcessAllWebcamsUseCase.js';

// Dependency Injection following SOLID principles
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

export async function GET(request: NextRequest) {
  try {
    // Verify cron authentication
    const authHeader = request.headers.get('authorization');
    const cronSecret = process.env.CRON_SECRET;

    // In production, require CRON_SECRET. In development, allow if CRON_SECRET is not set.
    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const results = await processAllWebcamsUseCase.execute();

    return NextResponse.json(
      {
        message: 'Cron job completed',
        results,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Cron job error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}
