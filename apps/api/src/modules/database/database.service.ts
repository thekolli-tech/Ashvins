import { Injectable, Logger, OnModuleDestroy, ServiceUnavailableException } from '@nestjs/common';
import {
  createDatabasePool,
  createDbClient,
  withRlsContext,
  type GHealthDatabase,
  type RlsSessionContext,
} from '@g-health/database';
import type pg from 'pg';

export type DbTransaction = Parameters<Parameters<GHealthDatabase['transaction']>[0]>[0];

export function assertRestrictedRuntimeRole(connectionUrl: string): void {
  let username: string;
  try {
    username = decodeURIComponent(new URL(connectionUrl).username).toLowerCase();
  } catch {
    return;
  }
  if (
    username.includes('owner') ||
    username.includes('migrator') ||
    username === 'postgres' ||
    username === 'neondb_owner'
  ) {
    throw new ServiceUnavailableException(
      'Runtime API must use a restricted NOBYPASSRLS database role (e.g. ghealth_app), never an owner or migrator role.',
    );
  }
}

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private pool: pg.Pool | null = null;
  private db: GHealthDatabase | null = null;

  private ensureInitialized(): GHealthDatabase {
    if (this.db) return this.db;
    const url = process.env.DATABASE_URL;
    if (!url) {
      throw new ServiceUnavailableException(
        'Database runtime connection (DATABASE_URL) is not configured.',
      );
    }
    if (process.env.APP_ENV === 'production') {
      assertRestrictedRuntimeRole(url);
    }
    this.logger.log('Initializing restricted PostgreSQL runtime pool');
    this.pool = createDatabasePool(url);
    this.db = createDbClient(this.pool);
    return this.db;
  }

  getClient(): GHealthDatabase {
    return this.ensureInitialized();
  }

  async withRls<T>(
    context: RlsSessionContext,
    fn: (tx: DbTransaction) => Promise<T>,
  ): Promise<T> {
    const db = this.ensureInitialized();
    return withRlsContext(db, context, fn);
  }

  async onModuleDestroy(): Promise<void> {
    if (this.pool) {
      await this.pool.end();
      this.pool = null;
      this.db = null;
    }
  }
}
