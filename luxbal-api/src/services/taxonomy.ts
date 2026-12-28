import type { Queryable, Row } from "../db/index.ts";
import { HttpError } from "../lib/http.ts";
import type { Lang } from "../lib/util.ts";

/** Remplissage automatique d'une catégorie : tous les critères indiqués doivent être vrais. */
export interface Rule {
  gender?: string[];
  condition?: string[];
  sale_unit?: string[];
  lot_kind?: string;
  channel?: string;
  universe?: string;
  promo?: boolean;
  /** Produits ajoutés depuis moins de N jours. */
  new_days?: number;
  /** Les N produits les plus récents (jamais vide). */
  latest?: number;
  /** Chemins d'autres catégories. */
  categories?: string[];
  /** Produit rattaché à au moins une collection active. */
  in_collection?: boolean;
}

export const FILTER_KEYS = ["category", "gender", "season", "condition", "grade", "size", "brand", "color", "price", "availability", "sale_unit", "origin"] as const;
export type FilterKey = (typeof FILTER_KEYS)[number];

export interface Category {
  id: number;
  slug: string;
  parent_id: number | null;
  path: string;
  universe: string;
  name: Record<string, string>;
  description: Record<string, string>;
  seo: Record<string, { title?: string; description?: string }>;
  filters: string[] | null;
  rule: Rule;
  link: string;
  image: string;
  active: boolean;
  in_menu: boolean;
  position: number;
}

export const tr = (o: Record<string, string> | null | undefined, lang: Lang) => o?.[lang] || o?.fr || "";

/** Adresses déjà prises par des pages du site : interdites aux catégories de premier niveau. */
const RESERVED = new Set([
  "a-propos", "admin", "api", "boutique", "collections", "commande", "compte", "contact", "devis", "export-distribution", "faq", "infos", "journal",
  "media", "neuf", "panier", "produit", "recherche", "seconde-main", "suivi", "vente-en-gros",
]);

/** Vue en mémoire de l'arborescence (une centaine de lignes) : évite les requêtes récursives. */
export class Taxonomy {
  byId = new Map<number, Category>();
  byPath = new Map<string, Category>();
  private kids = new Map<number | null, Category[]>();

  constructor(rows: Row[], private redirects: Map<string, string> = new Map()) {
    for (const r of rows as Category[]) {
      this.byId.set(r.id, r);
      if (r.path) this.byPath.set(r.path, r);
      const k = r.parent_id != null && rows.some((x) => x.id === r.parent_id) ? r.parent_id : null;
      this.kids.set(k, [...(this.kids.get(k) ?? []), r]);
    }
  }

  all = () => [...this.byId.values()];
  children = (id: number | null) => this.kids.get(id) ?? [];

  /** Retrouve une catégorie par chemin, ancien slug ou ancienne adresse. */
  find(ref: string): Category | undefined {
    const p = ref.replace(/^\/+|\/+$/g, "");
    return this.byPath.get(p) ?? this.byPath.get(this.redirects.get(p) ?? "");
  }
  redirectOf = (path: string) => this.redirects.get(path);

  /** Du premier niveau jusqu'à la catégorie elle-même. */
  trail(c: Category): Category[] {
    const out: Category[] = [];
    let cur: Category | undefined = c;
    while (cur && !out.includes(cur)) {
      out.unshift(cur);
      cur = cur.parent_id != null ? this.byId.get(cur.parent_id) : undefined;
    }
    return out;
  }

  /** Une catégorie n'est visible que si tous ses parents le sont aussi. */
  isVisible = (c: Category) => this.trail(c).every((x) => x.active);

  subtree(id: number): number[] {
    const out = [id];
    for (let i = 0; i < out.length; i++) for (const k of this.children(out[i])) if (!out.includes(k.id)) out.push(k.id);
    return out;
  }

  /** Espace commercial (retail par défaut) hérité du parent le plus proche. */
  channelOf(c: Category): string | undefined {
    return this.trail(c).reverse().find((x) => x.rule?.channel)?.rule.channel;
  }

  filtersOf(c: Category): string[] | null {
    return this.trail(c).reverse().find((x) => x.filters)?.filters ?? null;
  }

  /** Rayons « produits » proposés comme filtre dans les collections, promotions, recherche… */
  departments(): Category[] {
    return this.children(null).filter((c) => c.active && c.in_menu && !c.link && !c.rule.promo && !c.rule.new_days && !c.rule.latest && !c.rule.channel);
  }
}

export async function loadTaxonomy(q: Queryable): Promise<Taxonomy> {
  const [cats, red] = await Promise.all([
    q.query(`SELECT * FROM categories ORDER BY position, id`),
    q.query(`SELECT from_path, to_path FROM redirects`),
  ]);
  return new Taxonomy(cats.rows, new Map(red.rows.map((r) => [r.from_path, r.to_path])));
}

type Push = (v: unknown) => string;

/** `cat_ids` : colonne tableau précalculée ; sinon jointure sur product_categories. */
const memberSql = (ids: string, catIds?: string) =>
  catIds
    ? `${catIds} && ${ids}::int[]`
    : `(p.category_id = ANY(${ids}::int[]) OR EXISTS (SELECT 1 FROM product_categories pc WHERE pc.product_id = p.id AND pc.category_id = ANY(${ids}::int[])))`;

export const ACTIVE_COLLECTION = `EXISTS (SELECT 1 FROM product_collections pl JOIN collections co ON co.id = pl.collection_id WHERE pl.product_id = p.id AND co.active)`;

