import { PrismaClient } from '@prisma/client';
import { config } from './config.js';
import { captureOne, CaptureResult } from './capture.js';

export interface ProcessingStats {
  total: number;
  captured: number;
  duplicates: number;
  errors: number;
  durationMs: number;
}

/**
 * Simple concurrency limiter.
 * Runs up to `limit` promises at a time from the provided array of tasks.
 */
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

/**
 * Process all webcams that are due for a snapshot update.
 * Uses cursor-based pagination to handle hundreds of thousands of cameras
 * without loading them all into memory at once.
 */
export async function processAllWebcams(
  prisma: PrismaClient
): Promise<ProcessingStats> {
  const start = Date.now();
  const stats: ProcessingStats = {
    total: 0,
    captured: 0,
    duplicates: 0,
    errors: 0,
    durationMs: 0,
  };

  let cursor: string | undefined;
  let hasMore = true;

  while (hasMore) {
    // Fetch a batch of active webcams with their latest snapshot
    const webcams = await prisma.webcam.findMany({
      where: { active: true },
      include: {
        snapshots: {
          orderBy: { capturedAt: 'desc' },
          take: 1,
          select: { capturedAt: true },
        },
      },
      take: config.batchSize,
      ...(cursor
        ? { skip: 1, cursor: { id: cursor } }
        : {}),
      orderBy: { id: 'asc' },
    });

    if (webcams.length === 0) {
      hasMore = false;
      break;
    }

    cursor = webcams[webcams.length - 1].id;
    if (webcams.length < config.batchSize) {
      hasMore = false;
    }

    // Filter to only webcams that are due for update
    const now = Date.now();
    const due = webcams.filter((w) => {
      const lastCaptured = w.snapshots[0]?.capturedAt;
      if (!lastCaptured) return true;
      const elapsed = (now - new Date(lastCaptured).getTime()) / 1000;
      return elapsed >= w.refreshRate - 5;
    });

    if (due.length === 0) continue;

    // Build tasks for concurrent processing
    const tasks = due.map(
      (w) => () => captureOne(prisma, w)
    );

    const results = await runWithConcurrency(tasks, config.concurrency);

    // Tally results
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
      `  Batch done: ${due.length} processed (${results.filter((r) => r.status === 'captured').length} captured, ` +
        `${results.filter((r) => r.status === 'duplicate').length} dupes, ` +
        `${results.filter((r) => r.status === 'error').length} errors)`
    );
  }

  stats.durationMs = Date.now() - start;
  return stats;
}
