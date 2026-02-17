import http from 'http';
import tracer from 'dd-trace';
import { config } from './infrastructure/config.js';
import {
  logger,
  setLogLevel,
  initFileLogging,
  shutdownFileLogging,
} from './infrastructure/logger.js';
import { DatabaseConnection } from './infrastructure/DatabaseConnection.js';
import { PrismaWebcamRepository } from './infrastructure/PrismaWebcamRepository.js';
import { S3ImageStorage } from './infrastructure/S3ImageStorage.js';
import { HttpImageFetcher } from './infrastructure/HttpImageFetcher.js';
import { SharpImageProcessor } from './infrastructure/SharpImageProcessor.js';
import { GoogleVisionDateTimeDetector } from './infrastructure/GoogleVisionDateTimeDetector.js';
import { CaptureSnapshotUseCase } from './application/CaptureSnapshotUseCase.js';
import {
  ProcessWebcamBatchUseCase,
  ProcessingStats,
} from './application/ProcessWebcamBatchUseCase.js';

// ── Logger setup ────────────────────────────────────────────────
setLogLevel(config.logLevel);

if (config.logDir) {
  initFileLogging({
    logDir: config.logDir,
    logMaxSizeMb: config.logMaxSizeMb,
    logMaxFiles: config.logMaxFiles,
  });
}

// ── Composition Root ──────────────────────────────────────────────

const db = new DatabaseConnection(config.databaseUrl, config.concurrency + 5);

const repository = new PrismaWebcamRepository(db.getClient());

const storage = new S3ImageStorage(config.s3Bucket, config.awsRegion, {
  accessKeyId: config.awsAccessKeyId,
  secretAccessKey: config.awsSecretAccessKey,
});

const fetcher = new HttpImageFetcher(config.fetchTimeoutMs);
const processor = new SharpImageProcessor();

const dateTimeDetector = config.googleCloudApiKey
  ? new GoogleVisionDateTimeDetector(config.googleCloudApiKey)
  : null;

const captureSnapshot = new CaptureSnapshotUseCase(
  repository,
  fetcher,
  storage,
  processor,
  dateTimeDetector
);

const processWebcams = new ProcessWebcamBatchUseCase(
  repository,
  captureSnapshot,
  config.batchSize,
  config.concurrency
);

// ── State ─────────────────────────────────────────────────────────

let running = false;
let lastStats: ProcessingStats | null = null;
let lastRunAt: Date | null = null;
let cycleCount = 0;
let shuttingDown = false;

// ── Processing loop ───────────────────────────────────────────────

async function runCycle(): Promise<void> {
  if (running) {
    logger.warn('Previous cycle still running, skipping');
    return;
  }

  running = true;
  cycleCount++;
  const cycleId = cycleCount;

  try {
    await tracer.trace(
      'webcam.processing_cycle',
      {
        resource: 'processing_cycle',
        type: 'worker',
        tags: {
          'cycle.id': cycleId,
          'worker.batch_size': config.batchSize,
          'worker.concurrency': config.concurrency,
        },
      },
      async (span) => {
        logger.debug('Cycle starting', { cycleId });
        const stats = await processWebcams.execute();

        lastStats = stats;
        lastRunAt = new Date();

        span?.setTag('cycle.total', stats.total);
        span?.setTag('cycle.captured', stats.captured);
        span?.setTag('cycle.duplicates', stats.duplicates);
        span?.setTag('cycle.errors', stats.errors);
        span?.setTag('cycle.duration_ms', stats.durationMs);

        logger.debug('Cycle completed', {
          cycleId,
          durationMs: stats.durationMs,
          captured: stats.captured,
          duplicates: stats.duplicates,
          errors: stats.errors,
          total: stats.total,
        });
      }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logger.error('Cycle failed', { cycleId, error: message });
  } finally {
    running = false;
  }
}

// ── HTTP health check ─────────────────────────────────────────────

const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        status: 'ok',
        running,
        cycleCount,
        lastRunAt: lastRunAt?.toISOString() ?? null,
        lastStats,
        config: {
          batchSize: config.batchSize,
          concurrency: config.concurrency,
          intervalSeconds: config.intervalSeconds,
        },
      })
    );
    return;
  }

  if (req.method === 'POST' && req.url === '/trigger') {
    if (config.cronSecret) {
      const auth = req.headers.authorization;
      if (auth !== `Bearer ${config.cronSecret}`) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Unauthorized' }));
        return;
      }
    }

    res.writeHead(202, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ message: 'Cycle triggered' }));
    runCycle();
    return;
  }

  res.writeHead(404);
  res.end();
});

// ── Graceful shutdown ─────────────────────────────────────────────

async function gracefulShutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;

  logger.debug('Shutting down', { signal });
  server.close();

  const deadline = Date.now() + 60_000;
  while (running && Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 1000));
  }

  await db.shutdown();
  shutdownFileLogging();
  logger.debug('Worker stopped');
  process.exit(0);
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// ── Start ─────────────────────────────────────────────────────────

server.listen(config.port, () => {
  console.log(`
╔══════════════════════════════════════════════╗
║        Webcam Capture Worker                 ║
╠══════════════════════════════════════════════╣
║  Health:  http://localhost:${String(config.port).padEnd(5)}/health     ║
║  Trigger: POST /trigger                      ║
╠══════════════════════════════════════════════╣
║  Batch size:    ${String(config.batchSize).padEnd(28)}║
║  Concurrency:   ${String(config.concurrency).padEnd(28)}║
║  Interval:      ${(config.intervalSeconds + 's').padEnd(28)}║
║  Fetch timeout: ${(config.fetchTimeoutMs + 'ms').padEnd(28)}║
║  OCR:           ${(dateTimeDetector ? 'enabled' : 'disabled').padEnd(28)}║
║  DD Service:    ${config.ddService.padEnd(28)}║
║  DD Env:        ${(config.ddEnv || 'not set').padEnd(28)}║
║  Log level:     ${config.logLevel.padEnd(28)}║
║  Log dir:       ${(config.logDir || 'stdout only').padEnd(28)}║
╚══════════════════════════════════════════════╝
  `);

  runCycle();
  setInterval(() => {
    if (!shuttingDown) runCycle();
  }, config.intervalSeconds * 1000);
});
