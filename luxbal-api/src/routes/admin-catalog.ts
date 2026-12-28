import { Router } from "express";
import { z } from "zod";
import type { Db, Queryable, Row } from "../db/index.ts";
import { requireRole } from "../lib/auth.ts";
import { HttpError, notFound, parse, parsePartial } from "../lib/http.ts";
import { LANGS, slugify } from "../lib/util.ts";
import { presentProduct, syncVariants } from "../services/catalog.ts";
import { isFeatured } from "../services/collections.ts";
import { addRedirect, categoryCounts, checkPlacement, FILTER_KEYS, loadTaxonomy, refreshPaths, tr } from "../services/taxonomy.ts";
import { SALE_UNITS } from "../services/units.ts";
import { listProducts, listQuery } from "./catalog.ts";

const i18nText = (shape: Record<string, z.ZodTypeAny>) => z.object(Object.fromEntries(LANGS.map((l) => [l, z.object(shape).partial().optional()])));
const label3 = (max: number) => z.object(Object.fromEntries(LANGS.map((l) => [l, z.string().trim().max(max).optional()])) as Record<string, z.ZodOptional<z.ZodString>>);
const seoSchema = i18nText({ title: z.string().max(70), description: z.string().max(160) });
const slugField = (max = 80) => z.string().trim().min(2).max(120).transform((s) => slugify(s).slice(0, max)).refine((s) => s.length >= 2, "adresse invalide");
const GENDERS = ["homme", "femme", "garcon", "fille", "enfant", "unisexe"] as const;
const idOf = (v: unknown) => Number(v) || 0;

// ---------------------------------------------------------------- Produits

const productSchema = z.object({
  sku: z.string().trim().min(2).max(40),
  slug: z.string().trim().max(120).optional(),
  universe: z.enum(["luxbal", "ofeir"]).default("luxbal"),
  category_id: z.number().int().nullable().default(null),
  gender: z.enum(GENDERS).default("unisexe"),
  condition: z.enum(["new", "used"]).default("used"),
  grade: z.enum(["excellent", "tres_bon", "bon"]).nullable().default(null),
  brand: z.string().trim().max(80).default(""),
  /** Ancien champ à une seule couleur, toujours accepté ; `colors` fait foi. */
  color: z.string().trim().max(40).default(""),
  colors: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  sizes: z.array(z.string().trim().max(20)).max(40).default([]),
  composition: z.string().max(300).default(""),
  defects: z.string().max(1000).default(""),
  origin: z.string().trim().regex(/^([A-Za-z]{2})?$/).transform((s) => s.toUpperCase()).default(""),
  sale_unit: z.enum(SALE_UNITS).default("piece"),
  channels: z.array(z.enum(["retail", "wholesale", "export"])).min(1).default(["retail"]),
  price: z.number().nonnegative(),
  price_mode: z.enum(["public", "pro", "quote"]).default("public"),
  promo_price: z.number().nonnegative().nullable().default(null),
  wholesale_price: z.number().nonnegative().nullable().default(null),
  wholesale_moq: z.number().positive().default(1),
  export_price: z.number().nonnegative().nullable().default(null),
  quantity: z.number().min(0).max(10_000_000).default(1),
  moq: z.number().positive().default(1),
  qty_step: z.number().positive().default(1),
  low_stock: z.number().min(0).default(3),
  unique_piece: z.boolean().default(true),
  weight_kg: z.number().nonnegative().default(0.5),
  lot_kind: z.enum(["category", "mixed"]).nullable().default(null),
  lot_pieces: z.number().int().positive().nullable().default(null),
  lot_composition: label3(1000).default({}),
  status: z.enum(["draft", "available", "reserved", "sold", "archived"]).default("available"),
  featured: z.boolean().default(false),
  images: z.array(z.string().max(500)).max(20).default([]),
  videos: z.array(z.string().trim().url().max(500).refine((u) => u.startsWith("https://"), "adresse https attendue")).max(5).default([]),
  i18n: i18nText({ name: z.string().max(160), description: z.string().max(5000) }),
  seo: seoSchema.default({}),
  tajer_id: z.string().max(80).nullable().default(null),
  // Liens : une seule fiche, plusieurs rayons et collections
  category_ids: z.array(z.number().int()).max(40).default([]),
  collection_ids: z.array(z.number().int()).max(40).default([]),
  variants: z
    .array(
      z.object({
        id: z.number().int().positive().optional(),
        size: z.string().trim().max(20).default(""),
        color: z.string().trim().max(40).default(""),
        model: z.string().trim().max(60).default(""),
        sku: z.string().trim().max(40).default(""),
        quantity: z.number().min(0).default(0),
      }),
    )
    .max(200)
    .default([]),
});
type ProductInput = Partial<z.infer<typeof productSchema>>;

