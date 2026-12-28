import type { Queryable, Row } from "../db/index.ts";
import type { Lang } from "../lib/util.ts";
import { tr } from "./taxonomy.ts";

/** Le jour MM-JJ est-il dans la période ? Gère les périodes à cheval sur deux années (hiver). */
export function inPeriod(start: string, end: string, today = new Date()): boolean {
  if (!start || !end) return false;
  const d = today.toISOString().slice(5, 10);
  return start <= end ? d >= start && d <= end : d >= start || d <= end;
}

/** Mise en avant effective : manuelle, ou automatique selon la période de l'année. */
export const isFeatured = (c: Row, today = new Date()) => c.active && (c.auto_feature ? inPeriod(c.period_start, c.period_end, today) : c.featured);

export const presentCollection = (c: Row, lang: Lang): Row => ({
  id: c.id,
  slug: c.slug,
  kind: c.kind,
  name: tr(c.name, lang) || c.slug,
  description: tr(c.description, lang),
  seo_title: c.seo?.[lang]?.title || "",
  seo_description: c.seo?.[lang]?.description || "",
  image: c.image,
  in_menu: c.in_menu,
  featured: isFeatured(c),
  ...(c.product_count !== undefined ? { product_count: c.product_count } : {}),
});

/** Collections actives, les saisons mises en avant en premier. */
export async function listCollections(q: Queryable, lang: Lang): Promise<Row[]> {
  const { rows } = await q.query(
    `SELECT c.*, (SELECT count(*)::int FROM product_collections pc JOIN products p ON p.id = pc.product_id
        WHERE pc.collection_id = c.id AND p.status IN ('available','reserved') AND 'retail' = ANY(p.channels)) AS product_count
     FROM collections c WHERE c.active ORDER BY c.position, c.id`,
  );
  return rows.map((c) => presentCollection(c, lang)).sort((a, b) => Number(b.featured) - Number(a.featured));
}
