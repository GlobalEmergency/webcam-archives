import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const isDevelopment = process.env.NODE_ENV === 'development';

function loadEnvFile(fileName, override = false) {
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

// Only log in development
if (isDevelopment) {
    console.log('✅ Environment configuration completed.');
    console.log('AWS_REGION:', process.env.AWS_REGION);
    console.log('S3_BUCKET_NAME:', process.env.S3_BUCKET_NAME);
}
