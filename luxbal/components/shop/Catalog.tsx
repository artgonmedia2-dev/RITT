import Link from "next/link";
import { getProducts } from "@/lib/api";
import type { Dict } from "@/lib/dict";
import { href, type Lang } from "@/lib/i18n";
import ProductCard from "./ProductCard";
import FilterForm from "./FilterForm";

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const many = (v: string | string[] | undefined) => (v == null ? [] : (Array.isArray(v) ? v : [v]).flatMap((x) => x.split(",")).filter(Boolean));

/**
 * Liste de produits filtrable (serveur). `preset` fixe les filtres propres à la rubrique,
 * `searchParams` porte les choix du visiteur.
 */
export default async function Catalog({
  lang,
  t,
  path,
  preset,
  searchParams,
  dark = false,
}: {
  lang: Lang;
  t: Dict;
  path: string;
  preset: Record<string, string | number | boolean>;
  searchParams: SP;
  dark?: boolean;
}) {
  const sel = {
    gender: many(searchParams.gender),
    condition: one(searchParams.condition),
    brand: many(searchParams.brand),
    size: many(searchParams.size),
    color: many(searchParams.color),
    min_price: one(searchParams.min_price),
    max_price: one(searchParams.max_price),
    sort: one(searchParams.sort) ?? (preset.q ? "relevance" : "new"),
    include_sold: one(searchParams.include_sold),
    q: one(searchParams.q),
    category: one(searchParams.category),
    page: Number(one(searchParams.page) ?? 1) || 1,
  };
  const data = await getProducts(lang, { per_page: 24, ...sel, ...preset });
  const action = href(lang, path);

  if (!data) {
    return <p className="rounded-lg border border-gold/30 bg-ivory p-6 text-center text-sm">{t.common.apiDown}</p>;
  }
  const f = data.facets;
  const muted = dark ? "text-ivory/60" : "text-navy/60";
  const box = dark ? "border-gold/20 bg-white/5" : "border-gold/25 bg-ivory";

  const pageLink = (p: number) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries(searchParams)) for (const x of many(v)) u.append(k, x);
    u.set("page", String(p));
    return `${action}?${u}`;
  };

  const checks = (name: string, values: { value: string; count: number }[], selected: string[], label: (v: string) => string = (v) => v) =>
    values.length > 0 && (
      <fieldset className="border-t border-gold/15 py-4">
        <legend className="mb-2 text-xs font-semibold uppercase tracking-wider">{(t.catalog as Record<string, unknown>)[name] as string}</legend>
        <div className="max-h-48 space-y-1.5 overflow-y-auto pe-1">
          {values.map((v) => (
            <label key={v.value} className="flex cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" name={name} value={v.value} defaultChecked={selected.includes(v.value)} className="accent-[#c9a24a]" />
              <span className="flex-1">{label(v.value)}</span>
              <span className={`text-xs ${muted}`}>{v.count}</span>
            </label>
          ))}
        </div>
      </fieldset>
    );

  return (
    <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
      <aside>
        <details className={`rounded-lg border p-4 lg:block ${box}`} open>
          <summary className="cursor-pointer text-sm font-semibold uppercase tracking-wider lg:pointer-events-none lg:list-none">{t.catalog.filters}</summary>
          <FilterForm action={action} className="mt-2">
            {sel.q && <input type="hidden" name="q" value={sel.q} />}
            {sel.category && <input type="hidden" name="category" value={sel.category} />}
            <input type="hidden" name="sort" value={sel.sort} />
            {f && !preset.condition && checks("condition", f.condition, sel.condition ? [sel.condition] : [], (v) => (v === "new" ? t.product.new : t.product.used))}
            {f && !preset.gender && checks("gender", f.gender, sel.gender, (v) => t.product.gender[v] ?? v)}
            {f && checks("size", f.size, sel.size)}
            {f && checks("brand", f.brand, sel.brand)}
            {f && checks("color", f.color, sel.color)}
            <fieldset className="border-t border-gold/15 py-4">
              <legend className="mb-2 text-xs font-semibold uppercase tracking-wider">{t.catalog.price}</legend>
              <div className="flex items-center gap-2">
                <input type="number" name="min_price" min={0} defaultValue={sel.min_price} placeholder={f ? String(Math.floor(f.price.min ?? 0)) : t.catalog.min} aria-label={t.catalog.min} className={`w-full rounded border px-2 py-1.5 text-sm ${dark ? "border-gold/30 bg-transparent" : "border-gold/40 bg-white"}`} />
                <span>–</span>
                <input type="number" name="max_price" min={0} defaultValue={sel.max_price} placeholder={f ? String(Math.ceil(f.price.max ?? 0)) : t.catalog.max} aria-label={t.catalog.max} className={`w-full rounded border px-2 py-1.5 text-sm ${dark ? "border-gold/30 bg-transparent" : "border-gold/40 bg-white"}`} />
              </div>
            </fieldset>
            <label className="flex items-center gap-2 border-t border-gold/15 py-4 text-sm">
              <input type="checkbox" name="include_sold" value="1" defaultChecked={!!sel.include_sold} className="accent-[#c9a24a]" />
              {t.catalog.includeSold}
            </label>
            <div className="flex gap-2">
              <button className="bg-gold-gradient flex-1 rounded-full px-4 py-2 text-xs font-bold uppercase text-navy">{t.catalog.apply}</button>
              <Link href={sel.q ? `${action}?q=${encodeURIComponent(sel.q)}` : action} className="rounded-full border border-gold/40 px-4 py-2 text-xs font-semibold uppercase">
                {t.catalog.reset}
              </Link>
            </div>
          </FilterForm>
        </details>
      </aside>

      <section>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <p className={`text-sm ${muted}`}>
            {data.total} {t.catalog.results}
          </p>
          <FilterForm action={action} className="flex items-center gap-2 text-sm">
            {Object.entries(searchParams).flatMap(([k, v]) =>
              k === "sort" || k === "page" ? [] : many(v).map((x, i) => <input key={`${k}${i}`} type="hidden" name={k} value={x} />),
            )}
            <label htmlFor="sort" className={muted}>
              {t.catalog.sortBy}
            </label>
            <select id="sort" name="sort" defaultValue={sel.sort} className={`rounded border px-2 py-1.5 ${dark ? "border-gold/30 bg-ink" : "border-gold/40 bg-white"}`}>
              {Object.entries(t.catalog.sort).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </FilterForm>
        </div>

        {data.items.length === 0 ? (
          <p className={`py-16 text-center ${muted}`}>{t.catalog.noResults}</p>
        ) : (
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 xl:grid-cols-4">
            {data.items.map((p) => (
              <ProductCard key={p.id} p={p} lang={lang} t={t} dark={dark} />
            ))}
          </div>
        )}

        {data.pages > 1 && (
          <nav className="mt-10 flex items-center justify-center gap-2 text-sm" aria-label="Pagination">
            {data.page > 1 && (
              <Link href={pageLink(data.page - 1)} rel="prev" className="rounded-full border border-gold/40 px-4 py-2">
                {t.catalog.prev}
              </Link>
            )}
            {Array.from({ length: data.pages }, (_, i) => i + 1).map((p) => (
              <Link key={p} href={pageLink(p)} aria-current={p === data.page ? "page" : undefined} className={`grid h-9 w-9 place-items-center rounded-full ${p === data.page ? "bg-gold-gradient font-bold text-navy" : "border border-gold/30"}`}>
                {p}
              </Link>
            ))}
            {data.page < data.pages && (
              <Link href={pageLink(data.page + 1)} rel="next" className="rounded-full border border-gold/40 px-4 py-2">
                {t.catalog.next}
              </Link>
            )}
          </nav>
        )}
      </section>
    </div>
  );
}
