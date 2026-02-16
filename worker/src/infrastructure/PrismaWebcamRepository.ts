import { PrismaClient } from '@prisma/client';
import { IWebcamRepository, WebcamWithLastCapture } from '../domain/ports/IWebcamRepository.js';
import { SnapshotData } from '../domain/Snapshot.js';

export class PrismaWebcamRepository implements IWebcamRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findActiveBatch(
    cursor: string | null,
    batchSize: number
  ): Promise<WebcamWithLastCapture[]> {
    const webcams = await this.prisma.webcam.findMany({
      where: { active: true },
      include: {
        snapshots: {
          orderBy: { capturedAt: 'desc' },
          take: 1,
          select: { capturedAt: true },
        },
      },
      take: batchSize,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      orderBy: { id: 'asc' },
    });

    return webcams.map((w) => ({
      id: w.id,
      name: w.name,
      url: w.url,
      refreshRate: w.refreshRate,
      ocrEnabled: w.ocrEnabled,
      timezone: w.timezone,
      lastCapturedAt: w.snapshots[0]?.capturedAt ?? null,
    }));
  }

  async findLatestHash(webcamId: string): Promise<string | null> {
    const snapshot = await this.prisma.snapshot.findFirst({
      where: { webcamId },
      orderBy: { capturedAt: 'desc' },
      select: { imageHash: true },
    });
    return snapshot?.imageHash ?? null;
  }

  async saveSnapshot(data: SnapshotData): Promise<void> {
    await this.prisma.snapshot.create({ data });
  }
}
