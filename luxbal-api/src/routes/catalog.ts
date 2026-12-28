import { Router } from "express";
import { z } from "zod";
import type { Db, Queryable, Row } from "../db/index.ts";
import { notFound, parse } from "../lib/http.ts";
import { LANGS, type Lang } from "../lib/util.ts";
import { presentProduct, releaseExpired } from "../services/catalog.ts";
import { listCollections, presentCollection } from "../services/collections.ts";
import { categoryCounts, categorySql, FILTER_KEYS, loadTaxonomy, tr, type Category, type Taxonomy } from "../services/taxonomy.ts";

const csv = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .transform((v) => (v == null ? [] : (Array.isArray(v) ? v : [v]).flatMap((s) => s.split(",")).map((s) => s.trim()).filter(Boolean)));

/** Les grades se demandent par lettre (A, B, C) ou par leur nom enregistré. */
const GRADE_LETTER: Record<string, string> = { a: "excellent", b: "tres_bon", c: "bon" };

export const listQuery = z.object({
  lang: z.enum(LANGS).default("fr"),
  universe: z.enum(["luxbal", "ofeir"]).optional(),
  /** Page consultée : chemin de catégorie, ancien slug accepté. */
  category: z.string().optional(),
  collection: z.string().optional(),
  channel: z.enum(["retail", "wholesale", "export"]).optional(),
  /** Filtre « rayon » choisi par le visiteur (plusieurs valeurs possibles). */
  cat: csv,
  season: csv,
  gender: csv,
  condition: csv,
  grade: csv.transform((v) => v.map((g) => GRADE_LETTER[g.toLowerCase()] ?? g)),
  brand: csv,
  size: csv,
  color: csv,
  sale_unit: csv,
  origin: csv,
  availability: csv,
  min_price: z.coerce.number().optional(),
  max_price: z.coerce.number().optional(),
  /** Devise des bornes de prix (MAD par défaut). */
  currency: z.string().length(3).optional(),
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
/** Prix utilisable par le public : jamais celui d'une fiche « pro » ou « sur devis ». */
const PUBLIC_PRICE = `CASE WHEN p.price_mode = 'public' THEN ${EFFECTIVE} END`;
const FROM = `FROM products p LEFT JOIN categories c ON c.id = p.category_id`;

const AVAILABILITY: Record<string, string> = {
  in_stock: `(p.status = 'available' AND p.quantity > 0 AND (p.unique_piece OR p.quantity > p.low_stock))`,
  low: `(p.status = 'available' AND p.quantity > 0 AND NOT p.unique_piece AND p.quantity <= p.low_stock)`,
  out: `(p.status IN ('reserved','sold') OR p.quantity <= 0)`,
};

interface Ctx {
  tx: Taxonomy;
  /** 1 MAD = rate unités de la devise demandée. */
  rate: number;
}

async function context(db: Queryable, q: ListQuery): Promise<Ctx> {
  const code = q.currency?.toUpperCase();
  const [tx, cur] = await Promise.all([
    loadTaxonomy(db),
    code && code !== "MAD" ? db.query(`SELECT rate FROM currencies WHERE code = $1 AND active`, [code]) : null,
  ]);
  return { tx, rate: Number(cur?.rows[0]?.rate ?? 1) || 1 };
}

/** Construit la clause WHERE commune à la liste et aux facettes. */
function buildWhere(ctx: Ctx, q: ListQuery, opts: { admin?: boolean; skip?: string } = {}) {
  const where: string[] = [];
  const params: unknown[] = [];
  const push = (v: unknown) => `$${params.push(v)}`;
  const inList = (key: string, col: string, values: string[]) => {
    if (values.length && opts.skip !== key) where.push(`${col} = ANY(${push(values)}::text[])`);
  };

  const scope = q.category ? ctx.tx.find(q.category) : undefined;
  if (!opts.admin) {
    const withOut = q.include_sold || q.availability.includes("out") || opts.skip === "availability";
    where.push(withOut ? `p.status IN ('available','reserved','sold')` : `p.status IN ('available','reserved')`);
    where.push(`${push(q.channel ?? (scope && ctx.tx.channelOf(scope)) ?? "retail")} = ANY(p.channels)`);
  }
  if (q.category) where.push(scope && (opts.admin || ctx.tx.isVisible(scope)) ? categorySql(ctx.tx, scope, push) : "false");
  if (q.cat.length && opts.skip !== "category") {
    const cats = q.cat.map((p) => ctx.tx.find(p)).filter((x): x is Category => !!x);
    where.push(cats.length ? `(${cats.map((x) => categorySql(ctx.tx, x, push)).join(" OR ")})` : "false");
  }
  if (q.collection) where.push(`EXISTS (SELECT 1 FROM product_collections pl JOIN collections co ON co.id = pl.collection_id WHERE pl.product_id = p.id AND co.slug = ${push(q.collection)}${opts.admin ? "" : " AND co.active"})`);
  if (q.season.length && opts.skip !== "season")
    where.push(`EXISTS (SELECT 1 FROM product_collections pl JOIN collections co ON co.id = pl.collection_id WHERE pl.product_id = p.id AND co.active AND co.slug = ANY(${push(q.season)}::text[]))`);
  if (q.universe) where.push(`p.universe = ${push(q.universe)}`);
  inList("gender", "p.gender", q.gender);
  inList("condition", "p.condition", q.condition);
  inList("grade", "p.grade", q.grade);
  inList("brand", "p.brand", q.brand);
  inList("sale_unit", "p.sale_unit", q.sale_unit);
  inList("origin", "p.origin", q.origin);
  if (q.size.length && opts.skip !== "size") where.push(`p.sizes && ${push(q.size)}::text[]`);
  if (q.color.length && opts.skip !== "color") where.push(`p.colors && ${push(q.color)}::text[]`);
  if (q.availability.length && opts.skip !== "availability") {
    const parts = q.availability.map((a) => AVAILABILITY[a]).filter(Boolean);
    where.push(parts.length ? `(${parts.join(" OR ")})` : "false");
  }
  if (opts.skip !== "price") {
    if (q.min_price != null) where.push(`${PUBLIC_PRICE} >= ${push(q.min_price / ctx.rate)}`);
    if (q.max_price != null) where.push(`${PUBLIC_PRICE} <= ${push(q.max_price / ctx.rate)}`);
  }
  if (q.promo) where.push(`p.price_mode = 'public' AND p.promo_price IS NOT NULL AND p.promo_price < p.price`);
  if (q.new_days) where.push(`p.created_at >= now() - (${push(String(q.new_days))} || ' days')::interval`);
  if (q.featured) where.push(`p.featured`);
  if (q.exclude) where.push(`p.id <> ${push(q.exclude)}`);
  if (q.q) {
    const i = push(`%${q.q.toLowerCase()}%`);
    where.push(
      `(lower(p.sku) LIKE ${i} OR lower(p.brand) LIKE ${i} OR lower(array_to_string(p.colors, ' ')) LIKE ${i} OR lower(p.i18n::text) LIKE ${i} OR lower(COALESCE(c.name::text,'')) LIKE ${i})`,
    );
  }
  return { where: where.length ? `WHERE ${where.join(" AND ")}` : "", params };
}

export async function listProducts(db: Db, q: ListQuery, opts: { admin?: boolean; status?: string; ctx?: Ctx } = {}) {
  const ctx = opts.ctx ?? (await context(db, q));
  const { where, params } = buildWhere(ctx, q, opts);
  let w = where;
  if (opts.status) w = `${w ? `${w} AND` : "WHERE"} p.status = $${params.push(opts.status)}`;
  // Le tri par prix ne doit rien révéler des prix masqués : ils passent toujours en dernier
  const sortPrice = opts.admin ? EFFECTIVE : PUBLIC_PRICE;
  const order =
    q.sort === "price_asc"
      ? `${sortPrice} ASC NULLS LAST, p.id DESC`
      : q.sort === "price_desc"
        ? `${sortPrice} DESC NULLS LAST, p.id DESC`
        : q.sort === "relevance"
          ? `p.featured DESC, (p.status = 'available') DESC, p.created_at DESC`
          : `(p.status = 'available') DESC, p.created_at DESC, p.id DESC`;
  params.push(q.per_page, (q.page - 1) * q.per_page);
  const { rows } = await db.query(
    `SELECT p.*, c.path AS category_path, c.name AS category_name, count(*) OVER() AS total_count
     ${FROM} ${w} ORDER BY ${order} LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );
  const total = rows[0] ? Number(rows[0].total_count) : 0;
  return {
    items: rows.map((r) => presentProduct(r, q.lang as Lang, { admin: opts.admin })),
    total,
    page: q.page,
    per_page: q.per_page,
    pages: Math.max(1, Math.ceil(total / q.per_page)),
  };
}

const ALPHA = ["XXXS", "XXS", "XS", "S", "M", "L", "XL", "XXL", "2XL", "XXXL", "3XL", "4XL", "5XL"];

/** Regroupe les tailles : lettres (XS…), chiffres (38, W32/L32, pointures), âges (6 ans), puis le reste. */
export function sizeRank(v: string): [group: "alpha" | "numeric" | "age" | "other", rank: number] {
  const i = ALPHA.indexOf(v.toUpperCase());
  if (i >= 0) return ["alpha", i];
  if (/^\d+\s*(ans?|mois|m)$/i.test(v)) return ["age", parseInt(v, 10) * (/an/i.test(v) ? 12 : 1)];
  const n = /^W?(\d+(?:[.,]\d+)?)/i.exec(v);
  if (n) return ["numeric", parseFloat(n[1].replace(",", "."))];
  return ["other", 0];
}
const GROUP_ORDER = ["alpha", "numeric", "age", "other"];

/** Valeurs disponibles pour chaque filtre, compte tenu des autres filtres : jamais de valeur à zéro résultat. */
async function facets(db: Db, ctx: Ctx, q: ListQuery) {
  const { tx } = ctx;
  const scope = q.category ? tx.find(q.category) : undefined;
  const allowed = new Set<string>((scope && tx.filtersOf(scope)) ?? FILTER_KEYS);
  const root = scope && tx.trail(scope)[0];
  // Dans un rayon, les sous-catégories se choisissent par leur page ; ailleurs, le rayon devient un filtre
  if (root && (tx.departments().includes(root) || root.rule.promo)) allowed.delete("category");

  const run = async (key: string, select: string, join = "") => {
    if (!allowed.has(key)) return [];
    const { where, params } = buildWhere(ctx, q, { skip: key });
    const { rows } = await db.query(`SELECT ${select}, count(DISTINCT p.id)::int AS count ${FROM} ${join} ${where} GROUP BY 1 ORDER BY 1`, params);
    return rows.filter((r) => r.value != null && r.value !== "").map((r) => ({ value: String(r.value), count: r.count as number }));
  };

  const category = async () => {
    if (!allowed.has("category")) return [];
    const deps = tx.departments();
    const { where, params } = buildWhere(ctx, q, { skip: "category" });
    if (!deps.length) return [];
    const cols = deps.map((d) => `count(*) FILTER (WHERE ${categorySql(tx, d, (v) => `$${params.push(v)}`)})::int AS c${d.id}`);
    const { rows } = await db.query(`SELECT ${cols.join(", ")} ${FROM} ${where}`, params);
    return deps.map((d) => ({ value: d.path, label: tr(d.name, q.lang), count: rows[0][`c${d.id}`] as number })).filter((d) => d.count > 0);
  };
  const availability = async () => {
    if (!allowed.has("availability")) return [];
    const { where, params } = buildWhere(ctx, q, { skip: "availability" });
    const keys = Object.keys(AVAILABILITY);
    const { rows } = await db.query(`SELECT ${keys.map((k) => `count(*) FILTER (WHERE ${AVAILABILITY[k]})::int AS ${k}`).join(", ")} ${FROM} ${where}`, params);
    return keys.map((k) => ({ value: k, count: rows[0][k] as number })).filter((f) => f.count > 0);
  };
  const price = async () => {
    if (!allowed.has("price")) return { min: null, max: null };
    const { where, params } = buildWhere(ctx, q, { skip: "price" });
    const { rows } = await db.query(`SELECT min(${PUBLIC_PRICE})::float AS min, max(${PUBLIC_PRICE})::float AS max ${FROM} ${where}`, params);
    return rows[0] as { min: number | null; max: number | null };
  };

  const [cats, season, gender, condition, grade, size, brand, color, sale_unit, origin, avail, range, attrs, cols] = await Promise.all([
    category(),
    run("season", "co.slug AS value", `JOIN product_collections pl ON pl.product_id = p.id JOIN collections co ON co.id = pl.collection_id AND co.active AND co.kind = 'season'`),
    run("gender", "p.gender AS value"),
    run("condition", "p.condition AS value"),
    run("grade", "p.grade AS value"),
    run("size", "unnest(p.sizes) AS value"),
    run("brand", "p.brand AS value"),
    run("color", "unnest(p.colors) AS value"),
    run("sale_unit", "p.sale_unit AS value"),
    run("origin", "p.origin AS value"),
    availability(),
    price(),
    db.query(`SELECT value, name, hex, position FROM attributes WHERE type = 'color'`),
    db.query(`SELECT slug, name, position FROM collections WHERE kind = 'season'`),
  ]);
  const colors = new Map(attrs.rows.map((a) => [a.value, a]));
  const seasons = new Map(cols.rows.map((c) => [c.slug, c]));
  const by = <T,>(f: (x: T) => number) => (a: T, b: T) => f(a) - f(b);
  const order = (list: string[]) => by((x: { value: string }) => list.indexOf(x.value) + (list.includes(x.value) ? 0 : 99));
  return {
    filters: FILTER_KEYS.filter((k) => allowed.has(k)),
    category: cats,
    season: season.map((s) => ({ ...s, label: tr(seasons.get(s.value)?.name, q.lang) || s.value })).sort(by((s) => seasons.get(s.value)?.position ?? 0)),
    gender: gender.sort(order(["homme", "femme", "garcon", "fille", "enfant", "unisexe"])),
    condition,
    grade: grade.sort(order(["excellent", "tres_bon", "bon"])),
    size: size
      .map((s) => ({ ...s, group: sizeRank(s.value)[0] }))
      .sort((a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group) || sizeRank(a.value)[1] - sizeRank(b.value)[1] || a.value.localeCompare(b.value)),
    brand,
    color: color
      .map((c) => ({ ...c, label: tr(colors.get(c.value)?.name, q.lang) || c.value, hex: colors.get(c.value)?.hex || "" }))
      .sort(by((c) => colors.get(c.value)?.position ?? 999)),
    sale_unit: sale_unit.sort(order(["piece", "kg", "lot"])),
    origin,
    availability: avail,
    price: range,
  };
}

const langOf = (v: unknown): Lang => ((LANGS as readonly string[]).includes(String(v)) ? (v as Lang) : "fr");
const hrefOf = (c: Category) => c.link || `/${c.path}`;

export function catalogRouter(db: Db) {
  const r = Router();

  r.get("/products", async (req, res) => {
    await releaseExpired(db);
    const q = parse(listQuery, req.query);
    const ctx = await context(db, q);
    const [list, f] = await Promise.all([listProducts(db, q, { ctx }), req.query.facets === "0" ? null : facets(db, ctx, q)]);
    res.json({ ...list, facets: f });
  });

  r.get("/products/:slug", async (req, res) => {
    const lang = langOf(req.query.lang);
    const { rows } = await db.query(
      `SELECT p.*, c.path AS category_path, c.name AS category_name FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE (p.slug = $1 OR p.sku = $1) AND p.status NOT IN ('archived','draft')`,
      [req.params.slug],
    );
    if (!rows[0]) throw notFound("Produit");
    const product = presentProduct(rows[0], lang);
    const [tx, variants, cats, cols, colors] = await Promise.all([
      loadTaxonomy(db),
      db.query(`SELECT id, size, color, model, quantity::float AS quantity FROM product_variants WHERE product_id = $1 ORDER BY position, id`, [product.id]),
      db.query(`SELECT category_id FROM product_categories WHERE product_id = $1`, [product.id]),
      db.query(`SELECT c.* FROM collections c JOIN product_collections pc ON pc.collection_id = c.id WHERE pc.product_id = $1 AND c.active ORDER BY c.position`, [product.id]),
      db.query(`SELECT value, name, hex FROM attributes WHERE type = 'color' AND value = ANY($1::text[])`, [product.colors]),
    ]);
    const main = product.category_id != null ? tx.byId.get(product.category_id) : undefined;
    const others = cats.rows.map((x) => tx.byId.get(x.category_id)).filter((x): x is Category => !!x && x.id !== product.category_id && tx.isVisible(x));
    const similar = await listProducts(
      db,
      parse(listQuery, {
        lang,
        channel: product.channels.includes("retail") ? "retail" : product.channels[0],
        // Sans catégorie visible : autres produits du même univers
        ...(main && tx.isVisible(main) ? { category: main.path } : { universe: product.universe }),
        exclude: product.id,
        per_page: 4,
        sort: "relevance",
      }),
    );
    res.json({
      product: {
        ...product,
        variants: variants.rows,
        color_labels: Object.fromEntries(colors.rows.map((c) => [c.value, { label: tr(c.name, lang) || c.value, hex: c.hex }])),
        trail: main && tx.isVisible(main) ? tx.trail(main).map((c) => ({ name: tr(c.name, lang), href: hrefOf(c) })) : [],
        categories: others.map((c) => ({ name: tx.trail(c).map((x) => tr(x.name, lang)).join(" › "), href: hrefOf(c) })),
        collections: cols.rows.map((c) => presentCollection(c, lang)),
      },
      similar: similar.items,
    });
  });

  /** Menu principal : catégories visibles, dans l'ordre choisi par l'administrateur. */
  r.get("/menu", async (req, res) => {
    const lang = langOf(req.query.lang);
    const [tx, collections] = await Promise.all([loadTaxonomy(db), listCollections(db, lang)]);
    const departments = new Set(tx.departments());
    const node = (c: Category): Row => ({
      id: c.id,
      label: tr(c.name, lang) || c.slug,
      href: hrefOf(c),
      image: c.image,
      universe: c.rule.universe ?? "luxbal",
      /** Rayon classique (Homme, Chaussures…) par opposition à une rubrique calculée (Promotions…). */
      department: departments.has(c),
      children: tx.children(c.id).filter((k) => k.active && k.in_menu).map(node),
    });
    res.json({
      items: tx.children(null).filter((c) => c.active && c.in_menu).map(node),
      collections: collections.filter((c) => c.in_menu).map((c) => ({ slug: c.slug, label: c.name, href: `/collections/${c.slug}`, featured: c.featured })),
    });
  });

  /** Une adresse du site → catégorie, redirection permanente, ou 404. */
  r.get("/resolve", async (req, res) => {
    const lang = langOf(req.query.lang);
    const path = String(req.query.path ?? "").replace(/^\/+|\/+$/g, "");
    const tx = await loadTaxonomy(db);
    const c = tx.byPath.get(path);
    if (!c) {
      const to = tx.redirectOf(path);
      const target = to ? tx.byPath.get(to) : undefined;
      if (target && tx.isVisible(target)) return void res.json({ type: "redirect", to: hrefOf(target) });
      if (to?.startsWith("collections/")) return void res.json({ type: "redirect", to: `/${to}` });
      throw notFound("Page");
    }
    if (!tx.isVisible(c)) throw notFound("Page");
    if (c.link) return void res.json({ type: "redirect", to: c.link });
    const counts = await categoryCounts(db, tx);
    res.json({
      type: "category",
      category: {
        id: c.id,
        path: c.path,
        name: tr(c.name, lang),
        description: tr(c.description, lang),
        seo_title: c.seo?.[lang]?.title || "",
        seo_description: c.seo?.[lang]?.description || "",
        image: c.image,
        wholesale: tx.channelOf(c) === "wholesale",
        product_count: counts.get(c.id) ?? 0,
        trail: tx.trail(c).map((x) => ({ name: tr(x.name, lang), href: hrefOf(x) })),
        children: tx
          .children(c.id)
          .filter((k) => k.active)
          .map((k) => ({ name: tr(k.name, lang), href: hrefOf(k), product_count: counts.get(k.id) ?? 0, link: !!k.link })),
      },
    });
  });

  r.get("/categories", async (req, res) => {
    const lang = langOf(req.query.lang);
    const tx = await loadTaxonomy(db);
    const counts = await categoryCounts(db, tx);
    const universe = req.query.universe ? String(req.query.universe) : null;
    res.json(
      tx
        .all()
        .filter((c) => tx.isVisible(c) && c.in_menu && (!universe || c.universe === universe))
        .map((c) => ({
          id: c.id,
          slug: c.path,
          path: c.path,
          href: hrefOf(c),
          parent_id: c.parent_id,
          universe: c.universe,
          position: c.position,
          image: c.image,
          label: tr(c.name, lang) || c.slug,
          product_count: counts.get(c.id) ?? 0,
        })),
    );
  });

  r.get("/collections", async (req, res) => {
    res.json(await listCollections(db, langOf(req.query.lang)));
  });
  r.get("/collections/:slug", async (req, res) => {
    const found = (await listCollections(db, langOf(req.query.lang))).find((c) => c.slug === req.params.slug);
    if (!found) throw notFound("Collection");
    res.json(found);
  });

  /** Compteur de consultations anonyme (statistiques de l'administration). */
  r.post("/views", async (req, res) => {
    const b = parse(z.object({ kind: z.enum(["product", "category", "collection"]), ref: z.string().trim().min(1).max(200) }), req.body);
    // Uniquement des pages existantes : pas de remplissage de la table par des valeurs arbitraires
    const sql = {
      product: `SELECT 1 FROM products WHERE slug = $1 AND status NOT IN ('archived','draft')`,
      category: `SELECT 1 FROM categories WHERE path = $1`,
      collection: `SELECT 1 FROM collections WHERE slug = $1`,
    }[b.kind];
    const known = await db.query(sql, [b.ref]);
    if (known.rows[0])
      await db.query(`INSERT INTO view_stats (kind, ref, n) VALUES ($1,$2,1) ON CONFLICT (day, kind, ref) DO UPDATE SET n = view_stats.n + 1`, [b.kind, b.ref]);
    res.status(204).end();
  });

  return r;
}
