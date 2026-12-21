import { Router } from "express";
import type { ZodObject, ZodRawShape } from "zod";
import type { Db } from "../db/index.ts";
import { notFound, parse } from "../lib/http.ts";
import { numeric } from "../lib/util.ts";

interface CrudOptions {
  table: string;
  pk?: string;
  schema: ZodObject<ZodRawShape>;
  json?: string[];
  numeric?: string[];
  orderBy?: string;
}

const ident = (s: string) => {
  if (!/^[a-z_][a-z0-9_]*$/.test(s)) throw new Error(`identifiant SQL invalide: ${s}`);
  return s;
};

/** Petit CRUD générique pour les tables simples de l'administration. */
export function crud(db: Db, o: CrudOptions) {
  const r = Router();
  const table = ident(o.table);
  const pk = ident(o.pk ?? "id");
  const json = new Set(o.json ?? []);
  const out = (row: Record<string, any>) => numeric(row, o.numeric ?? []);
  const val = (k: string, v: unknown) => (json.has(k) ? JSON.stringify(v) : v);

  r.get("/", async (_req, res) => {
    const { rows } = await db.query(`SELECT * FROM ${table} ORDER BY ${o.orderBy ?? pk}`);
    res.json(rows.map(out));
  });

  r.get("/:id", async (req, res) => {
    const { rows } = await db.query(`SELECT * FROM ${table} WHERE ${pk}::text = $1`, [req.params.id]);
    if (!rows[0]) throw notFound();
    res.json(out(rows[0]));
  });

  r.post("/", async (req, res) => {
    const b = parse(o.schema, req.body) as Record<string, unknown>;
    const keys = Object.keys(b).map(ident);
    const { rows } = await db.query(
      `INSERT INTO ${table} (${keys.join(",")}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(",")}) RETURNING *`,
      keys.map((k) => val(k, b[k])),
    );
    res.status(201).json(out(rows[0]));
  });

  r.patch("/:id", async (req, res) => {
    const b = parse(o.schema.partial(), req.body) as Record<string, unknown>;
    const keys = Object.keys(b).filter((k) => b[k] !== undefined).map(ident);
    if (!keys.length) {
      const { rows } = await db.query(`SELECT * FROM ${table} WHERE ${pk}::text = $1`, [req.params.id]);
      if (!rows[0]) throw notFound();
      return void res.json(out(rows[0]));
    }
    const { rows } = await db.query(
      `UPDATE ${table} SET ${keys.map((k, i) => `${k} = $${i + 2}`).join(", ")} WHERE ${pk}::text = $1 RETURNING *`,
      [req.params.id, ...keys.map((k) => val(k, b[k]))],
    );
    if (!rows[0]) throw notFound();
    res.json(out(rows[0]));
  });

  r.delete("/:id", async (req, res) => {
    const { rows } = await db.query(`DELETE FROM ${table} WHERE ${pk}::text = $1 RETURNING ${pk}`, [req.params.id]);
    if (!rows[0]) throw notFound();
    res.status(204).end();
  });

  return r;
}
