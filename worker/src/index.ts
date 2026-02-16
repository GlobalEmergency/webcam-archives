import http from 'http';
import { config } from './config.js';
import { getPrisma, shutdown } from './database.js';
import { processAllWebcams, ProcessingStats } from './processor.js';

// ------- State -------
let running = false;
let lastStats: ProcessingStats | null = null;
let lastRunAt: Date | null = null;
let cycleCount = 0;
let shuttingDown = false;

// ------- Processing loop -------
async function runCycle(): Promise<void> {
  if (running) {
    console.log('⏳ Previous cycle still running, skipping...');
    return;
  }

  running = true;
  cycleCount++;
  const cycleId = cycleCount;

  try {
    console.log(`\n🔄 Cycle #${cycleId} starting...`);
    const prisma = getPrisma();
    const stats = await processAllWebcams(prisma);

    lastStats = stats;
    lastRunAt = new Date();

    console.log(
      `✅ Cycle #${cycleId} completed in ${(stats.durationMs / 1000).toFixed(1)}s — ` +
        `${stats.captured} captured, ${stats.duplicates} dupes, ${stats.errors} errors ` +
        `(${stats.total} total)`
    );
  } catch (err) {
    console.error(`❌ Cycle #${cycleId} failed:`, err);
  } finally {
    running = false;
  }
}

// ------- HTTP health check -------
const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        status: 'ok',
        running,
        cycleCount,
        lastRunAt: lastRunAt?.toISOString() || null,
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

  // Manual trigger endpoint
  if (req.method === 'POST' && req.url === '/trigger') {
    // Optional auth check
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

// ------- Graceful shutdown -------
async function gracefulShutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;

  console.log(`\n🛑 ${signal} received. Shutting down gracefully...`);

  // Stop accepting new requests
  server.close();

  // Wait for current cycle to finish (max 60s)
  const deadline = Date.now() + 60_000;
  while (running && Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 1000));
  }

  await shutdown();
  console.log('👋 Worker stopped.');
  process.exit(0);
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// ------- Start -------
server.listen(config.port, () => {
  console.log(`
╔══════════════════════════════════════════════╗
║        Webcam Capture Worker                 ║
╠══════════════════════════════════════════════╣
║  Health:  http://localhost:${String(config.port).padEnd(5)}/ health    ║
║  Trigger: POST /trigger                      ║
╠══════════════════════════════════════════════╣
║  Batch size:    ${String(config.batchSize).padEnd(28)}║
║  Concurrency:   ${String(config.concurrency).padEnd(28)}║
║  Interval:      ${(config.intervalSeconds + 's').padEnd(28)}║
║  Fetch timeout: ${(config.fetchTimeoutMs + 'ms').padEnd(28)}║
╚══════════════════════════════════════════════╝
  `);

  // Run first cycle immediately, then on interval
  runCycle();
  setInterval(() => {
    if (!shuttingDown) runCycle();
  }, config.intervalSeconds * 1000);
});
