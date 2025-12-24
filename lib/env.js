import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

function loadEnvFile(fileName, override = false) {
    const fullPath = path.join(rootDir, fileName);
    console.log(`🔍 Checking for ${fileName} at: ${fullPath}`);
    if (fs.existsSync(fullPath)) {
        const content = fs.readFileSync(fullPath, 'utf8');
        console.log(`📖 Loading ${fileName} (${content.length} bytes)...`);
        dotenv.config({ path: fullPath, override });

        // Check if region is in this file (primitive check)
        if (content.includes('AWS_REGION')) {
            console.log(`✨ Found AWS_REGION in ${fileName}`);
        }
    } else {
        console.log(`ℹ️ ${fileName} not found, skipping.`);
    }
}

// 1. Load .env first
loadEnvFile('.env', true);

// 2. Load .env.local (Highest priority)
loadEnvFile('.env.local', true);

console.log('✅ Environment configuration completed.');

// FINAL VALUES CHECK
console.log('--- Environment Final Values ---');
console.log('AWS_REGION:', process.env.AWS_REGION);
console.log('S3_BUCKET_NAME:', process.env.S3_BUCKET_NAME);
console.log('AWS_ACCESS_KEY_ID:', process.env.AWS_ACCESS_KEY_ID ? '***' + process.env.AWS_ACCESS_KEY_ID.slice(-4) : 'MISSING');
console.log('-------------------------------');
