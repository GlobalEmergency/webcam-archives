import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';

const { Pool } = pg;

// PrismaClient is attached to the `global` object in development to prevent
// exhausting database connections due to hot reloading
const globalForPrisma = global as unknown as {
  prisma: PrismaClient | undefined;
  pool: pg.Pool | undefined;
};

/**
 * Initialize PostgreSQL connection pool
 * This is required for the Prisma adapter in Prisma 7.x
 */
function createConnectionPool(): pg.Pool {
  try {
    if (!process.env.DATABASE_URL) {
      console.error('[Prisma] DATABASE_URL is not defined');
      throw new Error('DATABASE_URL is not defined');
    }

    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 20, // Maximum number of clients in the pool
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    });

    // Handle pool errors
    pool.on('error', (err: Error) => {
      console.error('[Prisma] Unexpected error on idle client', err);
    });

    return pool;
  } catch (error) {
    console.error('[Prisma] Failed to create connection pool:', error);
    throw new Error('Failed to create connection pool');
  }
}

/**
 * Initialize Prisma Client with PostgreSQL adapter
 * Following Single Responsibility Principle - this file only handles Prisma initialization
 */
function createPrismaClient(): PrismaClient {
  try {
    // Reuse existing pool in development to prevent connection exhaustion
    const pool = globalForPrisma.pool || createConnectionPool();

    if (!pool) {
      console.error('[Prisma] Cannot create Prisma client without connection pool');
      throw new Error('Cannot create Prisma client without connection pool');
    }

    // Store pool globally in development
    if (process.env.NODE_ENV !== 'production') {
      globalForPrisma.pool = pool;
    }

    const adapter = new PrismaPg(pool);

    const prisma = new PrismaClient({
      adapter,
      log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
    });

    return prisma;
  } catch (error) {
    console.error('[Prisma] Failed to create Prisma client:', error);
    throw new Error('Failed to create Prisma client');
  }
}

// Initialize Prisma client
export const prisma = globalForPrisma.prisma || createPrismaClient();

// Store in global for development hot-reloading
if (process.env.NODE_ENV !== 'production' && prisma) {
  globalForPrisma.prisma = prisma;
}

/**
 * Get the raw PostgreSQL connection pool for direct queries
 * Useful for PostGIS operations that Prisma doesn't support natively
 */
export function getPool(): pg.Pool {
  if (!globalForPrisma.pool) {
    globalForPrisma.pool = createConnectionPool();
  }
  return globalForPrisma.pool;
}

// Graceful shutdown handler
if (typeof window === 'undefined') {
  process.on('beforeExit', async () => {
    await prisma?.$disconnect();
    await globalForPrisma.pool?.end();
  });
}
