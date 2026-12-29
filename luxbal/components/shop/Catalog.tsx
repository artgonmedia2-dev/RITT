import Arrow from "@/components/Arrow";
import { cookies } from "next/headers";
import Link from "next/link";
import type { ReactNode } from "react";
import { getCurrencies, getProducts } from "@/lib/api";
import { countryName } from "@/lib/countries";
import type { Dict } from "@/lib/dict";
import { href, type Lang } from "@/lib/i18n";
import type { Facet } from "@/lib/types";
import { CloseIcon } from "../Icons";
import FilterForm from "./FilterForm";
import { FilterPanel, SearchableChecks } from "./FilterPanel";
import ProductCard from "./ProductCard";

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const many = (v: string | string[] | undefined) => (v == null ? [] : (Array.isArray(v) ? v : [v]).flatMap((x) => x.split(",")).filter(Boolean));

/** Filtres à choix multiples : clé de l'API <Arrow /> paramètre d'adresse. */
const MULTI = { category: "cat", gender: "gender", season: "season", condition: "condition", grade: "grade", size: "size", brand: "brand", color: "color", sale_unit: "sale_unit", availability: "availability", origin: "origin" } as const;
type MultiKey = keyof typeof MULTI;
const OPEN_BY_DEFAULT: MultiKey[] = ["category", "season", "condition", "size"];

/**
 * Liste de produits filtrable (serveur). `preset` fixe les filtres propres à la page,
 * `searchParams` porte les choix du visiteur. Les filtres affichés et leurs valeurs viennent de l'API :
 * une valeur sans résultat n'est jamais proposée.
 */
