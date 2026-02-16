import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ProcessWebcamBatchUseCase } from '../application/ProcessWebcamBatchUseCase.js';
import { CaptureSnapshotUseCase } from '../application/CaptureSnapshotUseCase.js';
import { IWebcamRepository, WebcamWithLastCapture } from '../domain/ports/IWebcamRepository.js';

function createWebcam(
  id: string,
  lastCapturedAt: Date | null = null,
  refreshRate: number = 900
): WebcamWithLastCapture {
  return {
    id,
    name: `Cam ${id}`,
    url: `https://example.com/${id}.jpg`,
    refreshRate,
    ocrEnabled: false,
    timezone: 'UTC',
    lastCapturedAt,
  };
}

describe('ProcessWebcamBatchUseCase', () => {
  let repository: IWebcamRepository;
  let captureSnapshot: CaptureSnapshotUseCase;
  let useCase: ProcessWebcamBatchUseCase;

  beforeEach(() => {
    repository = {
      findActiveBatch: vi.fn().mockResolvedValue([]),
      findLatestHash: vi.fn().mockResolvedValue(null),
      saveSnapshot: vi.fn().mockResolvedValue(undefined),
    };

    captureSnapshot = {
      execute: vi.fn().mockResolvedValue({ webcamId: '1', webcamName: 'Cam', status: 'captured' }),
    } as unknown as CaptureSnapshotUseCase;

    useCase = new ProcessWebcamBatchUseCase(repository, captureSnapshot, 100, 5);
  });

  it('returns zero stats when no webcams are active', async () => {
    const stats = await useCase.execute();

    expect(stats.total).toBe(0);
    expect(stats.captured).toBe(0);
    expect(stats.durationMs).toBeGreaterThanOrEqual(0);
  });

  it('processes webcams that have never been captured', async () => {
    const webcams = [createWebcam('1'), createWebcam('2')];
    vi.mocked(repository.findActiveBatch).mockResolvedValueOnce(webcams);

    const stats = await useCase.execute();

    expect(stats.total).toBe(2);
    expect(captureSnapshot.execute).toHaveBeenCalledTimes(2);
  });

  it('skips webcams that were recently captured', async () => {
    const recentDate = new Date(); // Just now
    const webcams = [
      createWebcam('1', recentDate, 900), // captured just now, refresh=15min → skip
      createWebcam('2', null), // never captured → process
    ];
    vi.mocked(repository.findActiveBatch).mockResolvedValueOnce(webcams);

    const stats = await useCase.execute();

    expect(stats.total).toBe(1);
    expect(captureSnapshot.execute).toHaveBeenCalledTimes(1);
    expect(vi.mocked(captureSnapshot.execute).mock.calls[0][0].id).toBe('2');
  });

  it('processes webcams past their refresh rate', async () => {
    const oldDate = new Date(Date.now() - 1000 * 1000); // 1000 seconds ago
    const webcams = [createWebcam('1', oldDate, 900)]; // refresh=900s, elapsed=1000s → process
    vi.mocked(repository.findActiveBatch).mockResolvedValueOnce(webcams);

    const stats = await useCase.execute();

    expect(stats.total).toBe(1);
    expect(stats.captured).toBe(1);
  });

  it('tallies duplicates and errors correctly', async () => {
    const webcams = [createWebcam('1'), createWebcam('2'), createWebcam('3')];
    vi.mocked(repository.findActiveBatch).mockResolvedValueOnce(webcams);

    vi.mocked(captureSnapshot.execute)
      .mockResolvedValueOnce({ webcamId: '1', webcamName: 'Cam 1', status: 'captured' })
      .mockResolvedValueOnce({ webcamId: '2', webcamName: 'Cam 2', status: 'duplicate' })
      .mockResolvedValueOnce({
        webcamId: '3',
        webcamName: 'Cam 3',
        status: 'error',
        error: 'timeout',
      });

    const stats = await useCase.execute();

    expect(stats.total).toBe(3);
    expect(stats.captured).toBe(1);
    expect(stats.duplicates).toBe(1);
    expect(stats.errors).toBe(1);
  });

  it('paginates through multiple batches', async () => {
    // First batch: full (size=2), triggers next page
    const batch1 = [createWebcam('a'), createWebcam('b')];
    // Second batch: partial (size=1), stops pagination
    const batch2 = [createWebcam('c')];

    vi.mocked(repository.findActiveBatch)
      .mockResolvedValueOnce(batch1)
      .mockResolvedValueOnce(batch2);

    const smallBatchUseCase = new ProcessWebcamBatchUseCase(repository, captureSnapshot, 2, 5);

    const stats = await smallBatchUseCase.execute();

    expect(stats.total).toBe(3);
    expect(repository.findActiveBatch).toHaveBeenCalledTimes(2);
    // First call: no cursor
    expect(vi.mocked(repository.findActiveBatch).mock.calls[0][0]).toBeNull();
    // Second call: cursor = last id of first batch
    expect(vi.mocked(repository.findActiveBatch).mock.calls[1][0]).toBe('b');
  });
});
