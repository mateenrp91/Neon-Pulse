import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';
import { resolveDatabaseSsl } from './ssl.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export const isDatabaseConfigured = Boolean(
  process.env.SQL_HOST?.trim() && process.env.SQL_DB_NAME?.trim()
);

function createMockDb(): NodePgDatabase<typeof schema> {
  const createChain = (): unknown => {
    const fn = () => createChain();
    return new Proxy(fn, {
      get(_target, prop) {
        if (prop === 'then') {
          return (resolve: (val: unknown[]) => unknown) => Promise.resolve([]).then(resolve);
        }
        if (prop === 'catch') {
          return () => Promise.resolve([]);
        }
        if (prop === 'finally') {
          return (cb: () => void) => Promise.resolve([]).finally(cb);
        }
        if (prop === 'transaction') {
          return async (cb: (tx: unknown) => Promise<unknown>) => cb(createChain());
        }
        return fn;
      },
      apply() {
        return createChain();
      },
    });
  };
  return createChain() as NodePgDatabase<typeof schema>;
}

export const createPool = () => {
  if (!isDatabaseConfigured) {
    return undefined;
  }
  if (!global._postgresPool) {
    const ssl = resolveDatabaseSsl(process.env.SQL_HOST);
    global._postgresPool = new Pool({
      host: process.env.SQL_HOST,
      user: process.env.SQL_USER,
      password: process.env.SQL_PASSWORD,
      database: process.env.SQL_DB_NAME,
      ssl,
      max: 10,
      connectionTimeoutMillis: 15000,
    });

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

let db: NodePgDatabase<typeof schema>;
const pool = createPool();
if (pool) {
  db = drizzle(pool, { schema });
} else {
  console.warn('[AI Studio] Database not connected (SQL_HOST/SQL_DB_NAME unset) — using in-memory mock');
  db = createMockDb();
}

export { db };
