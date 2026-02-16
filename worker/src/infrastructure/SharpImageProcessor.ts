import crypto from 'crypto';
import sharp from 'sharp';
import { IImageProcessor, CompressedImage } from '../domain/ports/IImageProcessor.js';

export class SharpImageProcessor implements IImageProcessor {
  async compress(buffer: Buffer): Promise<CompressedImage> {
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

  computeHash(buffer: Buffer): string {
    return crypto.createHash('sha256').update(buffer).digest('hex');
  }
}
