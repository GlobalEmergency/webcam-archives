import { z } from 'zod';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const isDevelopment = process.env.NODE_ENV === 'development';

function loadEnvFile(fileName: string, override: boolean = false) {
  const fullPath = path.join(rootDir, fileName);

  if (fs.existsSync(fullPath)) {
    if (isDevelopment) {
      const content = fs.readFileSync(fullPath, 'utf8');
      console.log(`📖 Loading ${fileName} (${content.length} bytes)...`);
    }
    dotenv.config({ path: fullPath, override });
  }
}

// 1. Load .env first
loadEnvFile('.env', true);

// 2. Load .env.local (Highest priority)
loadEnvFile('.env.local', true);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  DATABASE_URL: z.string().url(),
  AWS_REGION: z.string().default('us-east-1'),
  S3_BUCKET_NAME: z.string(),
  // Add other env vars here as needed
  GOOGLE_CLOUD_API_KEY: z.string().optional(),
});

const _env = envSchema.safeParse(process.env);

if (!_env.success) {
  console.error('❌ Invalid environment variables:', _env.error.format());
  throw new Error('Invalid environment variables');
}

export const env = _env.data;

// Only log in development
if (isDevelopment) {
  console.log('✅ Environment configuration completed.');
  console.log('AWS_REGION:', env.AWS_REGION);
  console.log('S3_BUCKET_NAME:', env.S3_BUCKET_NAME);
}
