import tracer from 'dd-trace';
import { Webcam } from '../domain/Webcam.js';
import { CaptureResult } from '../domain/CaptureResult.js';
import { IWebcamRepository } from '../domain/ports/IWebcamRepository.js';
import { IImageFetcher } from '../domain/ports/IImageFetcher.js';
import { IImageStorage } from '../domain/ports/IImageStorage.js';
import { IImageProcessor } from '../domain/ports/IImageProcessor.js';
import { IDateTimeDetector } from '../domain/ports/IDateTimeDetector.js';
import { logger } from '../infrastructure/logger.js';

export class CaptureSnapshotUseCase {
  constructor(
    private readonly repository: IWebcamRepository,
    private readonly fetcher: IImageFetcher,
    private readonly storage: IImageStorage,
    private readonly processor: IImageProcessor,
    private readonly dateTimeDetector: IDateTimeDetector | null
  ) {}

  async execute(webcam: Webcam): Promise<CaptureResult> {
    return tracer.trace(
      'webcam.capture_snapshot',
      {
        resource: webcam.name,
        type: 'worker',
        tags: {
          'webcam.id': webcam.id,
          'webcam.name': webcam.name,
          'webcam.ocr_enabled': webcam.ocrEnabled,
        },
      },
      async (span) => {
        const base = { webcamId: webcam.id, webcamName: webcam.name };

        try {
          const imageBuffer = await this.fetcher.fetch(webcam.url);

          const imageHash = this.processor.computeHash(imageBuffer);

          const lastHash = await this.repository.findLatestHash(webcam.id);
          if (lastHash === imageHash) {
            span?.setTag('capture.status', 'duplicate');
            return { ...base, status: 'duplicate' as const };
          }

          const compressed = await this.processor.compress(imageBuffer);

          const detectedDatetime = await this.resolveDateTime(webcam, imageBuffer);

          const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
          const s3Key = `webcams/${webcam.id}/${timestamp}.jpg`;
          const s3Url = await this.storage.upload(compressed.data, s3Key);

          await this.repository.saveSnapshot({
            webcamId: webcam.id,
            s3Key,
            s3Url,
            detectedDatetime,
            fileSize: compressed.data.length,
            width: compressed.width,
            height: compressed.height,
            imageHash,
          });

          span?.setTag('capture.status', 'captured');
          span?.setTag('capture.file_size', compressed.data.length);
          span?.setTag('capture.s3_key', s3Key);

          return { ...base, status: 'captured' as const, s3Key, fileSize: compressed.data.length };
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err);
          span?.setTag('capture.status', 'error');
          logger.error('Webcam capture failed', {
            webcamId: webcam.id,
            webcamName: webcam.name,
            error: message,
          });
          return { ...base, status: 'error' as const, error: message };
        }
      }
    );
  }

  private async resolveDateTime(webcam: Webcam, imageBuffer: Buffer): Promise<string> {
    if (webcam.ocrEnabled && this.dateTimeDetector) {
      const detected = await this.dateTimeDetector.detect(imageBuffer, webcam.timezone);
      if (detected) return detected;
    }
    return new Date().toISOString();
  }
}