const JSON_COLS = new Set(["i18n", "seo", "lot_composition"]);

/** Cohérence unité / quantité / prix de la fiche complète (valeurs enregistrées + modifications). */
function normalize(p: Row, variants: number): Row {
  const fix: Row = {};
  const whole = (n: unknown) => Number.isInteger(Number(n));
  if (p.sale_unit !== "kg") {
    for (const [k, name] of [["quantity", "Le stock"], ["moq", "La commande minimale"], ["qty_step", "Le pas de commande"], ["wholesale_moq", "La quantité professionnelle"]])
      if (!whole(p[k])) throw new HttpError(400, `${name} doit être un nombre entier pour une vente ${p.sale_unit === "lot" ? "par lot" : "à la pièce"}`);
  }
  if (p.sale_unit !== "piece" || variants > 0 || Number(p.quantity) > 1) fix.unique_piece = false;
  if (p.sale_unit === "lot") fix.lot_kind = p.lot_kind ?? "category";
  else Object.assign(fix, { lot_kind: null, lot_pieces: null });
  if (p.sale_unit === "kg") fix.weight_kg = 1;
  if (p.price_mode !== "quote" && !(Number(p.price) > 0)) throw new HttpError(400, "Indiquez un prix, ou choisissez « sur devis »");
  if (p.price_mode === "public") {
    for (const [k, name] of [["wholesale_price", "professionnel"], ["export_price", "export"]])
      if (p[k] != null && Number(p[k]) > Number(p.price)) throw new HttpError(400, `Le prix ${name} dépasse le prix public`);
  }
  return fix;
}

async function saveProduct(db: Db, b: ProductInput, id?: number): Promise<number> {
  const { category_ids, collection_ids, variants, ...fields } = b;
  return db.tx(async (tx) => {
    let current: Row = {};
    if (id) {
      const { rows } = await tx.query(`SELECT * FROM products WHERE id = $1 FOR UPDATE`, [id]);
      if (!rows[0]) throw notFound("Produit");
      current = rows[0];
    }
    const data: Row = { ...fields };
    if (data.colors) data.color = data.colors[0] ?? "";
    else if (data.color !== undefined) data.colors = data.color ? [data.color] : [];
    if (!id || data.slug !== undefined) {
      const base = data.slug || data.i18n?.fr?.name || data.sku;
      if (base) data.slug = slugify(`${base}${data.slug ? "" : `-${data.sku ?? current.sku ?? ""}`}`) || undefined;
    }
    const count = variants?.length ?? (id ? (await tx.query(`SELECT count(*)::int AS n FROM product_variants WHERE product_id = $1`, [id])).rows[0].n : 0);
    Object.assign(data, normalize({ ...current, ...data }, count));

    const keys = Object.keys(data).filter((k) => data[k] !== undefined);
    const vals = keys.map((k) => (JSON_COLS.has(k) ? JSON.stringify(data[k]) : data[k]));
    let pid = id;
    if (pid) {
      await tx.query(`UPDATE products SET ${[...keys.map((k, i) => `${k} = $${i + 2}`), "updated_at = now()"].join(", ")} WHERE id = $1`, [pid, ...vals]);
    } else {
      const { rows } = await tx.query(`INSERT INTO products (${keys.join(",")}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(",")}) RETURNING id`, vals);
      pid = rows[0].id as number;
    }

    if (category_ids) await setLinks(tx, "category", pid, category_ids);
    if (collection_ids) await setLinks(tx, "collection", pid, collection_ids);
    if (variants) {
      // Les identifiants sont conservés : les commandes en cours y font référence
      const kept = variants.map((v) => v.id).filter((x): x is number => !!x);
      await tx.query(`DELETE FROM product_variants WHERE product_id = $1 AND NOT (id = ANY($2::int[]))`, [pid, kept]);
      for (const [i, v] of variants.entries()) {
        const row = [pid, v.size, v.color, v.model, v.sku, v.quantity, i];
        if (v.id) await tx.query(`UPDATE product_variants SET size=$2, color=$3, model=$4, sku=$5, quantity=$6, position=$7 WHERE product_id = $1 AND id = $8`, [...row, v.id]);
        else await tx.query(`INSERT INTO product_variants (product_id, size, color, model, sku, quantity, position) VALUES ($1,$2,$3,$4,$5,$6,$7)`, row);
      }
    }
    if (count) await syncVariants(tx, pid);
    // Une marque ou une couleur saisie pour la première fois rejoint les listes administrables
    await tx.query(
      `INSERT INTO attributes (type, value, name)
       SELECT 'brand', brand, '{}'::jsonb FROM products WHERE id = $1 AND brand <> ''
       UNION SELECT 'color', c, jsonb_build_object('fr', c) FROM products, unnest(colors) AS c WHERE id = $1
       ON CONFLICT (type, value) DO NOTHING`,
      [pid],
    );
    return pid;
  });
}

