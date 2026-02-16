import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CaptureSnapshotUseCase } from '../application/CaptureSnapshotUseCase.js';
import { Webcam } from '../domain/Webcam.js';
import { IWebcamRepository } from '../domain/ports/IWebcamRepository.js';
import { IImageFetcher } from '../domain/ports/IImageFetcher.js';
import { IImageStorage } from '../domain/ports/IImageStorage.js';
import { IImageProcessor } from '../domain/ports/IImageProcessor.js';
import { IDateTimeDetector } from '../domain/ports/IDateTimeDetector.js';

function createWebcam(overrides: Partial<Webcam> = {}): Webcam {
  return {
    id: 'webcam-1',
    name: 'Test Cam',
    url: 'https://example.com/cam.jpg',
    refreshRate: 900,
    ocrEnabled: false,
    timezone: 'UTC',
    ...overrides,
  };
}

function createMockRepository(): IWebcamRepository {
  return {
    findActiveBatch: vi.fn().mockResolvedValue([]),
    findLatestHash: vi.fn().mockResolvedValue(null),
    saveSnapshot: vi.fn().mockResolvedValue(undefined),
  };
}

function createMockFetcher(): IImageFetcher {
  return {
    fetch: vi.fn().mockResolvedValue(Buffer.from('fake-image-data')),
  };
}

function createMockStorage(): IImageStorage {
  return {
    upload: vi.fn().mockResolvedValue('https://s3.example.com/key.jpg'),
  };
}

function createMockProcessor(): IImageProcessor {
  return {
    compress: vi.fn().mockResolvedValue({
      data: Buffer.from('compressed'),
      width: 1920,
      height: 1080,
    }),
    computeHash: vi.fn().mockReturnValue('abc123hash'),
  };
}

function createMockDetector(): IDateTimeDetector {
  return {
    detect: vi.fn().mockResolvedValue('2026-02-15T12:00:00.000Z'),
  };
}

describe('CaptureSnapshotUseCase', () => {
  let repository: IWebcamRepository;
  let fetcher: IImageFetcher;
  let storage: IImageStorage;
  let processor: IImageProcessor;
  let detector: IDateTimeDetector;
  let useCase: CaptureSnapshotUseCase;

  beforeEach(() => {
    repository = createMockRepository();
    fetcher = createMockFetcher();
    storage = createMockStorage();
    processor = createMockProcessor();
    detector = createMockDetector();
    useCase = new CaptureSnapshotUseCase(repository, fetcher, storage, processor, detector);
  });

  it('captures a new snapshot successfully', async () => {
    const webcam = createWebcam();
    const result = await useCase.execute(webcam);

    expect(result.status).toBe('captured');
    expect(result.webcamId).toBe('webcam-1');
    expect(result.s3Key).toContain('webcams/webcam-1/');
    expect(result.fileSize).toBe(Buffer.from('compressed').length);

    expect(fetcher.fetch).toHaveBeenCalledWith(webcam.url);
    expect(processor.computeHash).toHaveBeenCalled();
    expect(processor.compress).toHaveBeenCalled();
    expect(storage.upload).toHaveBeenCalled();
    expect(repository.saveSnapshot).toHaveBeenCalledWith(
      expect.objectContaining({
        webcamId: 'webcam-1',
        imageHash: 'abc123hash',
        width: 1920,
        height: 1080,
      })
    );
  });

  it('skips duplicate images', async () => {
    vi.mocked(repository.findLatestHash).mockResolvedValue('abc123hash');

    const result = await useCase.execute(createWebcam());

    expect(result.status).toBe('duplicate');
    expect(storage.upload).not.toHaveBeenCalled();
    expect(repository.saveSnapshot).not.toHaveBeenCalled();
  });

  it('uses capture time when OCR is disabled', async () => {
    const webcam = createWebcam({ ocrEnabled: false });
    await useCase.execute(webcam);

    expect(detector.detect).not.toHaveBeenCalled();

    const savedData = vi.mocked(repository.saveSnapshot).mock.calls[0][0];
    expect(savedData.detectedDatetime).toBeDefined();
    // Should be an ISO string (capture time)
    expect(() => new Date(savedData.detectedDatetime).toISOString()).not.toThrow();
  });

  it('calls OCR when ocrEnabled is true', async () => {
    const webcam = createWebcam({ ocrEnabled: true, timezone: 'Europe/Madrid' });
    await useCase.execute(webcam);

    expect(detector.detect).toHaveBeenCalledWith(
      expect.any(Buffer),
      'Europe/Madrid'
    );

    const savedData = vi.mocked(repository.saveSnapshot).mock.calls[0][0];
    expect(savedData.detectedDatetime).toBe('2026-02-15T12:00:00.000Z');
  });

  it('falls back to capture time when OCR returns null', async () => {
    vi.mocked(detector.detect).mockResolvedValue(null);
    const webcam = createWebcam({ ocrEnabled: true });

    await useCase.execute(webcam);

    const savedData = vi.mocked(repository.saveSnapshot).mock.calls[0][0];
    expect(savedData.detectedDatetime).toBeDefined();
    expect(savedData.detectedDatetime).not.toBe('2026-02-15T12:00:00.000Z');
  });

  it('works without a date detector (null)', async () => {
    const useCaseNoOcr = new CaptureSnapshotUseCase(
      repository, fetcher, storage, processor, null
    );
    const webcam = createWebcam({ ocrEnabled: true });

    const result = await useCaseNoOcr.execute(webcam);

    expect(result.status).toBe('captured');
    const savedData = vi.mocked(repository.saveSnapshot).mock.calls[0][0];
    expect(savedData.detectedDatetime).toBeDefined();
  });

  it('returns error status when fetch fails', async () => {
    vi.mocked(fetcher.fetch).mockRejectedValue(new Error('Network error'));

    const result = await useCase.execute(createWebcam());

    expect(result.status).toBe('error');
    expect(result.error).toBe('Network error');
    expect(storage.upload).not.toHaveBeenCalled();
  });

  it('returns error status when upload fails', async () => {
    vi.mocked(storage.upload).mockRejectedValue(new Error('S3 down'));

    const result = await useCase.execute(createWebcam());

    expect(result.status).toBe('error');
    expect(result.error).toBe('S3 down');
  });
});
