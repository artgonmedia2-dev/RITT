import pg from "pg";
import { PGlite } from "@electric-sql/pglite";
import { SCHEMA } from "./schema.ts";

export type Row = Record<string, any>;
export interface Queryable {
  query<T extends Row = Row>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
}
export interface Db extends Queryable {
  tx<T>(fn: (q: Queryable) => Promise<T>): Promise<T>;
  /** Exécute un script SQL multi-instructions (sans paramètres). */
  exec(sql: string): Promise<void>;
  close(): Promise<void>;
}

/** PostgreSQL réel (production) via DATABASE_URL. */
function pgDb(url: string): Db {
  const pool = new pg.Pool({
    connectionString: url,
    max: Number(process.env.PG_POOL_MAX ?? 5),
    ssl: /localhost|127\.0\.0\.1/.test(url) ? undefined : { rejectUnauthorized: false },
  });
  return {
    query: (sql, params) => pool.query(sql, params as any[]) as any,
    async tx(fn) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const res = await fn({ query: (s, p) => client.query(s, p as any[]) as any });
        await client.query("COMMIT");
        return res;
      } catch (e) {
        await client.query("ROLLBACK");
        throw e;
      } finally {
        client.release();
      }
    },
    exec: async (sql) => void (await pool.query(sql)),
    close: () => pool.end(),
  };
}

/** PostgreSQL embarqué (développement / tests) : mémoire ou dossier local. */
function pgliteDb(dataDir?: string): Db {
  const lite = new PGlite(dataDir);
  // PGlite n'a qu'une connexion : on sérialise les transactions.
  let chain: Promise<unknown> = Promise.resolve();
  return {
    query: (sql, params) => lite.query(sql, params as any[]) as any,
    tx(fn) {
      const run = chain.then(() => lite.transaction((t) => fn({ query: (s, p) => t.query(s, p as any[]) as any })));
      chain = run.catch(() => undefined);
      return run;
    },
    exec: async (sql) => void (await lite.exec(sql)),
    close: () => lite.close(),
  };
}

export function createDb(opts: { url?: string; dataDir?: string; memory?: boolean } = {}): Db {
  if (opts.url) return pgDb(opts.url);
  return pgliteDb(opts.memory ? undefined : opts.dataDir);
}

export async function migrate(db: Db) {
  await db.exec(SCHEMA);
}
