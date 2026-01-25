/**
 * Database Service Implementation
 * Following SOLID principles:
 * - Single Responsibility: Manages database connection and health
 * - Dependency Inversion: Depends on DatabaseService interface
 * - Open/Closed: Open for extension (can add new implementations)
 */

import { PrismaClient } from '@prisma/client';
import type { DatabaseService, DatabaseConnectionInfo } from './db.types';
import { DatabaseConnectionError } from './db.types';
import { prisma } from './prisma';

/**
 * Prisma-based Database Service Implementation
 */
class PrismaDatabaseService implements DatabaseService {
  private client: PrismaClient | null;
  private lastHealthCheck: DatabaseConnectionInfo;

  constructor(prismaClient: PrismaClient | null) {
    this.client = prismaClient;
    this.lastHealthCheck = {
      status: prismaClient ? 'connected' : 'disconnected',
      message: prismaClient ? 'Initialized' : 'Database client not available',
      lastChecked: new Date(),
    };

    // Perform initial health check if client is available
    if (this.client) {
      this.healthCheck().catch((error) => {
        console.error('[DatabaseService] Initial health check failed:', error);
      });
    }
  }

  /**
   * Perform a health check on the database connection
   */
  async healthCheck(): Promise<DatabaseConnectionInfo> {
    const now = new Date();

    if (!this.client) {
      this.lastHealthCheck = {
        status: 'disconnected',
        message: 'Prisma client is not initialized',
        lastChecked: now,
      };
      return this.lastHealthCheck;
    }

    try {
      // Simple query to check database connectivity
      await this.client.$queryRaw`SELECT 1`;

      this.lastHealthCheck = {
        status: 'connected',
        message: 'Database connection is healthy',
        lastChecked: now,
      };
    } catch (error) {
      console.error('[DatabaseService] Health check failed:', error);

      this.lastHealthCheck = {
        status: 'error',
        message: error instanceof Error ? error.message : 'Unknown error',
        lastChecked: now,
      };
    }

    return this.lastHealthCheck;
  }

  /**
   * Get the underlying Prisma client
   * Returns null if database is not available
   */
  getClient(): PrismaClient | null {
    return this.client;
  }

  /**
   * Check if the database is currently available
   */
  isAvailable(): boolean {
    return this.client !== null && this.lastHealthCheck.status === 'connected';
  }

  /**
   * Execute a database operation with error handling
   * This provides a safety wrapper around database operations
   */
  async executeWithFallback<T>(
    operation: (client: PrismaClient) => Promise<T>,
    fallback: T
  ): Promise<T> {
    if (!this.client) {
      console.warn('[DatabaseService] Database not available, using fallback');
      return fallback;
    }

    try {
      return await operation(this.client);
    } catch (error) {
      console.error('[DatabaseService] Operation failed:', error);

      // Re-check health
      await this.healthCheck();

      return fallback;
    }
  }
}

// Export singleton instance
export const databaseService = new PrismaDatabaseService(prisma);

/**
 * Helper function to get Prisma client with availability check
 * Throws an error if database is not available
 */
export function getPrismaClient(): PrismaClient {
  const client = databaseService.getClient();

  if (!client) {
    throw new DatabaseConnectionError(
      'Database is not available. Please check your DATABASE_URL configuration.'
    );
  }

  return client;
}

/**
 * Helper function to safely get Prisma client
 * Returns null if database is not available (no throwing)
 */
export function getPrismaClientSafe(): PrismaClient | null {
  return databaseService.getClient();
}

/**
 * Export the database service for advanced usage
 */
export { type DatabaseService } from './db.types';
export default databaseService;
