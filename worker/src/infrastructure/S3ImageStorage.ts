import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { IImageStorage } from '../domain/ports/IImageStorage.js';

export class S3ImageStorage implements IImageStorage {
  private readonly client: S3Client;

  constructor(
    private readonly bucket: string,
    private readonly region: string,
    credentials: { accessKeyId: string; secretAccessKey: string }
  ) {
    this.client = new S3Client({ region, credentials });
  }

  async upload(buffer: Buffer, key: string): Promise<string> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: buffer,
        ContentType: 'image/jpeg',
      })
    );
    return `https://${this.bucket}.s3.${this.region}.amazonaws.com/${key}`;
  }
}
