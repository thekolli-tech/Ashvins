import { Injectable, OnModuleDestroy, ServiceUnavailableException } from '@nestjs/common';
import {
  createDatabasePool,
  createDbClient,
  withRlsContext,
  type GHealthDatabase,
  type RlsSessionContext,
} from '@g-health/database';
import type pg from 'pg';

export type DbTransaction = Parameters<Parameters<GHealthDatabase['transaction']>[0]>[0];

@Injectable()
export class DatabaseService implements OnModuleDestroy {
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
    // Never allow using migration/owner role name implicitly by runtime warning check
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
