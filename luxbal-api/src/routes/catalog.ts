import { Router } from "express";
import { z } from "zod";
import type { Db } from "../db/index.ts";
import { notFound, parse } from "../lib/http.ts";
import { LANGS, type Lang } from "../lib/util.ts";
import { presentProduct, releaseExpired } from "../services/catalog.ts";

const csv = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .transform((v) => (v == null ? [] : (Array.isArray(v) ? v : v.split(",")).map((s) => s.trim()).filter(Boolean)));

export const listQuery = z.object({
  lang: z.enum(LANGS).default("fr"),
  universe: z.enum(["luxbal", "ofeir"]).optional(),
  category: z.string().optional(),
  gender: csv,
  condition: z.enum(["new", "used"]).optional(),
  grade: csv,
  brand: csv,
  size: csv,
  color: csv,
  min_price: z.coerce.number().optional(),
  max_price: z.coerce.number().optional(),
  promo: z.coerce.boolean().optional(),
  new_days: z.coerce.number().int().positive().optional(),
  featured: z.coerce.boolean().optional(),
  include_sold: z.coerce.boolean().optional(),
  q: z.string().trim().max(100).optional(),
  sort: z.enum(["new", "price_asc", "price_desc", "relevance"]).default("new"),
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(60).default(24),
  exclude: z.coerce.number().int().optional(),
});
export type ListQuery = z.infer<typeof listQuery>;

const EFFECTIVE = `COALESCE(LEAST(p.promo_price, p.price), p.price)`;

/** Construit la clause WHERE commune à la liste et aux facettes. */
function buildWhere(q: ListQuery, opts: { admin?: boolean; skip?: string } = {}) {
  const where: string[] = [];
  const params: unknown[] = [];
  const add = (sql: string, v: unknown) => {
    params.push(v);
    where.push(sql.replace("?", `$${params.length}`));
  };
  if (!opts.admin) {
    where.push(q.include_sold ? `p.status <> 'archived'` : `p.status IN ('available','reserved')`);
  }
  if (q.universe) add(`p.universe = ?`, q.universe);
  if (q.category) {
    params.push(q.category);
    const i = `$${params.length}`;
    where.push(`p.category_id IN (SELECT id FROM categories WHERE slug = ${i} OR parent_id = (SELECT id FROM categories WHERE slug = ${i}))`);
  }
  if (q.gender.length && opts.skip !== "gender") add(`p.gender = ANY(?::text[])`, q.gender);
  if (q.condition && opts.skip !== "condition") add(`p.condition = ?`, q.condition);
  if (q.grade.length) add(`p.grade = ANY(?::text[])`, q.grade);
  if (q.brand.length && opts.skip !== "brand") add(`p.brand = ANY(?::text[])`, q.brand);
  if (q.size.length && opts.skip !== "size") add(`p.sizes && ?::text[]`, q.size);
  if (q.color.length && opts.skip !== "color") add(`p.color = ANY(?::text[])`, q.color);
  if (q.min_price != null) add(`${EFFECTIVE} >= ?`, q.min_price);
  if (q.max_price != null) add(`${EFFECTIVE} <= ?`, q.max_price);
  if (q.promo) where.push(`p.promo_price IS NOT NULL AND p.promo_price < p.price`);
  if (q.new_days) add(`p.created_at >= now() - (? || ' days')::interval`, String(q.new_days));
  if (q.featured) where.push(`p.featured`);
  if (q.exclude) add(`p.id <> ?`, q.exclude);
  if (q.q) {
    params.push(`%${q.q.toLowerCase()}%`);
    const i = `$${params.length}`;
    where.push(
      `(lower(p.sku) LIKE ${i} OR lower(p.brand) LIKE ${i} OR lower(p.color) LIKE ${i} OR lower(p.i18n::text) LIKE ${i} OR lower(COALESCE(c.name::text,'')) LIKE ${i})`,
    );
  }
  return { where: where.length ? `WHERE ${where.join(" AND ")}` : "", params };
}

