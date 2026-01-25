import sharp from 'sharp';
import { fromZonedTime } from 'date-fns-tz';

export interface IImageProcessorService {
  detectDateTime(imageBuffer: Buffer): Promise<string | null>;
  getMetadata(imageBuffer: Buffer): Promise<{ width: number; height: number; size: number }>;
  compress(imageBuffer: Buffer, options?: CompressOptions): Promise<Buffer>;
}

export interface CompressOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
}

export class ImageProcessorService implements IImageProcessorService {
  async detectDateTime(imageBuffer: Buffer): Promise<string | null> {
    const apiKey = process.env.GOOGLE_CLOUD_API_KEY;

    if (!apiKey) {
      console.warn('Google Cloud API key not configured, skipping OCR');
      return null;
    }

    try {
      const base64Image = imageBuffer.toString('base64');

      const response = await fetch(
        `https://vision.googleapis.com/v1/images:annotate?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            requests: [
              {
                image: { content: base64Image },
                features: [{ type: 'TEXT_DETECTION', maxResults: 10 }],
              },
            ],
          }),
        }
      );

      const data: any = await response.json();

      if (data.error) {
        console.error('Google Cloud Vision API Error:', JSON.stringify(data.error, null, 2));
        return null;
      }

      if (data.responses && data.responses[0].textAnnotations) {
        const detectedText = data.responses[0].textAnnotations[0]?.description || '';
        const parsedDate = this.parseDateFromText(detectedText);

        if (parsedDate) {
          return parsedDate.toISOString();
        }
        return null;
      }
    } catch (error) {
      console.error('Error detecting datetime:', error);
    }

    return null;
  }

  async getMetadata(imageBuffer: Buffer) {
    const metadata = await sharp(imageBuffer).metadata();
    return {
      width: metadata.width!,
      height: metadata.height!,
      size: imageBuffer.length,
    };
  }

  async compress(imageBuffer: Buffer, options: CompressOptions = {}) {
    const { maxWidth = 2048, maxHeight = 2048, quality = 85 } = options;

    try {
      const image = sharp(imageBuffer);
      const metadata = await image.metadata();

      const needsResize = (metadata.width || 0) > maxWidth || (metadata.height || 0) > maxHeight;

      let pipeline = image;

      if (needsResize) {
        pipeline = pipeline.resize(maxWidth, maxHeight, {
          fit: 'inside',
          withoutEnlargement: true,
        });
      }

      pipeline = pipeline.jpeg({
        quality,
        progressive: true,
        mozjpeg: true,
      });

      return await pipeline.toBuffer();
    } catch (error) {
      console.error('Error compressing image:', error);
      return imageBuffer;
    }
  }

  private parseDateFromText(text: string, timezone: string = 'UTC'): Date | null {
    if (!text) return null;

    const isoDateRegex = /(\d{4})[\/\-\.](\d{1,2})[\/\-\.](\d{1,2})/;
    const euDateRegex = /(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.,\s]+(\d{2,4})/;
    const timeRegex = /(\d{1,2}):(\d{2})(?::(\d{2}))?/;

    let datePart: { y: number; m: number; d: number } | null = null;
    let timePart = { h: 0, m: 0, s: 0 };

    const isoMatch = text.match(isoDateRegex);
    const euMatch = text.match(euDateRegex);

    if (isoMatch) {
      datePart = {
        y: parseInt(isoMatch[1]),
        m: parseInt(isoMatch[2]) - 1,
        d: parseInt(isoMatch[3]),
      };
    } else if (euMatch) {
      let y = parseInt(euMatch[3]);
      if (y < 100) y += 2000;

      datePart = {
        d: parseInt(euMatch[1]),
        m: parseInt(euMatch[2]) - 1,
        y: y,
      };
    }

    if (!datePart) return null;

    const timeMatch = text.match(timeRegex);
    if (timeMatch) {
      timePart.h = parseInt(timeMatch[1]);
      timePart.m = parseInt(timeMatch[2]);
      timePart.s = timeMatch[3] ? parseInt(timeMatch[3]) : 0;
    }

    const mStr = (datePart.m + 1).toString().padStart(2, '0');
    const dStr = datePart.d.toString().padStart(2, '0');
    const hStr = timePart.h.toString().padStart(2, '0');
    const minStr = timePart.m.toString().padStart(2, '0');
    const sStr = timePart.s.toString().padStart(2, '0');

    const dateTimeString = `${datePart.y}-${mStr}-${dStr}T${hStr}:${minStr}:${sStr}`;

    try {
      const zonedDate = fromZonedTime(dateTimeString, timezone);
      if (isNaN(zonedDate.getTime())) return null;
      return zonedDate;
    } catch (e) {
      console.error('Error parsing zoned date:', e);
      return null;
    }
  }
}

export const imageProcessorService = new ImageProcessorService();

// Backward compatibility
export const detectDateTimeInImage = (buf: Buffer) => imageProcessorService.detectDateTime(buf);
export const getImageMetadata = (buf: Buffer) => imageProcessorService.getMetadata(buf);
export const compressImage = (buf: Buffer, opts?: CompressOptions) =>
  imageProcessorService.compress(buf, opts);
export const parseDateFromText = (text: string, tz?: string) =>
  (imageProcessorService as any).parseDateFromText(text, tz);