export default async function Catalog({
  lang,
  t,
  path,
  preset,
  searchParams,
  dark = false,
  emptyLinks,
}: {
  lang: Lang;
  t: Dict;
  path: string;
  preset: Record<string, string | number | boolean>;
  searchParams: SP;
  dark?: boolean;
  /** Liens proposés sous le message quand la rubrique elle-même est vide (aucun filtre choisi). */
  emptyLinks?: ReactNode;
}) {
  const sel = Object.fromEntries(Object.entries(MULTI).map(([k, param]) => [k, many(searchParams[param])])) as Record<MultiKey, string[]>;
  const [min, max] = [one(searchParams.min_price), one(searchParams.max_price)];
  const sort = one(searchParams.sort) ?? (preset.q ? "relevance" : "new");
  const q = one(searchParams.q);
  const legacyCategory = preset.category ? undefined : one(searchParams.category);

  // Le filtre de prix s'exprime dans la devise du visiteur ; une adresse partagée garde la sienne
  const currencies = await getCurrencies();
  const wanted = one(searchParams.currency) ?? (await cookies()).get("luxbal_currency")?.value ?? "MAD";
  const currency = currencies?.currencies.find((c) => c.code === wanted.toUpperCase());
  const code = currency?.code ?? "MAD";
  const rate = currency?.rate ?? 1;

  const data = await getProducts(lang, {
    per_page: 24,
    ...Object.fromEntries(Object.entries(MULTI).map(([k, param]) => [param, sel[k as MultiKey]])),
    min_price: min,
    max_price: max,
    currency: (min || max) && code !== "MAD" ? code : undefined,
    sort,
    include_sold: one(searchParams.include_sold),
    q,
    category: legacyCategory,
    page: Number(one(searchParams.page) ?? 1) || 1,
    ...preset,
  });
  const action = href(lang, path);

  if (!data) return <p className="rounded-lg border border-gold/30 bg-ivory p-6 text-center text-sm text-navy">{t.common.apiDown}</p>;

  const f = data.facets;
  const muted = dark ? "text-ivory/60" : "text-navy/60";
  const field = dark ? "border-gold/30 bg-transparent" : "border-gold/40 bg-white";

  const labelOf = (key: MultiKey, v: Facet): string => {
    if (v.label) return v.label;
    if (key === "condition") return v.value === "new" ? t.product.new : t.product.used;
    if (key === "gender") return t.product.gender[v.value] ?? v.value;
    if (key === "grade") return t.product.grade[v.value] ?? v.value;
    if (key === "sale_unit") return t.units.sale[v.value] ?? v.value;
    if (key === "availability") return t.filters.availabilityValues[v.value] ?? v.value;
    if (key === "origin") return countryName(v.value, lang);
    return v.value;
  };

  /** Adresse de la page avec des paramètres modifiés ; tout changement de filtre revient à la première page. */
  const link = (change: (u: URLSearchParams) => void) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries(searchParams)) if (k !== "page") for (const x of many(v)) u.append(k, x);
    change(u);
    return u.size ? `${action}?${u}` : action;
  };

  const shown = (f?.filters ?? []).filter((k): k is MultiKey => k in MULTI && (k === "category" || !(k in preset)));
  const chips: { key: string; label: string; url: string }[] = [];
  for (const k of Object.keys(MULTI) as MultiKey[])
    for (const v of sel[k]) {
      const facet = f?.[k]?.find((x) => x.value === v);
      const param = MULTI[k];
      chips.push({
        key: `${k}:${v}`,
        label: labelOf(k, facet ?? { value: v, count: 0 }),
        url: link((u) => {
          u.delete(param);
          for (const x of sel[k]) if (x !== v) u.append(param, x);
        }),
      });
    }
  if (min || max)
    chips.push({
      key: "price",
      label: `${min || 0} – ${max || "…"} ${code}`,
      url: link((u) => ["min_price", "max_price", "currency"].forEach((x) => u.delete(x))),
    });

  const check = (name: string, v: Facet, selected: string[], label: string) => (
    <label key={v.value} className="flex cursor-pointer items-center gap-2 text-sm">
      <input type="checkbox" name={name} value={v.value} defaultChecked={selected.includes(v.value)} className="accent-[#c9a24a]" />
      <span className="flex-1">{label}</span>
      <span className={`text-xs ${muted}`}>{v.count}</span>
    </label>
  );

  const body = (key: MultiKey, values: Facet[]) => {
    const name = MULTI[key];
    if (key === "brand") return <SearchableChecks name={name} values={values} selected={sel.brand} placeholder={t.filters.search} empty={t.filters.noMatch} dark={dark} />;
    if (key === "size") {
      const groups = ["alpha", "numeric", "age", "other"].map((g) => [g, values.filter((v) => (v.group ?? "other") === g)] as const).filter(([, v]) => v.length > 0);
      return groups.map(([g, list]) => (
        <div key={g} className="mb-3 last:mb-0">
          {groups.length > 1 && <p className={`mb-1.5 text-[11px] ${muted}`}>{t.filters.sizeGroups[g]}</p>}
          <div className="flex flex-wrap gap-1.5">
            {list.map((v) => (
              <label key={v.value} title={`${v.count}`} className={`cursor-pointer rounded border px-2.5 py-1 text-sm has-checked:border-gold has-checked:bg-gold has-checked:text-navy has-focus-visible:ring-2 has-focus-visible:ring-gold ${dark ? "border-gold/30" : "border-navy/20 bg-white"}`}>
                <input type="checkbox" name={name} value={v.value} defaultChecked={sel.size.includes(v.value)} className="sr-only" />
                {v.value}
              </label>
            ))}
          </div>
        </div>
      ));
    }
    if (key === "color")
      return (
        <div className="max-h-52 space-y-1.5 overflow-y-auto pe-1">
          {values.map((v) => (
            <label key={v.value} className="flex cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" name={name} value={v.value} defaultChecked={sel.color.includes(v.value)} className="accent-[#c9a24a]" />
              <span aria-hidden className="h-4 w-4 shrink-0 rounded-full border border-navy/20" style={{ background: v.hex || "conic-gradient(#b3202a,#e6c33a,#3b7a4b,#2f5fa8,#b3202a)" }} />
              <span className="flex-1">{labelOf("color", v)}</span>
              <span className={`text-xs ${muted}`}>{v.count}</span>
            </label>
          ))}
        </div>
      );
    return <div className="max-h-52 space-y-1.5 overflow-y-auto pe-1">{values.map((v) => check(name, v, sel[key], labelOf(key, v)))}</div>;
  };

  const block = (key: string, title: string, open: boolean, children: ReactNode) => (
    <details key={key} open={open} className="group border-t border-gold/15 py-3">
      <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-semibold uppercase tracking-wider">
        {title}
        <span aria-hidden className="text-base leading-none text-gold-deep group-open:hidden">+</span>
        <span aria-hidden className="hidden text-base leading-none text-gold-deep group-open:inline">−</span>
      </summary>
      <div role="group" aria-label={title} className="pt-3">
        {children}
      </div>
    </details>
  );

  const pages = Array.from({ length: data.pages }, (_, i) => i + 1).filter((p) => p === 1 || p === data.pages || Math.abs(p - data.page) <= 2);
  const pageLink = (p: number) => link((u) => p > 1 && u.set("page", String(p)));
  const isEmptySection = data.total === 0 && chips.length === 0 && !q && !legacyCategory;
  if (isEmptySection)
    return (
      <div className="py-16 text-center">
        <p className="font-display text-2xl font-bold">{t.menu.emptyTitle}</p>
        <p className="mx-auto mt-2 max-w-md opacity-70">{t.menu.emptyText}</p>
        {emptyLinks}
      </div>
    );

  const hasPrice = f?.filters?.includes("price") && f.price.max != null && (f.price.max !== f.price.min || !!min || !!max);
  return (
    <div className="grid gap-6 lg:grid-cols-[250px_1fr] lg:gap-8">
      <aside>
        <FilterPanel label={t.catalog.filters} active={chips.length} dark={dark}>
          <FilterForm action={action} className="mt-2">
            {q && <input type="hidden" name="q" value={q} />}
            {legacyCategory && <input type="hidden" name="category" value={legacyCategory} />}
            {code !== "MAD" && <input type="hidden" name="currency" value={code} />}
            <input type="hidden" name="sort" value={sort} />
            {shown.map((k) => {
              const values = f![k];
              // Une seule valeur commune à tous les articles n'apporte aucun choix
              if (!values.length || (values.length === 1 && values[0].count >= data.total && !sel[k].length)) return null;
              return block(k, t.filters[k], sel[k].length > 0 || OPEN_BY_DEFAULT.includes(k), body(k, values));
            })}
            {hasPrice &&
              block(
                "price",
                `${t.filters.price} (${code})`,
                true,
                <div className="flex items-center gap-2">
                  <input type="number" name="min_price" min={0} step="any" defaultValue={min} placeholder={String(Math.floor((f!.price.min ?? 0) * rate))} aria-label={t.catalog.min} className={`w-full rounded border px-2 py-1.5 text-sm ${field}`} />
                  <span>–</span>
                  <input type="number" name="max_price" min={0} step="any" defaultValue={max} placeholder={String(Math.ceil((f!.price.max ?? 0) * rate))} aria-label={t.catalog.max} className={`w-full rounded border px-2 py-1.5 text-sm ${field}`} />
                </div>,
              )}
            {!sel.availability.length && (
              <label className="flex items-center gap-2 border-t border-gold/15 py-4 text-sm">
                <input type="checkbox" name="include_sold" value="1" defaultChecked={!!one(searchParams.include_sold)} className="accent-[#c9a24a]" />
                {t.catalog.includeSold}
              </label>
            )}
            <div className="flex flex-wrap gap-2 pt-1">
              <button className="bg-gold-gradient flex-1 rounded-full px-3 py-2 text-xs font-bold uppercase text-navy">{t.catalog.apply}</button>
              <Link href={q ? `${action}?q=${encodeURIComponent(q)}` : action} scroll={false} className="rounded-full border border-gold/40 px-3 py-2 text-xs font-semibold uppercase">
                {t.catalog.reset}
              </Link>
            </div>
          </FilterForm>
        </FilterPanel>
      </aside>

      <section aria-label={t.catalog.results}>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <p className={`text-sm ${muted}`} aria-live="polite">
            {data.total} {t.catalog.results}
          </p>
          <FilterForm action={action} className="flex items-center gap-2 text-sm">
            {Object.entries(searchParams).flatMap(([k, v]) => (k === "sort" || k === "page" ? [] : many(v).map((x, i) => <input key={`${k}${i}`} type="hidden" name={k} value={x} />)))}
            <label htmlFor="sort" className={muted}>
              {t.catalog.sortBy}
            </label>
            <select id="sort" name="sort" defaultValue={sort} data-default={sort} className={`rounded border px-2 py-1.5 ${dark ? "border-gold/30 bg-ink" : "border-gold/40 bg-white"}`}>
              {Object.entries(t.catalog.sort).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </FilterForm>
        </div>

        {chips.length > 0 && (
          <ul className="mb-5 flex flex-wrap gap-2" aria-label={t.filters.active}>
            {chips.map((c) => (
              <li key={c.key}>
                <Link href={c.url} scroll={false} aria-label={`${t.filters.remove} : ${c.label}`} className={`inline-flex items-center gap-1.5 rounded-full border border-gold/50 px-3 py-1 text-xs font-medium hover:bg-gold hover:text-navy ${dark ? "" : "bg-ivory"}`}>
                  {c.label} <CloseIcon width={12} height={12} />
                </Link>
              </li>
            ))}
          </ul>
        )}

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
          <nav className="mt-10 flex flex-wrap items-center justify-center gap-2 text-sm" aria-label={t.catalog.page}>
            {data.page > 1 && (
              <Link href={pageLink(data.page - 1)} rel="prev" className="rounded-full border border-gold/40 px-4 py-2">
                {t.catalog.prev}
              </Link>
            )}
            {pages.map((p, i) => (
              <span key={p} className="flex items-center gap-2">
                {i > 0 && p - pages[i - 1] > 1 && <span aria-hidden>…</span>}
                <Link href={pageLink(p)} aria-current={p === data.page ? "page" : undefined} className={`grid h-9 w-9 place-items-center rounded-full ${p === data.page ? "bg-gold-gradient font-bold text-navy" : "border border-gold/30"}`}>
                  {p}
                </Link>
              </span>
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
