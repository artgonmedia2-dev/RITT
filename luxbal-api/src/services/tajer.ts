import type { Db } from "../db/index.ts";
import { config } from "../lib/config.ts";

/**
 * Connecteur TAJER (logiciel de gestion de stock).
 * L'API TAJER n'étant pas encore documentée, ce module fournit l'interface attendue
 * (correspondance SKU ⇄ tajer_id, journal de synchronisation) ; la fonction `fetchStock`
 * est à compléter une fois l'accès API obtenu.
 */
export function tajerStatus() {
  return { configured: Boolean(config.tajerUrl && config.tajerKey), url: config.tajerUrl ? new URL(config.tajerUrl).host : null };
}

interface TajerStockItem {
  sku: string;
  quantity: number;
  price?: number;
}

async function fetchStock(): Promise<TajerStockItem[]> {
  const res = await fetch(new URL("/stock", config.tajerUrl), { headers: { Authorization: `Bearer ${config.tajerKey}` } });
  if (!res.ok) throw new Error(`TAJER a répondu ${res.status}`);
  const data = (await res.json()) as { items?: TajerStockItem[] };
  return data.items ?? [];
}

export async function syncTajer(db: Db) {
  if (!tajerStatus().configured) {
    const { rows } = await db.query(
      `INSERT INTO sync_logs (status, message) VALUES ('skipped', 'TAJER non configuré (TAJER_API_URL / TAJER_API_KEY)') RETURNING *`,
    );
    return rows[0];
  }
  try {
    const items = await fetchStock();
    let updated = 0;
    let unknown = 0;
    for (const it of items) {
      const r = await db.query(
        `UPDATE products SET quantity = $2,
           status = CASE WHEN status = 'available' AND $2 <= 0 THEN 'sold'
                         WHEN status = 'sold' AND $2 > 0 THEN 'available' ELSE status END,
           updated_at = now()
         WHERE sku = $1 OR tajer_id = $1 RETURNING id`,
        [it.sku, it.quantity],
      );
      if (r.rows.length) updated++;
      else unknown++;
    }
    const { rows } = await db.query(
      `INSERT INTO sync_logs (status, message, stats) VALUES ('success', $1, $2) RETURNING *`,
      [`${updated} article(s) mis à jour`, JSON.stringify({ received: items.length, updated, unknown })],
    );
    return rows[0];
  } catch (e) {
    const { rows } = await db.query(`INSERT INTO sync_logs (status, message) VALUES ('error', $1) RETURNING *`, [String((e as Error).message)]);
    return rows[0];
  }
}
