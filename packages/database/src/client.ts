import { sql } from 'drizzle-orm';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './schema/index';
import { rlsSessionContextSchema, type RlsSessionContext } from './validation';

export type GHealthDatabase = NodePgDatabase<typeof schema>;

export function createDatabasePool(connectionString: string): pg.Pool {
  return new pg.Pool({ connectionString });
}

export function createDbClient(pool: pg.Pool): GHealthDatabase {
  return drizzle(pool, { schema });
}

/**
 * Executes a callback inside a transaction with transaction-local PostgreSQL RLS GUCs.
 * Every backend query using the least-privilege runtime role should run through this helper.
 */
export async function withRlsContext<T>(
  db: GHealthDatabase,
  context: RlsSessionContext,
  fn: (tx: Parameters<Parameters<GHealthDatabase['transaction']>[0]>[0]) => Promise<T>,
): Promise<T> {
  const valid = rlsSessionContextSchema.parse(context);
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.user_id', ${valid.userId}, true)`);
    await tx.execute(sql`SELECT set_config('app.user_roles', ${valid.roles.join(',')}, true)`);
    await tx.execute(sql`SELECT set_config('app.partner_ids', ${valid.partnerIds.join(',')}, true)`);
    await tx.execute(sql`SELECT set_config('app.user_phone', ${valid.userPhone ?? ''}, true)`);
    return fn(tx);
  });
}
