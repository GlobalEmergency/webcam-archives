import crypto from 'crypto';
import { IWebcamRepository } from '../repositories/WebcamRepository';
import { IStorageService } from '../s3';
import { IImageProcessorService } from '../imageProcessor';
import { IWebcamFetcher } from '../fetchers/WebcamFetcher';
import { Snapshot } from '@prisma/client';

export class CaptureSnapshotUseCase {
  constructor(
    private webcamRepository: IWebcamRepository,
    private imageStorage: IStorageService,
    private imageProcessor: IImageProcessorService,
    private webcamFetcher: IWebcamFetcher
  ) {}

  async execute(webcamId: string): Promise<Snapshot | null> {
    const webcam = await this.webcamRepository.findById(webcamId);
    if (!webcam) {
      throw new Error(`Webcam ${webcamId} not found`);
    }

    console.log(`📸 Capturing snapshot for webcam: ${webcam.name} (${webcam.id})`);

    // 1. Fetch
    const imageBuffer = await this.webcamFetcher.fetchImage(webcam.url);

    // 2. Process - Get metadata from original
    // const originalMetadata = await this.imageProcessor.getMetadata(imageBuffer); // Not utilized locally

    // 2.1 Calculate Hash from original (before compression)
    const imageHash = crypto.createHash('sha256').update(imageBuffer).digest('hex');

    // 2.2 Check for duplicates
    const lastSnapshot = await this.webcamRepository.findLatestSnapshot(webcam.id);
    if (lastSnapshot && lastSnapshot.imageHash === imageHash) {
      console.log(`⏭️ Snapshot for webcam ${webcam.name} is a duplicate. Skipping.`);
      return null;
    }

    // 2.3 Compress image before upload
    const compressedBuffer = await this.imageProcessor.compress(imageBuffer, {
      maxWidth: 2048,
      maxHeight: 2048,
      quality: 85,
    });

    // 2.4 Get compressed metadata
    const compressedMetadata = await this.imageProcessor.getMetadata(compressedBuffer);

    // 2.5 Detect datetime
    // If OCR is enabled, use Google Vision API to detect the date in the image.
    // Otherwise, use the current capture time.
    let detectedDatetime: string | null = null;
    if (webcam.ocrEnabled) {
      detectedDatetime = await this.imageProcessor.detectDateTime(imageBuffer);
    }
    if (!detectedDatetime) {
      detectedDatetime = new Date().toISOString();
    }

    // 3. Store compressed image
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const s3Key = `webcams/${webcam.id}/${timestamp}.jpg`;
    const s3Url = await this.imageStorage.upload(compressedBuffer, s3Key, 'image/jpeg');

    // 4. Save to DB with compressed image metadata
    const snapshot = await this.webcamRepository.saveSnapshot({
      webcamId: webcam.id,
      s3Key,
      s3Url,
      detectedDatetime,
      fileSize: compressedMetadata.size,
      width: compressedMetadata.width,
      height: compressedMetadata.height,
      imageHash,
    });

    console.log(
      `✅ Saved snapshot for ${webcam.name}: ${s3Key} (${compressedMetadata.size} bytes)`
    );
    return snapshot;
  }
}
