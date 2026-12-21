import type { Queryable, Row } from "../db/index.ts";
import { numeric, type Lang } from "../lib/util.ts";

const NUMERIC = ["price", "promo_price", "wholesale_price", "weight_kg"];

/** Met en forme un produit : champs traduits résolus pour `lang` (repli sur fr). */
export function presentProduct(r: Row, lang: Lang = "fr"): Row {
  const p = numeric(r, NUMERIC);
  const t = p.i18n?.[lang] ?? {};
  const fr = p.i18n?.fr ?? {};
  const seo = p.seo?.[lang] ?? p.seo?.fr ?? {};
  const effective = p.promo_price != null && p.promo_price < p.price ? p.promo_price : p.price;
  return {
    ...p,
    name: t.name || fr.name || p.sku,
    description: t.description || fr.description || "",
    seo_title: seo.title || "",
    seo_description: seo.description || "",
    effective_price: effective,
    on_sale: effective < p.price,
    category: p.category_slug ? { slug: p.category_slug, name: p.category_name?.[lang] || p.category_name?.fr || p.category_slug } : null,
    category_slug: undefined,
    category_name: undefined,
    total_count: undefined,
  };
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
export async function restock(db: Queryable, items: { product_id: number; qty: number }[]) {
  for (const it of items) {
    await db.query(
      `UPDATE products SET quantity = quantity + $2,
         status = CASE WHEN status IN ('reserved','sold') THEN 'available' ELSE status END,
         reserved_until = NULL, updated_at = now()
       WHERE id = $1`,
      [it.product_id, it.qty],
    );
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