async function setLinks(q: Queryable, kind: "category" | "collection", productId: number, ids: number[]) {
  const [table, col, ref] = kind === "category" ? ["product_categories", "category_id", "categories"] : ["product_collections", "collection_id", "collections"];
  await q.query(`DELETE FROM ${table} WHERE product_id = $1`, [productId]);
  await q.query(`INSERT INTO ${table} (product_id, ${col}) SELECT $1, id FROM ${ref} WHERE id = ANY($2::int[]) ON CONFLICT DO NOTHING`, [productId, ids]);
}

/** Fiche complète pour l'administration : tarifs internes, liens et variantes compris. */
async function fullProduct(db: Db, id: number) {
  const { rows } = await db.query(
    `SELECT p.*, ARRAY(SELECT category_id FROM product_categories WHERE product_id = p.id) AS category_ids,
       ARRAY(SELECT collection_id FROM product_collections WHERE product_id = p.id) AS collection_ids,
       COALESCE((SELECT jsonb_agg(jsonb_build_object('id', v.id, 'size', v.size, 'color', v.color, 'model', v.model, 'sku', v.sku, 'quantity', v.quantity) ORDER BY v.position, v.id)
                 FROM product_variants v WHERE v.product_id = p.id), '[]') AS variants
     FROM products p WHERE p.id = $1`,
    [id],
  );
  if (!rows[0]) throw notFound("Produit");
  return presentProduct(rows[0], "fr", { admin: true });
}

// ---------------------------------------------------------------- Catégories

const list = <T extends z.ZodTypeAny>(s: T) => z.array(s).max(20).optional();
const ruleSchema = z.strictObject({
  gender: list(z.enum(GENDERS)),
  condition: list(z.enum(["new", "used"])),
  sale_unit: list(z.enum(SALE_UNITS)),
  lot_kind: z.enum(["category", "mixed"]).optional(),
  channel: z.enum(["retail", "wholesale", "export"]).optional(),
  universe: z.enum(["luxbal", "ofeir"]).optional(),
  promo: z.boolean().optional(),
  new_days: z.number().int().min(1).max(730).optional(),
  latest: z.number().int().min(1).max(500).optional(),
  categories: list(z.string().max(200)),
  in_collection: z.boolean().optional(),
});

const categorySchema = z.object({
  slug: slugField().optional(),
  parent_id: z.number().int().nullable().default(null),
  universe: z.enum(["luxbal", "ofeir"]).default("luxbal"),
  name: label3(80),
  description: label3(600).default({}),
  seo: seoSchema.default({}),
  image: z.string().max(500).default(""),
  /** null : filtres hérités de la catégorie parente, ou tous. */
  filters: z.array(z.enum(FILTER_KEYS)).nullable().default(null),
  rule: ruleSchema.default({}),
  link: z.string().trim().max(200).regex(/^(\/[^\s/][^\s]*)?$/, "adresse interne attendue, ex. /vente-en-gros").default(""),
  active: z.boolean().default(true),
  in_menu: z.boolean().default(true),
  position: z.number().int().default(0),
});

