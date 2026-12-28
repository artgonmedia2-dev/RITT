import type { Queryable, Row } from "../db/index.ts";
import { round2 } from "../lib/util.ts";
import type { Taxonomy } from "./taxonomy.ts";

/**
 * Tarifs professionnels. Règle de confidentialité : ce module n'est appelé que pour un client
 * connecté dont le compte professionnel est validé (statut relu en base à chaque requête).
 */
export const PRICE_LEVELS = ["contract", "group", "volume"] as const;
export type PriceLevel = (typeof PRICE_LEVELS)[number];
export type PriceSource = PriceLevel | "public" | "quote";

export interface Buyer {
  id: number;
  group: { id: number; name: string; kind: string; discount_percent: number } | null;
}

export interface PriceRule {
  id: number;
  user_id: number | null;
  group_id: number | null;
  product_id: number | null;
  category_id: number | null;
  min_qty: number;
  price: number | null;
  discount_percent: number | null;
}

export interface PriceContext {
  buyer: Buyer | null;
  priority: PriceLevel[];
  rules: PriceRule[];
  /** Catégories (et parents) de chaque produit, pour les tarifs par catégorie. */
  productCats: Map<number, Set<number>>;
  depth: (categoryId: number) => number;
}

export interface Resolved {
  /** null = sur devis */
  unit_price: number | null;
  source: PriceSource;
}

/** Prix public courant (promotion comprise), ou null s'il ne doit pas être affiché. */
export function publicPrice(p: Row): number | null {
  if (p.price_mode !== "public") return null;
  const price = Number(p.price);
  return p.promo_price != null && Number(p.promo_price) < price ? Number(p.promo_price) : price;
}

/** Compte professionnel validé, sinon null. */
export async function loadBuyer(q: Queryable, userId: number | undefined): Promise<Buyer | null> {
  if (!userId) return null;
  const { rows } = await q.query(
    `SELECT u.id, g.id AS gid, g.name, g.kind, g.discount_percent FROM users u LEFT JOIN customer_groups g ON g.id = u.group_id
     WHERE u.id = $1 AND u.pro_status = 'approved'`,
    [userId],
  );
  const u = rows[0];
  if (!u) return null;
  return { id: u.id, group: u.gid ? { id: u.gid, name: u.name, kind: u.kind, discount_percent: Number(u.discount_percent) } : null };
}

/** Ordre choisi dans l'administration ; les niveaux absents sont ignorés. */
export function cleanPriority(v: unknown): PriceLevel[] {
  const list = Array.isArray(v) ? v.filter((x): x is PriceLevel => (PRICE_LEVELS as readonly unknown[]).includes(x)) : [];
  return list.length ? [...new Set(list)] : [...PRICE_LEVELS];
}

export async function loadPriceContext(q: Queryable, tx: Taxonomy, buyer: Buyer | null, products: Row[]): Promise<PriceContext> {
  const productCats = new Map<number, Set<number>>();
  const depth = (id: number) => {
    const c = tx.byId.get(id);
    return c ? tx.trail(c).length : 0;
  };
  if (!buyer || !products.length) return { buyer, priority: [...PRICE_LEVELS], rules: [], productCats, depth };
  const ids = products.map((p) => p.id);
  const [prio, rules, links] = await Promise.all([
    q.query(`SELECT value FROM settings WHERE key = 'pricing_priority'`),
    q.query(
      `SELECT * FROM price_rules WHERE active
         AND (starts_on IS NULL OR starts_on <= CURRENT_DATE) AND (ends_on IS NULL OR ends_on >= CURRENT_DATE)
         AND (user_id = $1 OR (user_id IS NULL AND group_id = $2::int) OR (user_id IS NULL AND group_id IS NULL))
         AND (product_id IS NULL OR product_id = ANY($3::int[]))`,
      [buyer.id, buyer.group?.id ?? null, ids],
    ),
    q.query(`SELECT product_id, category_id FROM product_categories WHERE product_id = ANY($1::int[])`, [ids]),
  ]);
  const add = (pid: number, cid: number | null) => {
    const c = cid != null ? tx.byId.get(cid) : undefined;
    if (!c) return;
    const set = productCats.get(pid) ?? new Set<number>();
    for (const x of tx.trail(c)) set.add(x.id);
    productCats.set(pid, set);
  };
  for (const p of products) add(p.id, p.category_id);
  for (const l of links.rows) add(l.product_id, l.category_id);
  return {
    buyer,
    priority: cleanPriority(prio.rows[0]?.value),
    rules: rules.rows.map((r) => ({
      id: r.id,
      user_id: r.user_id,
      group_id: r.group_id,
      product_id: r.product_id,
      category_id: r.category_id,
      min_qty: Number(r.min_qty),
      price: r.price == null ? null : Number(r.price),
      discount_percent: r.discount_percent == null ? null : Number(r.discount_percent),
    })),
    productCats,
    depth,
  };
}

