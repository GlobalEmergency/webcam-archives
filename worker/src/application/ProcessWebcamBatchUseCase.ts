import { IWebcamRepository, WebcamWithLastCapture } from '../domain/ports/IWebcamRepository.js';
import { CaptureSnapshotUseCase } from './CaptureSnapshotUseCase.js';

export interface ProcessingStats {
  total: number;
  captured: number;
  duplicates: number;
  errors: number;
  durationMs: number;
}

export class ProcessWebcamBatchUseCase {
  constructor(
    private readonly repository: IWebcamRepository,
    private readonly captureSnapshot: CaptureSnapshotUseCase,
    private readonly batchSize: number,
    private readonly concurrency: number
  ) {}

  async execute(): Promise<ProcessingStats> {
    const start = Date.now();
    const stats: ProcessingStats = {
      total: 0,
      captured: 0,
      duplicates: 0,
      errors: 0,
      durationMs: 0,
    };

    let cursor: string | null = null;
    let hasMore = true;

    while (hasMore) {
      const webcams = await this.repository.findActiveBatch(cursor, this.batchSize);

      if (webcams.length === 0) break;

      cursor = webcams[webcams.length - 1].id;
      hasMore = webcams.length === this.batchSize;

      const due = this.filterDueForUpdate(webcams);
      if (due.length === 0) continue;

      const tasks = due.map((w) => () => this.captureSnapshot.execute(w));
      const results = await runWithConcurrency(tasks, this.concurrency);

      for (const r of results) {
        stats.total++;
        switch (r.status) {
          case 'captured':
            stats.captured++;
            break;
          case 'duplicate':
            stats.duplicates++;
            break;
          case 'error':
            stats.errors++;
            console.error(`  ❌ ${r.webcamName}: ${r.error}`);
            break;
        }
      }

      console.log(
        `  Batch: ${due.length} processed ` +
          `(${results.filter((r) => r.status === 'captured').length} captured, ` +
          `${results.filter((r) => r.status === 'duplicate').length} dupes, ` +
          `${results.filter((r) => r.status === 'error').length} errors)`
      );
    }

    stats.durationMs = Date.now() - start;
    return stats;
  }

  private filterDueForUpdate(webcams: WebcamWithLastCapture[]): WebcamWithLastCapture[] {
    const now = Date.now();
    return webcams.filter((w) => {
      if (!w.lastCapturedAt) return true;
      const elapsedSeconds = (now - new Date(w.lastCapturedAt).getTime()) / 1000;
      return elapsedSeconds >= w.refreshRate - 5;
    });
  }
}

async function runWithConcurrency<T>(
  tasks: (() => Promise<T>)[],
  limit: number
): Promise<T[]> {
  const results: T[] = [];
  let index = 0;

  async function worker() {
    while (index < tasks.length) {
      const i = index++;
      results[i] = await tasks[i]();
    }
  }

  const workers = Array.from(
    { length: Math.min(limit, tasks.length) },
    () => worker()
  );
  await Promise.all(workers);
  return results;
}
