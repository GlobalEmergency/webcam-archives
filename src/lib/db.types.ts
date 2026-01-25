/**
 * Database Service Types
 * Following Interface Segregation Principle (ISP) and Dependency Inversion Principle (DIP)
 */

import { PrismaClient } from '@prisma/client';

export type ConnectionStatus = 'connected' | 'disconnected' | 'error' | 'connecting';

export interface DatabaseConnectionInfo {
  status: ConnectionStatus;
  message?: string;
  lastChecked: Date;
}

/**
 * Database Service Interface
 * Abstracts database operations to allow for different implementations
 * and graceful degradation when database is unavailable
 */
export interface DatabaseService {
  /**
   * Check if the database connection is healthy
   */
  healthCheck(): Promise<DatabaseConnectionInfo>;

  /**
   * Get the underlying Prisma client
   * Returns null if database is not available
   */
  getClient(): PrismaClient | null;

  /**
   * Check if the database is currently available
   */
  isAvailable(): boolean;
}

/**
 * Custom database error types
 */
export class DatabaseConnectionError extends Error {
  constructor(
    message: string,
    public readonly cause?: Error
  ) {
    super(message);
    this.name = 'DatabaseConnectionError';
  }
}

export class DatabaseOperationError extends Error {
  constructor(
    message: string,
    public readonly cause?: Error
  ) {
    super(message);
    this.name = 'DatabaseOperationError';
  }
}
