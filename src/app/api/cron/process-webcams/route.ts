/* eslint-disable no-console */
import { NextRequest, NextResponse } from 'next/server';
import { webcamRepository } from '../../../../../lib/repositories/WebcamRepository';
import { s3Service } from '../../../../../lib/s3';
import { imageProcessorService } from '../../../../../lib/imageProcessor';
import { webcamFetcher } from '../../../../../lib/fetchers/WebcamFetcher';
import { CaptureSnapshotUseCase } from '../../../../../lib/use-cases/CaptureSnapshotUseCase';
import { ProcessAllWebcamsUseCase } from '../../../../../lib/use-cases/ProcessAllWebcamsUseCase';

// Allow up to 60 seconds for the cron job to process all webcams
export const maxDuration = 60;

// Dependency Injection following SOLID principles
const captureSnapshotUseCase = new CaptureSnapshotUseCase(
  webcamRepository,
  s3Service,
  imageProcessorService,
  webcamFetcher
);
const processAllWebcamsUseCase = new ProcessAllWebcamsUseCase(
  webcamRepository,
  captureSnapshotUseCase
);

/**
 * If CAPTURE_WORKER_URL is set, delegate processing to the external worker
 * instead of processing locally in this serverless function.
 */
async function delegateToWorker(cronSecret: string | undefined): Promise<Response> {
  const workerUrl = process.env.CAPTURE_WORKER_URL!;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (cronSecret) headers['Authorization'] = `Bearer ${cronSecret}`;

  const resp = await fetch(`${workerUrl}/trigger`, {
    method: 'POST',
    headers,
    signal: AbortSignal.timeout(10_000),
  });

  return resp;
}

export async function GET(request: NextRequest) {
  console.log('API Route Hit: /api/cron/process-webcams');
  try {
    // Verify cron authentication
    const authHeader = request.headers.get('authorization');
    const cronSecret = process.env.CRON_SECRET;

    // In production, require CRON_SECRET. In development, allow if CRON_SECRET is not set.
    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // If an external worker is configured, delegate to it
    if (process.env.CAPTURE_WORKER_URL) {
      try {
        const resp = await delegateToWorker(cronSecret);
        console.log(`Worker delegation: ${resp.status}`);
        return NextResponse.json(
          { message: 'Delegated to capture worker', workerStatus: resp.status },
          { status: 200 }
        );
      } catch (err) {
        console.error('Worker delegation failed, falling back to local processing:', err);
        // Fall through to local processing
      }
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