/** Condition SQL « ce produit appartient à la catégorie » : liens directs, sous-catégories et règle automatique. */
export function categorySql(tx: Taxonomy, c: Category, push: Push, catIds?: string, seen: number[] = []): string {
  const parts = [memberSql(push(tx.subtree(c.id)), catIds)];
  const r = c.rule ?? {};
  if (!seen.includes(c.id)) {
    const and: string[] = [];
    if (r.gender?.length) and.push(`p.gender = ANY(${push(r.gender)}::text[])`);
    if (r.condition?.length) and.push(`p.condition = ANY(${push(r.condition)}::text[])`);
    if (r.sale_unit?.length) and.push(`p.sale_unit = ANY(${push(r.sale_unit)}::text[])`);
    if (r.lot_kind) and.push(`p.lot_kind = ${push(r.lot_kind)}`);
    if (r.channel) and.push(`${push(r.channel)} = ANY(p.channels)`);
    if (r.universe) and.push(`p.universe = ${push(r.universe)}`);
    if (r.promo) and.push(`(p.price_mode = 'public' AND p.promo_price IS NOT NULL AND p.promo_price < p.price)`);
    if (r.new_days) and.push(`p.created_at >= now() - (${push(String(r.new_days))} || ' days')::interval`);
    if (r.latest)
      and.push(
        `p.id IN (SELECT id FROM products WHERE status IN ('available','reserved') AND ${push(tx.channelOf(c) ?? "retail")} = ANY(channels) ORDER BY created_at DESC, id DESC LIMIT ${push(r.latest)}::int)`,
      );
    if (r.in_collection) and.push(ACTIVE_COLLECTION);
    if (r.categories?.length) {
      const others = r.categories.map((ref) => tx.find(ref)).filter((x): x is Category => !!x && tx.isVisible(x));
      and.push(others.length ? `(${others.map((o) => categorySql(tx, o, push, catIds, [...seen, c.id])).join(" OR ")})` : "false");
    }
    if (and.length) parts.push(`(${and.join(" AND ")})`);
  }
  return `(${parts.join(" OR ")})`;
}

/** Nombre de produits en ligne par catégorie, en une seule requête. */
export async function categoryCounts(q: Queryable, tx: Taxonomy): Promise<Map<number, number>> {
  const cats = tx.all();
  if (!cats.length) return new Map();
  const params: unknown[] = [];
  const push: Push = (v) => `$${params.push(v)}`;
  const cols = cats.map(
    (c) => `count(*) FILTER (WHERE ${push(tx.channelOf(c) ?? "retail")} = ANY(p.channels) AND ${categorySql(tx, c, push, "p.cat_ids")})::int AS c${c.id}`,
  );
  const { rows } = await q.query(
    `SELECT ${cols.join(", ")} FROM (
       SELECT *, ARRAY(SELECT category_id FROM product_categories pc WHERE pc.product_id = products.id) || ARRAY[category_id] AS cat_ids
       FROM products WHERE status IN ('available','reserved')
     ) p`,
    params,
  );
  return new Map(cats.map((c) => [c.id, rows[0][`c${c.id}`]]));
}

/** Vérifie l'adresse et le parent d'une catégorie avant enregistrement. */
export function checkPlacement(tx: Taxonomy, c: { id?: number; slug: string; parent_id: number | null }) {
  if (c.parent_id != null) {
    const parent = tx.byId.get(c.parent_id);
    if (!parent) throw new HttpError(400, "Catégorie parente introuvable");
    if (c.id != null && tx.subtree(c.id).includes(c.parent_id)) throw new HttpError(400, "Une catégorie ne peut pas être placée dans elle-même ou dans l'une de ses sous-catégories");
    if (parent.path === "ofeir-legacy" && c.slug === "produit") throw new HttpError(400, "Cette adresse est réservée par le site");
  } else if (RESERVED.has(c.slug)) throw new HttpError(400, `L'adresse « ${c.slug} » est réservée par une page du site`);
  const twin = tx.children(c.parent_id).find((x) => x.slug === c.slug && x.id !== c.id);
  if (twin) throw new HttpError(409, "Une catégorie du même niveau utilise déjà cette adresse");
}

/** Recalcule les adresses complètes et garde une redirection pour chaque adresse modifiée. */
export async function refreshPaths(q: Queryable) {
  const { rows } = await q.query(`SELECT id, slug, parent_id, path FROM categories`);
  const byId = new Map(rows.map((r) => [r.id, r]));
  const pathOf = (r: Row, depth = 0): string => {
    const parent = r.parent_id != null && depth < 10 ? byId.get(r.parent_id) : undefined;
    return parent ? `${pathOf(parent, depth + 1)}/${r.slug}` : r.slug;
  };
  const changed = rows.map((r) => ({ id: r.id, from: r.path as string | null, to: pathOf(r) })).filter((c) => c.from !== c.to);
  if (!changed.length) return;
  // Libère d'abord les adresses : deux catégories peuvent échanger la leur
  await q.query(`UPDATE categories SET path = NULL WHERE id = ANY($1::int[])`, [changed.map((c) => c.id)]);
  for (const c of changed) {
    await q.query(`UPDATE categories SET path = $2, updated_at = now() WHERE id = $1`, [c.id, c.to]);
    if (c.from) await addRedirect(q, c.from, c.to);
  }
  // Une adresse de nouveau occupée ne doit plus rediriger ailleurs
  await q.query(`DELETE FROM redirects WHERE from_path IN (SELECT path FROM categories)`);
}

export async function addRedirect(q: Queryable, from: string, to: string) {
  await q.query(`UPDATE redirects SET to_path = $2 WHERE to_path = $1`, [from, to]); // pas de redirections en chaîne
  await q.query(`INSERT INTO redirects (from_path, to_path) VALUES ($1,$2) ON CONFLICT (from_path) DO UPDATE SET to_path = EXCLUDED.to_path`, [from, to]);
  await q.query(`DELETE FROM redirects WHERE from_path = to_path`);
}
