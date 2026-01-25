import { prisma } from '@/lib/prisma';
import { Webcam, Snapshot, Prisma } from '@prisma/client';

export interface IWebcamRepository {
  findAllActive(): Promise<Webcam[]>;
  findActiveWithLatestSnapshot(): Promise<(Webcam & { lastSnapshotAt: Date | null })[]>;
  findById(id: string): Promise<Webcam | null>;
  findLatestSnapshot(webcamId: string): Promise<Snapshot | null>;
  findSnapshotsInRange(
    webcamId: string,
    startDate: Date,
    endDate: Date,
    limit?: number,
    offset?: number
  ): Promise<{ snapshots: Snapshot[]; total: number }>;
  saveSnapshot(data: Prisma.SnapshotUncheckedCreateInput): Promise<Snapshot>;
  findSnapshotPosition(
    webcamId: string,
    snapshotId: string,
    startDate: Date,
    endDate: Date
  ): Promise<{ position: number } | null>;
}

export class WebcamRepository implements IWebcamRepository {
  async findAllActive(): Promise<Webcam[]> {
    return prisma.webcam.findMany({
      where: { active: true },
    });
  }

  async findActiveWithLatestSnapshot(): Promise<(Webcam & { lastSnapshotAt: Date | null })[]> {
    // Fetch all active webcams
    const webcams = await prisma.webcam.findMany({
      where: { active: true },
      include: {
        snapshots: {
          orderBy: { capturedAt: 'desc' },
          take: 1,
        },
      },
    });

    // Flatten the structure for easier use
    return webcams.map((webcam) => ({
      ...webcam,
      lastSnapshotAt: webcam.snapshots[0]?.capturedAt || null,
    }));
  }

  async findById(id: string): Promise<Webcam | null> {
    return prisma.webcam.findUnique({
      where: { id },
    });
  }

  async findLatestSnapshot(webcamId: string): Promise<Snapshot | null> {
    return prisma.snapshot.findFirst({
      where: { webcamId },
      orderBy: { capturedAt: 'desc' },
    });
  }

  async findSnapshotsInRange(
    webcamId: string,
    startDate: Date,
    endDate: Date,
    limit: number = 100,
    offset: number = 0
  ): Promise<{ snapshots: Snapshot[]; total: number }> {
    const [snapshots, total] = await Promise.all([
      prisma.snapshot.findMany({
        where: {
          webcamId,
          capturedAt: {
            gte: startDate,
            lte: endDate,
          },
        },
        orderBy: { capturedAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      prisma.snapshot.count({
        where: {
          webcamId,
          capturedAt: {
            gte: startDate,
            lte: endDate,
          },
        },
      }),
    ]);

    return { snapshots, total };
  }

  async saveSnapshot(data: Prisma.SnapshotUncheckedCreateInput): Promise<Snapshot> {
    return prisma.snapshot.create({
      data,
    });
  }

  async findSnapshotPosition(
    webcamId: string,
    snapshotId: string,
    startDate: Date,
    endDate: Date
  ): Promise<{ position: number } | null> {
    const snapshot = await prisma.snapshot.findUnique({
      where: { id: snapshotId },
    });

    if (!snapshot) return null;

    const count = await prisma.snapshot.count({
      where: {
        webcamId,
        capturedAt: {
          gt: snapshot.capturedAt, // Newer snapshots (since desc order) come before
          gte: startDate,
          lte: endDate,
        },
      },
    });

    return { position: count };
  }
}

export const webcamRepository = new WebcamRepository();
