import { Webcam } from '@prisma/client';
// Assuming types exist or I define local interface
import { IWebcamRepository } from '../repositories/WebcamRepository';
import { CaptureSnapshotUseCase } from './CaptureSnapshotUseCase';

export interface ProcessResult {
  success: number;
  failed: number;
  errors: { id: string; error: string }[];
}

export class ProcessAllWebcamsUseCase {
  constructor(
    private webcamRepository: IWebcamRepository,
    private captureSnapshotUseCase: CaptureSnapshotUseCase
  ) {}

  async execute(): Promise<ProcessResult> {
    const webcams = await this.webcamRepository.findActiveWithLatestSnapshot();
    console.log(`🔄 Checking ${webcams.length} active webcams for scheduled updates...`);

    const now = new Date();
    const webcamsToProcess = webcams.filter((webcam) => {
      // If never updated, process immediately
      if (!webcam.lastSnapshotAt) return true;

      // Calculate time diff in seconds
      const diffSeconds = (now.getTime() - new Date(webcam.lastSnapshotAt).getTime()) / 1000;

      // Check if refresh rate period has passed
      // We add a small buffer (e.g., 5 seconds) to avoid skipping if it's slightly early due to execution time
      const shouldProcess = diffSeconds >= webcam.refreshRate - 5;

      if (!shouldProcess && process.env.NODE_ENV === 'development') {
        console.log(
          `Skipping ${webcam.name}: last update ${Math.round(diffSeconds)}s ago, refresh rate ${webcam.refreshRate}s`
        );
      }

      return shouldProcess;
    });

    if (webcamsToProcess.length === 0) {
      console.log('✅ No webcams due for update.');
      return { success: 0, failed: 0, errors: [] };
    }

    console.log(
      `📸 Starting batch processing for ${webcamsToProcess.length} webcams due for update`
    );

    const results: ProcessResult = {
      success: 0,
      failed: 0,
      errors: [],
    };

    // We use Promise.allSettled to ensure one failure doesn't stop the whole process
    const tasks = webcamsToProcess.map(async (webcam) => {
      try {
        await this.captureSnapshotUseCase.execute(webcam.id);
        results.success++;
      } catch (error: any) {
        console.error(`❌ Error processing webcam ${webcam.id}:`, error.message);
        results.failed++;
        results.errors.push({ id: webcam.id, error: error.message });
      }
    });

    await Promise.allSettled(tasks);

    console.log(
      `✅ Batch processing completed. Success: ${results.success}, Failed: ${results.failed}`
    );
    return results;
  }
}
