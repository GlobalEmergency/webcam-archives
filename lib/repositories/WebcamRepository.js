import { prisma } from '../prisma.js';

export class WebcamRepository {
  async findAllActive() {
    return prisma.webcam.findMany({
      where: { active: true },
    });
  }

  async findById(id) {
    return prisma.webcam.findUnique({
      where: { id },
    });
  }

  async findLatestSnapshot(webcamId) {
    return prisma.snapshot.findFirst({
      where: { webcamId },
      orderBy: { capturedAt: 'desc' },
    });
  }

  async findSnapshotsInRange(webcamId, startDate, endDate, limit = 100, offset = 0) {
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

  async saveSnapshot(data) {
    return prisma.snapshot.create({
      data,
    });
  }
}
