import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import { logger } from './logger.js';

const { Pool } = pg;

export class DatabaseConnection {
  private pool: pg.Pool | null = null;
  private prisma: PrismaClient | null = null;

  constructor(
    private readonly connectionString: string,
    private readonly maxConnections: number = 25
  ) {}

  getClient(): PrismaClient {
    if (!this.prisma) {
      this.pool = new Pool({
        connectionString: this.connectionString,
        max: this.maxConnections,
        idleTimeoutMillis: 30_000,
        connectionTimeoutMillis: 10_000,
      });

      this.pool.on('error', (err) => {
        logger.error('Database pool error', { error: err.message });
      });

      const adapter = new PrismaPg(this.pool);
      this.prisma = new PrismaClient({
        adapter,
        log: ['error', 'warn'],
      });
    }
    return this.prisma;
  }

  async shutdown(): Promise<void> {
    if (this.prisma) {
      await this.prisma.$disconnect();
      this.prisma = null;
    }
    if (this.pool) {
      await this.pool.end();
      this.pool = null;
    }
  }
}
