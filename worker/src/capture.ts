import crypto from 'crypto';
import sharp from 'sharp';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { PrismaClient } from '@prisma/client';
import { config } from './config.js';

// ------- S3 -------
const s3 = new S3Client({
  region: config.awsRegion,
  credentials: {
    accessKeyId: config.awsAccessKeyId,
    secretAccessKey: config.awsSecretAccessKey,
  },
});

async function uploadToS3(buffer: Buffer, key: string): Promise<string> {
  await s3.send(
    new PutObjectCommand({
      Bucket: config.s3Bucket,
      Key: key,
      Body: buffer,
      ContentType: 'image/jpeg',
    })
  );
  return `https://${config.s3Bucket}.s3.${config.awsRegion}.amazonaws.com/${key}`;
}

// ------- Fetch -------
async function fetchImage(url: string): Promise<Buffer> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.fetchTimeoutMs);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; WebcamArchives/1.0)',
      },
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} ${response.statusText}`);
    }
    const buf = await response.arrayBuffer();
    return Buffer.from(buf);
  } catch (error: unknown) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error(`Timeout after ${config.fetchTimeoutMs}ms`);
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

// ------- Compress -------
async function compress(
  buffer: Buffer
): Promise<{ data: Buffer; width: number; height: number }> {
  const image = sharp(buffer);
  const meta = await image.metadata();

  const needsResize = (meta.width || 0) > 2048 || (meta.height || 0) > 2048;
  let pipeline = image;

  if (needsResize) {
    pipeline = pipeline.resize(2048, 2048, {
      fit: 'inside',
      withoutEnlargement: true,
    });
  }

  const data = await pipeline
    .jpeg({ quality: 85, progressive: true, mozjpeg: true })
    .toBuffer();

  const outMeta = await sharp(data).metadata();
  return { data, width: outMeta.width!, height: outMeta.height! };
}

// ------- Capture one webcam -------
export interface CaptureResult {
  webcamId: string;
  webcamName: string;
  status: 'captured' | 'duplicate' | 'error';
  error?: string;
  s3Key?: string;
  fileSize?: number;
}

interface WebcamRow {
  id: string;
  name: string;
  url: string;
  ocrEnabled: boolean;
}

export async function captureOne(
  prisma: PrismaClient,
  webcam: WebcamRow
): Promise<CaptureResult> {
  const base = { webcamId: webcam.id, webcamName: webcam.name };

  try {
    // 1. Fetch image
    const imageBuffer = await fetchImage(webcam.url);

    // 2. Hash for deduplication
    const imageHash = crypto
      .createHash('sha256')
      .update(imageBuffer)
      .digest('hex');

    // 3. Check duplicate
    const last = await prisma.snapshot.findFirst({
      where: { webcamId: webcam.id },
      orderBy: { capturedAt: 'desc' },
      select: { imageHash: true },
    });

    if (last?.imageHash === imageHash) {
      return { ...base, status: 'duplicate' };
    }

    // 4. Compress
    const compressed = await compress(imageBuffer);

    // 5. Datetime: use capture time (OCR disabled) or current time as fallback
    const detectedDatetime = new Date().toISOString();

    // 6. Upload to S3
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const s3Key = `webcams/${webcam.id}/${timestamp}.jpg`;
    const s3Url = await uploadToS3(compressed.data, s3Key);

    // 7. Save to DB
    await prisma.snapshot.create({
      data: {
        webcamId: webcam.id,
        s3Key,
        s3Url,
        detectedDatetime,
        fileSize: compressed.data.length,
        width: compressed.width,
        height: compressed.height,
        imageHash,
      },
    });

    return {
      ...base,
      status: 'captured',
      s3Key,
      fileSize: compressed.data.length,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return { ...base, status: 'error', error: message };
  }
}