const levelOf = (r: PriceRule): PriceLevel => (r.user_id != null ? "contract" : r.group_id != null ? "group" : "volume");

/** Prix d'une règle ; une remise se calcule toujours sur le prix public de base. */
function rulePrice(p: Row, r: { price: number | null; discount_percent: number | null }): number | null {
  if (r.price != null) return r.price;
  const base = Number(p.price);
  if (r.discount_percent == null || !(base > 0)) return null;
  return round2(base * (1 - r.discount_percent / 100));
}

function applies(ctx: PriceContext, p: Row, r: PriceRule) {
  if (r.product_id != null) return r.product_id === p.id;
  if (r.category_id != null) return ctx.productCats.get(p.id)?.has(r.category_id) ?? false;
  return true;
}

/** Prix d'un niveau pour une quantité : la règle la plus précise l'emporte, puis le palier le plus élevé atteint. */
function levelPrice(ctx: PriceContext, p: Row, qty: number, level: PriceLevel): number | null {
  const rank = (r: PriceRule) => (r.product_id != null ? 1000 : r.category_id != null ? 1 + ctx.depth(r.category_id) : 0);
  const best = ctx.rules
    .filter((r) => levelOf(r) === level && r.min_qty <= qty && applies(ctx, p, r))
    .sort((a, b) => rank(b) - rank(a) || b.min_qty - a.min_qty || b.id - a.id)
    .map((r) => rulePrice(p, r))
    .find((x) => x != null);
  if (best != null) return best;
  const g = ctx.buyer?.group;
  if (level === "group" && g) {
    if (g.kind === "export" && p.export_price != null) return Number(p.export_price);
    if (g.discount_percent > 0) return rulePrice(p, { price: null, discount_percent: g.discount_percent });
  }
  if (level === "volume" && p.wholesale_price != null && qty >= Number(p.wholesale_moq ?? 1)) return Number(p.wholesale_price);
  return null;
}

/**
 * Prix unitaire applicable. Ordre : niveaux choisis par l'administrateur, puis prix public
 * s'il est affichable, sinon « sur devis ». Un professionnel ne paie jamais plus que le prix public.
 */
export function resolvePrice(ctx: PriceContext, p: Row, qty: number): Resolved {
  const pub = publicPrice(p);
  if (ctx.buyer) {
    for (const level of ctx.priority) {
      const v = levelPrice(ctx, p, qty, level);
      if (v == null) continue;
      return pub != null && pub <= v ? { unit_price: pub, source: "public" } : { unit_price: v, source: level };
    }
    // Prix « réservé aux professionnels » : visible une fois le compte validé
    if (p.price_mode === "pro" && Number(p.price) > 0) return { unit_price: Number(p.price), source: "volume" };
  }
  return pub != null ? { unit_price: pub, source: "public" } : { unit_price: null, source: "quote" };
}

/** Paliers à afficher au client (« dès 10 pièces : 414 MAD »). */
export function priceTiers(ctx: PriceContext, p: Row): { min_qty: number; unit_price: number; source: PriceSource }[] {
  if (!ctx.buyer) return [];
  const moq = Number(p.moq ?? 1);
  const steps = new Set([moq]);
  for (const r of ctx.rules) if (applies(ctx, p, r) && r.min_qty > moq) steps.add(r.min_qty);
  if (p.wholesale_price != null && Number(p.wholesale_moq) > moq) steps.add(Number(p.wholesale_moq));
  const out: { min_qty: number; unit_price: number; source: PriceSource }[] = [];
  for (const q of [...steps].sort((a, b) => a - b)) {
    const r = resolvePrice(ctx, p, q);
    if (r.unit_price == null || out.at(-1)?.unit_price === r.unit_price) continue;
    out.push({ min_qty: q, unit_price: r.unit_price, source: r.source });
  }
  return out;
}