export async function listProducts(db: Db, q: ListQuery, opts: { admin?: boolean; status?: string } = {}) {
  const { where, params } = buildWhere(q, opts);
  let w = where;
  if (opts.status) {
    params.push(opts.status);
    w = `${w ? `${w} AND` : "WHERE"} p.status = $${params.length}`;
  }
  const order =
    q.sort === "price_asc"
      ? `${EFFECTIVE} ASC, p.id DESC`
      : q.sort === "price_desc"
        ? `${EFFECTIVE} DESC, p.id DESC`
        : q.sort === "relevance"
          ? `p.featured DESC, (p.status = 'available') DESC, p.created_at DESC`
          : `(p.status = 'available') DESC, p.created_at DESC, p.id DESC`;
  params.push(q.per_page, (q.page - 1) * q.per_page);
  const { rows } = await db.query(
    `SELECT p.*, c.slug AS category_slug, c.name AS category_name, count(*) OVER() AS total_count
     FROM products p LEFT JOIN categories c ON c.id = p.category_id
     ${w} ORDER BY ${order} LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );
  const total = rows[0] ? Number(rows[0].total_count) : 0;
  return {
    items: rows.map((r) => presentProduct(r, q.lang as Lang)),
    total,
    page: q.page,
    per_page: q.per_page,
    pages: Math.max(1, Math.ceil(total / q.per_page)),
  };
}

async function facets(db: Db, q: ListQuery) {
  const run = async (skip: string, select: string) => {
    const { where, params } = buildWhere(q, { skip });
    const { rows } = await db.query(
      `SELECT ${select}, count(*)::int AS count FROM products p LEFT JOIN categories c ON c.id = p.category_id ${where} GROUP BY 1 ORDER BY 1`,
      params,
    );
    return rows.filter((r) => r.value != null && r.value !== "").map((r) => ({ value: r.value, count: r.count }));
  };
  const [brand, color, gender, condition, size] = await Promise.all([
    run("brand", "p.brand AS value"),
    run("color", "p.color AS value"),
    run("gender", "p.gender AS value"),
    run("condition", "p.condition AS value"),
    run("size", "unnest(p.sizes) AS value"),
  ]);
  const { where, params } = buildWhere({ ...q, min_price: undefined, max_price: undefined });
  const range = await db.query(
    `SELECT min(${EFFECTIVE})::float AS min, max(${EFFECTIVE})::float AS max FROM products p LEFT JOIN categories c ON c.id = p.category_id ${where}`,
    params,
  );
  return { brand, color, gender, condition, size, price: range.rows[0] ?? { min: 0, max: 0 } };
}

export function catalogRouter(db: Db) {
  const r = Router();

  r.get("/products", async (req, res) => {
    await releaseExpired(db);
    const q = parse(listQuery, req.query);
    const [list, f] = await Promise.all([listProducts(db, q), req.query.facets === "0" ? null : facets(db, q)]);
    res.json({ ...list, facets: f });
  });

  r.get("/products/:slug", async (req, res) => {
    const lang = (LANGS as readonly string[]).includes(String(req.query.lang)) ? (req.query.lang as Lang) : "fr";
    const { rows } = await db.query(
      `SELECT p.*, c.slug AS category_slug, c.name AS category_name FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE (p.slug = $1 OR p.sku = $1) AND p.status <> 'archived'`,
      [req.params.slug],
    );
    if (!rows[0]) throw notFound("Produit");
    const product = presentProduct(rows[0], lang);
    const similar = await listProducts(
      db,
      parse(listQuery, {
        lang,
        universe: product.universe,
        category: product.category?.slug,
        exclude: product.id,
        per_page: 4,
        sort: "relevance",
      }),
    );
    res.json({ product, similar: similar.items });
  });

  r.get("/categories", async (req, res) => {
    const lang = (LANGS as readonly string[]).includes(String(req.query.lang)) ? (req.query.lang as Lang) : "fr";
    const params: unknown[] = [];
    let w = "";
    if (req.query.universe) {
      params.push(String(req.query.universe));
      w = `WHERE c.universe = $1`;
    }
    const { rows } = await db.query(
      `SELECT c.*, (SELECT count(*)::int FROM products p WHERE p.status IN ('available','reserved')
          AND p.category_id IN (SELECT id FROM categories x WHERE x.id = c.id OR x.parent_id = c.id)) AS product_count
       FROM categories c ${w} ORDER BY c.position, c.id`,
      params,
    );
    res.json(rows.map((c) => ({ ...c, label: c.name?.[lang] || c.name?.fr || c.slug })));
  });

  return r;
}