// ---------------------------------------------------------------- Collections

const day = z.string().regex(/^((0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01]))?$/, "format MM-JJ attendu");
const collectionSchema = z.object({
  slug: slugField().optional(),
  kind: z.enum(["season", "custom"]).default("season"),
  name: label3(80),
  description: label3(600).default({}),
  seo: seoSchema.default({}),
  image: z.string().max(500).default(""),
  active: z.boolean().default(true),
  in_menu: z.boolean().default(true),
  featured: z.boolean().default(false),
  auto_feature: z.boolean().default(false),
  period_start: day.default(""),
  period_end: day.default(""),
  position: z.number().int().default(0),
});

const attributeSchema = z.object({
  type: z.enum(["brand", "color"]),
  value: z.string().trim().min(1).max(80),
  name: label3(80).default({}),
  hex: z.string().regex(/^(#[0-9a-fA-F]{6})?$/).default(""),
  position: z.number().int().default(0),
});

const requireFrench = (name: Row | undefined) => {
  if (!name?.fr) throw new HttpError(400, "Le nom en français est obligatoire");
};

async function insert(q: Queryable, table: string, data: Row, json: string[]): Promise<Row> {
  const keys = Object.keys(data).filter((k) => data[k] !== undefined);
  const { rows } = await q.query(
    `INSERT INTO ${table} (${keys.join(",")}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(",")}) RETURNING *`,
    keys.map((k) => (json.includes(k) ? JSON.stringify(data[k]) : data[k])),
  );
  return rows[0];
}
async function update(q: Queryable, table: string, id: number, data: Row, json: string[], touch = false): Promise<Row> {
  const keys = Object.keys(data).filter((k) => data[k] !== undefined);
  const sets = [...keys.map((k, i) => `${k} = $${i + 2}`), ...(touch ? ["updated_at = now()"] : [])];
  if (!sets.length) sets.push("id = id");
  const { rows } = await q.query(`UPDATE ${table} SET ${sets.join(", ")} WHERE id = $1 RETURNING *`, [
    id, ...keys.map((k) => (json.includes(k) ? JSON.stringify(data[k]) : data[k])),
  ]);
  if (!rows[0]) throw notFound();
  return rows[0];
}
async function reorder(db: Db, table: "categories" | "collections" | "attributes", body: unknown) {
  const { ids } = parse(z.object({ ids: z.array(z.number().int()).min(1).max(500) }), body);
  await db.query(`UPDATE ${table} t SET position = o.n - 1 FROM unnest($1::int[]) WITH ORDINALITY AS o(id, n) WHERE t.id = o.id`, [ids]);
}

const CAT_JSON = ["name", "description", "seo", "rule"];
const COL_JSON = ["name", "description", "seo"];

export function adminCatalogRouter(db: Db) {
  const r = Router();
  const guard = requireRole("catalog");

  // ---------- Produits ----------
  r.get("/products", guard, async (req, res) => {
    const q = parse(listQuery, { per_page: 50, ...req.query });
    res.json(await listProducts(db, q, { admin: true, status: req.query.status ? String(req.query.status) : undefined }));
  });
  r.get("/products/:id", guard, async (req, res) => void res.json(await fullProduct(db, idOf(req.params.id))));
  r.post("/products", guard, async (req, res) => {
    const id = await saveProduct(db, parse(productSchema, req.body));
    res.status(201).json(await fullProduct(db, id));
  });

  /** Actions groupées : changer de saison, de rayon ou de statut sans ouvrir chaque fiche. */
  r.post("/products/bulk", guard, async (req, res) => {
    const b = parse(
      z.object({
        ids: z.array(z.number().int()).min(1).max(500),
        status: z.enum(["draft", "available", "archived"]).optional(),
        add_collection: z.number().int().optional(),
        remove_collection: z.number().int().optional(),
        add_category: z.number().int().optional(),
        remove_category: z.number().int().optional(),
      }),
      req.body,
    );
    await db.tx(async (tx) => {
      if (b.status) await tx.query(`UPDATE products SET status = $2, updated_at = now() WHERE id = ANY($1::int[]) AND status <> 'reserved'`, [b.ids, b.status]);
      const link = (table: string, col: string, ref: string, id: number) =>
        tx.query(`INSERT INTO ${table} (product_id, ${col}) SELECT p.id, x.id FROM products p, ${ref} x WHERE p.id = ANY($1::int[]) AND x.id = $2 ON CONFLICT DO NOTHING`, [b.ids, id]);
      const unlink = (table: string, col: string, id: number) => tx.query(`DELETE FROM ${table} WHERE product_id = ANY($1::int[]) AND ${col} = $2`, [b.ids, id]);
      if (b.add_collection) await link("product_collections", "collection_id", "collections", b.add_collection);
      if (b.remove_collection) await unlink("product_collections", "collection_id", b.remove_collection);
      if (b.add_category) await link("product_categories", "category_id", "categories", b.add_category);
      if (b.remove_category) await unlink("product_categories", "category_id", b.remove_category);
    });
    res.json({ updated: b.ids.length });
  });

  r.patch("/products/:id", guard, async (req, res) => {
    const id = idOf(req.params.id);
    await saveProduct(db, parsePartial(productSchema, req.body) as ProductInput, id);
    res.json(await fullProduct(db, id));
  });
  r.delete("/products/:id", guard, async (req, res) => {
    // Archivage plutôt que suppression : l'historique des commandes reste cohérent
    const { rows } = await db.query(`UPDATE products SET status = 'archived', updated_at = now() WHERE id = $1 RETURNING id`, [idOf(req.params.id)]);
    if (!rows[0]) throw notFound("Produit");
    res.status(204).end();
  });

  // ---------- Catégories ----------
  /** Produits rattachés directement (tous statuts sauf archivés), pour le contrôle avant suppression. */
  const linkedCount = async (q: Queryable, id: number) =>
    (
      await q.query(
        `SELECT count(*)::int AS n FROM products p WHERE p.status <> 'archived'
           AND (p.category_id = $1 OR EXISTS (SELECT 1 FROM product_categories pc WHERE pc.product_id = p.id AND pc.category_id = $1))`,
        [id],
      )
    ).rows[0].n as number;

  r.get("/categories", guard, async (_req, res) => {
    const tx = await loadTaxonomy(db);
    const [counts, linked] = await Promise.all([
      categoryCounts(db, tx),
      db.query(
        `SELECT cid, count(DISTINCT pid)::int AS n FROM (
           SELECT category_id AS cid, id AS pid FROM products WHERE status <> 'archived' AND category_id IS NOT NULL
           UNION SELECT pc.category_id, pc.product_id FROM product_categories pc JOIN products p ON p.id = pc.product_id AND p.status <> 'archived'
         ) x GROUP BY cid`,
      ),
    ]);
    const direct = new Map(linked.rows.map((x) => [x.cid, x.n]));
    // Ordre d'affichage : chaque parent suivi de ses sous-catégories
    const flat: Row[] = [];
    const walk = (parent: number | null, depth: number) => {
      for (const c of tx.children(parent)) {
        flat.push({ ...c, depth, visible: tx.isVisible(c), product_count: counts.get(c.id) ?? 0, linked_count: direct.get(c.id) ?? 0, children_count: tx.children(c.id).length });
        walk(c.id, depth + 1);
      }
    };
    walk(null, 0);
    res.json(flat);
  });
  r.post("/categories", guard, async (req, res) => {
    const b = parse(categorySchema, req.body);
    requireFrench(b.name);
    const slug = b.slug || slugify(b.name.fr!);
    const row = await db.tx(async (q) => {
      const tx = await loadTaxonomy(q);
      checkPlacement(tx, { slug, parent_id: b.parent_id });
      const position = "position" in (req.body ?? {}) ? b.position : tx.children(b.parent_id).length;
      const c = await insert(q, "categories", { ...b, slug, position }, CAT_JSON);
      await refreshPaths(q);
      return (await q.query(`SELECT * FROM categories WHERE id = $1`, [c.id])).rows[0];
    });
    res.status(201).json(row);
  });
  r.post("/categories/reorder", guard, async (req, res) => {
    await reorder(db, "categories", req.body);
    res.json({ ok: true });
  });
  r.patch("/categories/:id", guard, async (req, res) => {
    const id = idOf(req.params.id);
    const b = parsePartial(categorySchema, req.body);
    if (b.name) requireFrench(b.name);
    const row = await db.tx(async (q) => {
      const tx = await loadTaxonomy(q);
      const cur = tx.byId.get(id);
      if (!cur) throw notFound("Catégorie");
      checkPlacement(tx, { id, slug: b.slug ?? cur.slug, parent_id: b.parent_id === undefined ? cur.parent_id : (b.parent_id as number | null) });
      await update(q, "categories", id, b, CAT_JSON, true);
      await refreshPaths(q); // redirige automatiquement les anciennes adresses
      return (await q.query(`SELECT * FROM categories WHERE id = $1`, [id])).rows[0];
    });
    res.json(row);
  });
  r.delete("/categories/:id", guard, async (req, res) => {
    const id = idOf(req.params.id);
    const moveTo = req.query.move_to ? idOf(req.query.move_to) : null;
    await db.tx(async (q) => {
      const tx = await loadTaxonomy(q);
      const cur = tx.byId.get(id);
      if (!cur) throw notFound("Catégorie");
      const children = tx.children(id).length;
      if (children) throw new HttpError(409, `Cette catégorie contient ${children} sous-catégorie(s) : déplacez-les ou supprimez-les d'abord`, { children });
      const products = await linkedCount(q, id);
      const target = moveTo != null ? tx.byId.get(moveTo) : undefined;
      if (moveTo != null && (!target || target.id === id)) throw new HttpError(400, "Catégorie de destination introuvable");
      if (products && !target) throw new HttpError(409, `${products} produit(s) sont rattachés à cette catégorie : choisissez où les déplacer`, { products });
      if (target) {
        await q.query(`UPDATE products SET category_id = $2 WHERE category_id = $1`, [id, target.id]);
        await q.query(`INSERT INTO product_categories (product_id, category_id) SELECT product_id, $2 FROM product_categories WHERE category_id = $1 ON CONFLICT DO NOTHING`, [id, target.id]);
      }
      await q.query(`DELETE FROM categories WHERE id = $1`, [id]);
      // L'ancienne adresse mène vers la destination, à défaut vers la catégorie parente
      const to = target ?? (cur.parent_id != null ? tx.byId.get(cur.parent_id) : undefined);
      if (to) await addRedirect(q, cur.path, to.path);
    });
    res.status(204).end();
  });

  // ---------- Collections saisonnières ----------
  const presentAdmin = (c: Row) => ({ ...c, featured_now: isFeatured(c) });
  r.get("/collections", guard, async (_req, res) => {
    const { rows } = await db.query(
      `SELECT c.*, (SELECT count(*)::int FROM product_collections pc JOIN products p ON p.id = pc.product_id AND p.status <> 'archived' WHERE pc.collection_id = c.id) AS linked_count
       FROM collections c ORDER BY position, id`,
    );
    res.json(rows.map(presentAdmin));
  });
  r.post("/collections", guard, async (req, res) => {
    const b = parse(collectionSchema, req.body);
    requireFrench(b.name);
    const { rows } = await db.query(`SELECT count(*)::int AS n FROM collections`);
    const position = "position" in (req.body ?? {}) ? b.position : rows[0].n;
    res.status(201).json(presentAdmin(await insert(db, "collections", { ...b, slug: b.slug || slugify(b.name.fr!), position }, COL_JSON)));
  });
  r.post("/collections/reorder", guard, async (req, res) => {
    await reorder(db, "collections", req.body);
    res.json({ ok: true });
  });
  r.patch("/collections/:id", guard, async (req, res) => {
    const id = idOf(req.params.id);
    const b = parsePartial(collectionSchema, req.body);
    if (b.name) requireFrench(b.name);
    const row = await db.tx(async (q) => {
      const { rows } = await q.query(`SELECT slug FROM collections WHERE id = $1 FOR UPDATE`, [id]);
      if (!rows[0]) throw notFound("Collection");
      const next = await update(q, "collections", id, b, COL_JSON, true);
      if (next.slug !== rows[0].slug) {
        await addRedirect(q, `collections/${rows[0].slug}`, `collections/${next.slug}`);
        await q.query(`DELETE FROM redirects WHERE from_path = $1`, [`collections/${next.slug}`]);
      }
      return next;
    });
    res.json(presentAdmin(row));
  });
  r.delete("/collections/:id", guard, async (req, res) => {
    // Seule l'association disparaît : les fiches produits et leurs catégories ne changent pas
    const { rows } = await db.query(`DELETE FROM collections WHERE id = $1 RETURNING id`, [idOf(req.params.id)]);
    if (!rows[0]) throw notFound("Collection");
    res.status(204).end();
  });

  // ---------- Marques et couleurs ----------
  const usage = `(SELECT count(*)::int FROM products p WHERE p.status <> 'archived' AND CASE WHEN a.type = 'brand' THEN p.brand = a.value ELSE a.value = ANY(p.colors) END)`;
  r.get("/attributes", guard, async (req, res) => {
    const { rows } = await db.query(`SELECT a.*, ${usage} AS linked_count FROM attributes a WHERE $1::text IS NULL OR a.type = $1 ORDER BY a.type, a.position, a.value`, [
      req.query.type ? String(req.query.type) : null,
    ]);
    res.json(rows);
  });
  r.post("/attributes", guard, async (req, res) => {
    const b = parse(attributeSchema, req.body);
    res.status(201).json(await insert(db, "attributes", b, ["name"]));
  });
  r.patch("/attributes/:id", guard, async (req, res) => {
    const id = idOf(req.params.id);
    const { type: _t, ...b } = parsePartial(attributeSchema, req.body);
    const row = await db.tx(async (q) => {
      const { rows } = await q.query(`SELECT * FROM attributes WHERE id = $1 FOR UPDATE`, [id]);
      const old = rows[0];
      if (!old) throw notFound("Valeur");
      const next = await update(q, "attributes", id, b, ["name"]);
      if (next.value !== old.value) {
        // Le nouveau nom s'applique à toutes les fiches qui utilisaient l'ancien
        if (old.type === "brand") await q.query(`UPDATE products SET brand = $2 WHERE brand = $1`, [old.value, next.value]);
        else {
          await q.query(`UPDATE products SET colors = array_replace(colors, $1, $2), color = CASE WHEN color = $1 THEN $2 ELSE color END WHERE $1 = ANY(colors) OR color = $1`, [old.value, next.value]);
          await q.query(`UPDATE product_variants SET color = $2 WHERE color = $1`, [old.value, next.value]);
        }
      }
      return next;
    });
    res.json(row);
  });
  r.delete("/attributes/:id", guard, async (req, res) => {
    const { rows } = await db.query(`SELECT a.*, ${usage} AS linked_count FROM attributes a WHERE id = $1`, [idOf(req.params.id)]);
    if (!rows[0]) throw notFound("Valeur");
    if (rows[0].linked_count) throw new HttpError(409, `« ${rows[0].value} » est utilisé par ${rows[0].linked_count} produit(s)`, { products: rows[0].linked_count });
    await db.query(`DELETE FROM attributes WHERE id = $1`, [rows[0].id]);
    res.status(204).end();
  });

  // ---------- Consultations ----------
  r.get("/views", requireRole("catalog", "content"), async (req, res) => {
    const days = Math.min(Math.max(Number(req.query.days) || 30, 1), 365);
    const { rows } = await db.query(
      `SELECT v.kind, v.ref, sum(v.n)::int AS views, max(p.i18n::text) AS pname, max(c.name::text) AS cname, max(co.name::text) AS coname
       FROM view_stats v
       LEFT JOIN products p ON v.kind = 'product' AND p.slug = v.ref
       LEFT JOIN categories c ON v.kind = 'category' AND c.path = v.ref
       LEFT JOIN collections co ON v.kind = 'collection' AND co.slug = v.ref
       WHERE v.day > CURRENT_DATE - $1::int GROUP BY 1,2 ORDER BY 3 DESC LIMIT 300`,
      [days],
    );
    const top = (kind: string) =>
      rows
        .filter((x) => x.kind === kind)
        .slice(0, 10)
        .map((x) => ({
          ref: x.ref,
          views: x.views,
          name: kind === "product" ? (x.pname ? (JSON.parse(x.pname).fr?.name ?? x.ref) : x.ref) : tr(JSON.parse(x.cname ?? x.coname ?? "{}"), "fr") || x.ref,
        }));
    res.json({ days, products: top("product"), categories: top("category"), collections: top("collection") });
  });

  return r;
}
