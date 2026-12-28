import type { Queryable, Row } from "../db/index.ts";
import { numeric, type Lang } from "../lib/util.ts";

const NUMERIC = ["price", "promo_price", "wholesale_price", "wholesale_moq", "export_price", "weight_kg", "quantity", "moq", "qty_step", "low_stock"];

/** Champs internes ou professionnels : jamais envoyés au public. */
const PRIVATE = ["wholesale_price", "wholesale_moq", "export_price", "tajer_id", "cat_ids"] as const;

export const isLowStock = (p: Row) => p.status === "available" && !p.unique_piece && Number(p.quantity) <= Number(p.low_stock);

export function availabilityOf(p: Row): "in_stock" | "low" | "out" {
  if (p.status !== "available" || Number(p.quantity) <= 0) return "out";
  return isLowStock(p) ? "low" : "in_stock";
}

/**
 * Met en forme un produit : champs traduits résolus pour `lang` (repli sur fr).
 * Sans `admin`, les tarifs professionnels sont retirés, ainsi que le prix si la fiche
 * est « réservée aux professionnels » ou « sur devis ».
 */
export function presentProduct(r: Row, lang: Lang = "fr", opts: { admin?: boolean } = {}): Row {
  const p = numeric(r, NUMERIC);
  const t = p.i18n?.[lang] ?? {};
  const fr = p.i18n?.fr ?? {};
  const seo = p.seo?.[lang] ?? p.seo?.fr ?? {};
  const out: Row = {
    ...p,
    name: t.name || fr.name || p.sku,
    description: t.description || fr.description || "",
    seo_title: seo.title || "",
    seo_description: seo.description || "",
    effective_price: p.promo_price != null && p.promo_price < p.price ? p.promo_price : p.price,
    availability: availabilityOf(p),
    lot_composition_text: p.lot_composition?.[lang] || p.lot_composition?.fr || "",
    category: p.category_path ? { slug: p.category_path, path: p.category_path, name: p.category_name?.[lang] || p.category_name?.fr || p.category_path } : null,
    category_path: undefined,
    category_name: undefined,
    total_count: undefined,
  };
  out.on_sale = out.effective_price < p.price;
  if (opts.admin) return out;
  for (const k of PRIVATE) delete out[k];
  out.price_hidden = p.price_mode !== "public";
  if (out.price_hidden) Object.assign(out, { price: null, promo_price: null, effective_price: null, on_sale: false });
  return out;
}

/** Recalcule stock, tailles et couleurs d'un produit à partir de ses variantes. */
export async function syncVariants(q: Queryable, productId: number) {
  await q.query(
    `UPDATE products p SET quantity = v.total,
       sizes = CASE WHEN cardinality(v.sizes) > 0 THEN v.sizes ELSE v.all_sizes END,
       colors = CASE WHEN cardinality(v.colors) > 0 THEN v.colors WHEN cardinality(v.all_colors) > 0 THEN v.all_colors ELSE p.colors END
     FROM (
       SELECT sum(quantity) AS total,
         COALESCE(array_agg(DISTINCT size) FILTER (WHERE size <> '' AND quantity > 0), '{}') AS sizes,
         COALESCE(array_agg(DISTINCT size) FILTER (WHERE size <> ''), '{}') AS all_sizes,
         COALESCE(array_agg(DISTINCT color) FILTER (WHERE color <> '' AND quantity > 0), '{}') AS colors,
         COALESCE(array_agg(DISTINCT color) FILTER (WHERE color <> ''), '{}') AS all_colors,
         count(*) AS n
       FROM product_variants WHERE product_id = $1
     ) v WHERE p.id = $1 AND v.n > 0`,
    [productId],
  );
}

/** Libère les réservations expirées (commandes impayées). Idempotent. */
export async function releaseExpired(db: Queryable) {
  const expired = await db.query(
    `UPDATE orders SET status='cancelled', payment_status='cancelled', updated_at=now(),
       history = history || jsonb_build_array(jsonb_build_object('at', now(), 'event', 'reservation_expired'))
     WHERE payment_status IN ('pending') AND reserved_until IS NOT NULL AND reserved_until < now()
       AND status NOT IN ('cancelled','delivered','shipped')
     RETURNING items`,
  );
  for (const o of expired.rows) await restock(db, o.items);
  // Réservations orphelines (sécurité)
  await db.query(
    `UPDATE products SET status='available', reserved_until=NULL
     WHERE status='reserved' AND reserved_until IS NOT NULL AND reserved_until < now() AND quantity > 0`,
  );
  return expired.rows.length;
}

/** Remet en stock les articles d'une commande annulée. */
export async function restock(db: Queryable, items: { product_id: number; qty: number; variant_id?: number | null }[]) {
  for (const it of items) {
    if (it.variant_id) await db.query(`UPDATE product_variants SET quantity = quantity + $2 WHERE id = $1`, [it.variant_id, it.qty]);
    await db.query(
      `UPDATE products SET quantity = quantity + $2,
         status = CASE WHEN status IN ('reserved','sold') THEN 'available' ELSE status END,
         reserved_until = NULL, updated_at = now()
       WHERE id = $1`,
      [it.product_id, it.qty],
    );
    if (it.variant_id) await syncVariants(db, it.product_id);
  }
}

/** Passe en « vendu » les articles épuisés d'une commande payée. */
export async function markSold(db: Queryable, items: { product_id: number }[]) {
  const ids = items.map((i) => i.product_id);
  await db.query(
    `UPDATE products SET status='sold', reserved_until=NULL, updated_at=now()
     WHERE id = ANY($1::int[]) AND quantity <= 0`,
    [ids],
  );
}

export interface ShippingQuote {
  zone: string | null;
  cost: number;
  to_confirm: boolean;
  carrier: string;
  delay: string;
}

export async function quoteShipping(db: Queryable, country: string, weightKg: number, subtotal: number): Promise<ShippingQuote> {
  const c = country.toUpperCase();
  const { rows } = await db.query(
    `SELECT * FROM shipping_zones WHERE active AND ($1 = ANY(countries) OR '*' = ANY(countries))
     ORDER BY ('*' = ANY(countries)) ASC, position ASC LIMIT 1`,
    [c],
  );
  const z = rows[0];
  if (!z) return { zone: null, cost: 0, to_confirm: true, carrier: "", delay: "" };
  const base = Number(z.base_rate);
  const perKg = Number(z.per_kg);
  const free = z.free_over != null && subtotal >= Number(z.free_over);
  const cost = free ? 0 : Math.round(base + perKg * weightKg); // arrondi au dirham
  return { zone: z.name, cost, to_confirm: z.to_confirm, carrier: z.carrier, delay: z.delay };
}

export async function getSettings(db: Queryable): Promise<Record<string, any>> {
  const { rows } = await db.query(`SELECT key, value FROM settings`);
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

/**
 * Coordonnées bancaires montrables au client. Vide tant que ni le RIB ni l'IBAN n'est rempli :
 * le site annonce alors un envoi par WhatsApp, au lieu d'afficher les valeurs « À compléter » de départ.
 */
export function publicBank(bank: Record<string, unknown> | undefined): Record<string, string> {
  const filled = Object.entries(bank ?? {}).filter((e): e is [string, string] => typeof e[1] === "string" && e[1].trim() !== "" && !/^à compléter/i.test(e[1].trim()));
  const b = Object.fromEntries(filled);
  return /\d/.test(b.rib ?? "") || /\d/.test(b.iban ?? "") ? b : {};
}
