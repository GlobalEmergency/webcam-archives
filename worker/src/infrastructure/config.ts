import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const workerDir = path.resolve(__dirname, '..', '..');
const rootDir = path.resolve(workerDir, '..');

// Cargar .env base (worker primero, root como fallback)
const baseEnv = fs.existsSync(path.join(workerDir, '.env'))
  ? path.join(workerDir, '.env')
  : path.join(rootDir, '.env');

dotenv.config({ path: baseEnv });

// Cargar .env.local después (sobreescribe .env)
const localEnv = path.join(workerDir, '.env.local');
const rootLocalEnv = path.join(rootDir, '.env.local');

if (fs.existsSync(localEnv)) {
  dotenv.config({ path: localEnv, override: true });
} else if (fs.existsSync(rootLocalEnv)) {
  dotenv.config({ path: rootLocalEnv, override: true });
}

function required(key: string): string {
  const val = process.env[key];
  if (!val) throw new Error(`Missing required env var: ${key}`);
  return val;
}

export const config = {
  databaseUrl: required('DATABASE_URL'),
  awsRegion: process.env.AWS_REGION || 'us-east-1',
  awsAccessKeyId: required('AWS_ACCESS_KEY_ID'),
  awsSecretAccessKey: required('AWS_SECRET_ACCESS_KEY'),
  s3Bucket: required('S3_BUCKET_NAME'),
  port: parseInt(process.env.WORKER_PORT || '3001', 10),
  batchSize: parseInt(process.env.WORKER_BATCH_SIZE || '100', 10),
  concurrency: parseInt(process.env.WORKER_CONCURRENCY || '20', 10),
  intervalSeconds: parseInt(process.env.WORKER_INTERVAL_SECONDS || '60', 10),
  fetchTimeoutMs: parseInt(process.env.WORKER_FETCH_TIMEOUT_MS || '15000', 10),
  googleCloudApiKey: process.env.GOOGLE_CLOUD_API_KEY || null,
  cronSecret: process.env.CRON_SECRET || null,

  // Datadog APM
  ddService: process.env.DD_SERVICE || 'webcam-capture-worker',
  ddEnv: process.env.DD_ENV || '',
  ddVersion: process.env.DD_VERSION || '',
  logLevel: (process.env.LOG_LEVEL || 'info') as 'debug' | 'info' | 'warn' | 'error',

  // File logging
  logDir: process.env.WORKER_LOG_DIR || null,
  logMaxSizeMb: parseInt(process.env.WORKER_LOG_MAX_SIZE_MB || '10', 10),
  logMaxFiles: parseInt(process.env.WORKER_LOG_MAX_FILES || '5', 10),
};
