import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from './env';

export interface IStorageService {
  upload(buffer: Buffer, key: string, contentType?: string): Promise<string>;
  getSignedUrl(key: string, expiresIn?: number): Promise<string | null>;
}

export class S3Service implements IStorageService {
  private client: S3Client;
  private bucket: string;
  private region: string;
  private cloudFrontDomain?: string;

  constructor() {
    this.region = env.AWS_REGION;
    this.bucket = env.S3_BUCKET_NAME;
    // @ts-ignore - Process env is cleaner via env.ts, but keeping fallback if needed
    this.cloudFrontDomain = process.env.CLOUDFRONT_DISTRIBUTION_DOMAIN;

    this.client = new S3Client({
      region: this.region,
      credentials: {
        accessKeyId: (process.env.AWS_ACCESS_KEY_ID || '').trim(),
        secretAccessKey: (process.env.AWS_SECRET_ACCESS_KEY || '').trim(),
      },
    });
  }

  async upload(buffer: Buffer, key: string, contentType: string = 'image/jpeg'): Promise<string> {
    console.log(`🚀 FORCED S3: bucket=${this.bucket}, region=${this.region}, key=${key}`);

    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      Body: buffer,
      ContentType: contentType,
    });

    try {
      await this.client.send(command);
      return `https://${this.bucket}.s3.${this.region}.amazonaws.com/${key}`;
    } catch (error: any) {
      console.error('❌ S3 Upload Error details:', {
        code: error.Code || error.name,
        message: error.message,
        region: this.region,
        bucket: this.bucket,
      });
      throw error;
    }
  }

  async getSignedUrl(key: string, expiresIn: number = 3600): Promise<string | null> {
    if (!key) return null;

    let actualKey = key;
    if (key.startsWith('http')) {
      try {
        const url = new URL(key);
        actualKey = url.pathname.substring(1);
      } catch (e) {
        console.warn('Failed to parse S3 URL for signing:', key);
        return key;
      }
    }

    if (this.cloudFrontDomain) {
      const cleanDomain = this.cloudFrontDomain.replace(/^https?:\/\//, '').replace(/\/$/, '');
      return `https://${cleanDomain}/${actualKey}`;
    }

    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: actualKey,
    });

    try {
      return await getSignedUrl(this.client, command, { expiresIn });
    } catch (error) {
      console.error('Error signing S3 URL:', error);
      return null;
    }
  }
}

export const s3Service = new S3Service();

// Backward compatibility exports
export const uploadToS3 = (buffer: Buffer, key: string, contentType?: string) =>
  s3Service.upload(buffer, key, contentType);
export const getSignedS3Url = (key: string, expiresIn?: number) =>
  s3Service.getSignedUrl(key, expiresIn);
