import { createHash } from "node:crypto";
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

/** Verrou commun aux migrations : plusieurs instances serverless peuvent démarrer en même temps. */
export const MIGRATION_LOCK = 727274;

export async function getState(q: Queryable, key: string): Promise<string | null> {
  const { rows } = await q.query(`SELECT value FROM schema_state WHERE key = $1`, [key]);
  return rows[0]?.value ?? null;
}

export const setState = (q: Queryable, key: string, value: string) =>
  q.query(
    `INSERT INTO schema_state (key, value) VALUES ($1,$2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, applied_at = now()`,
    [key, value],
  );

/**
 * Applique le schéma s'il a changé depuis le dernier démarrage. L'empreinte évite de rejouer
 * les ALTER TABLE (qui verrouillent les tables) à chaque démarrage à froid.
 */
export async function migrate(db: Db) {
  const version = createHash("sha256").update(SCHEMA).digest("hex").slice(0, 16);
  const exists = await db.query(`SELECT to_regclass('schema_state') IS NOT NULL AS ok`);
  if (exists.rows[0].ok && (await getState(db, "schema")) === version) return;
  // Script multi-instructions = une seule transaction : le verrou tient jusqu'à la fin
  await db.exec(
    `SELECT pg_advisory_xact_lock(${MIGRATION_LOCK});\n${SCHEMA}
     INSERT INTO schema_state (key, value) VALUES ('schema', '${version}')
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, applied_at = now();`,
  );
}
