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

    async saveSnapshot(data) {
        return prisma.snapshot.create({
            data,
        });
    }
}
