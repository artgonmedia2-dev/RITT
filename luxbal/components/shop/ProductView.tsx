import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import Breadcrumbs from "@/components/Breadcrumbs";
import { getProduct, getSettings } from "@/lib/api";
import { contactInfo } from "@/lib/contact";
import type { Dict } from "@/lib/dict";
import { getDict } from "@/lib/dict";
import { SITE_URL, href, type Lang } from "@/lib/i18n";
import { jsonLd, pageMeta } from "@/lib/seo";
import type { Product } from "@/lib/types";
import AddToCart from "./AddToCart";
import Gallery from "./Gallery";
import Price from "./Price";
import { ProductGrid, StatusBadge, productPath } from "./ProductCard";

export async function productMetadata(lang: Lang, slug: string): Promise<Metadata> {
  const data = await getProduct(lang, slug);
  if (!data) return {};
  const p = data.product;
  const title = p.seo_title || `${p.name} — ${p.brand}`;
  const desc = p.seo_description || p.description.slice(0, 160);
  const meta = pageMeta(lang, productPath(p), title, desc);
  return { ...meta, openGraph: { ...meta.openGraph, images: p.images.map((i) => ({ url: i.startsWith("http") ? i : `${SITE_URL}${i}` })) } };
}

const availability = (p: Product) =>
  p.status === "available" ? "https://schema.org/InStock" : p.status === "reserved" ? "https://schema.org/LimitedAvailability" : "https://schema.org/SoldOut";

export default async function ProductView({ lang, slug, universe }: { lang: Lang; slug: string; universe: "luxbal" | "ofeir" }) {
  const t: Dict = getDict(lang);
  const [data, settings] = await Promise.all([getProduct(lang, slug), getSettings()]);
  if (!data) notFound();
  const { product: p, similar } = data;
  // Chaque univers a ses propres URL produit
  if (p.universe !== universe) permanentRedirect(href(lang, productPath(p)));
  const dark = universe === "ofeir";
  const url = `${SITE_URL}${href(lang, productPath(p))}`;
  const c = contactInfo(settings, lang);

  const ld = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: p.description,
    sku: p.sku,
    brand: { "@type": "Brand", name: p.brand },
    color: p.color || undefined,
    image: p.images.map((i) => (i.startsWith("http") ? i : `${SITE_URL}${i}`)),
    itemCondition: p.condition === "new" ? "https://schema.org/NewCondition" : "https://schema.org/UsedCondition",
    offers: { "@type": "Offer", url, priceCurrency: "MAD", price: p.effective_price, availability: availability(p), seller: { "@type": "Organization", name: "LUX BAL" } },
  };

  const rows: [string, string][] = [
    [t.product.brand, p.brand],
    [t.product.condition, p.condition === "new" ? t.product.new : `${t.product.used}${p.grade ? ` — ${t.product.grade[p.grade]}` : ""}`],
    [t.product.color, p.color],
    [t.product.sizes, p.sizes.join(", ")],
    [t.product.composition, p.composition],
    [t.product.defects, p.defects],
    [t.product.sku, p.sku],
  ].filter(([, v]) => v) as [string, string][];

  const crumbs = universe === "ofeir"
    ? [{ label: t.common.breadcrumbHome, path: "" }, { label: t.nav.ofeir, path: "/ofeir-legacy" }, { label: p.name }]
    : [
        { label: t.common.breadcrumbHome, path: "" },
        ...(p.category ? [{ label: p.category.name, path: `/boutique?category=${p.category.slug}` }] : []),
        { label: p.name },
      ];

  return (
    <div className={dark ? "bg-ink text-ivory" : ""}>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ld)} />
      <div className="mx-auto max-w-7xl px-6 py-8">
        <Breadcrumbs lang={lang} items={crumbs} dark={dark} />
        <div className="mt-6 grid gap-10 lg:grid-cols-2">
          <Gallery images={p.images} alt={p.name} />
          <div>
            <p className={`text-xs font-semibold uppercase tracking-luxe ${dark ? "text-gold-light" : "text-gold-deep"}`}>{p.brand}</p>
            <h1 className="mt-2 font-display text-3xl font-bold sm:text-4xl">{p.name}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
              <StatusBadge status={p.status} t={t} />
              <span className={`rounded-full border px-2.5 py-1 ${dark ? "border-gold/40" : "border-navy/20"}`}>
                {p.condition === "new" ? t.product.new : t.product.used}
              </span>
              {p.grade && <span className="rounded-full bg-gold/15 px-2.5 py-1 font-semibold text-gold-deep">{t.product.grade[p.grade]}</span>}
              {p.unique_piece ? (
                <span className="rounded-full bg-navy px-2.5 py-1 text-gold-light">{t.product.uniquePiece}</span>
              ) : (
                p.status === "available" && <span className="opacity-70">{p.quantity} {t.product.inStock}</span>
              )}
            </div>
            <Price amount={p.effective_price} original={p.on_sale ? p.price : null} lang={lang} size="lg" className="mt-5" />
            {p.wholesale_price != null && (
              <p className="mt-1 text-sm opacity-75">
                {t.product.wholesaleFrom} {p.wholesale_price} MAD ·{" "}
                <a href={href(lang, universe === "ofeir" ? "/ofeir-legacy#pro" : "/vente-en-gros")} className="underline">
                  {t.nav.wholesale}
                </a>
              </p>
            )}
            <div className="mt-6">
              <AddToCart p={p} lang={lang} t={t} whatsapp={c.whatsapp} url={url} dark={dark} />
            </div>
            <ul className="mt-6 space-y-1.5 text-sm opacity-80">
              <li>✦ {t.product.paymentInfo}</li>
              <li>✦ {t.product.shippingInfo}</li>
              <li>✦ {t.product.returnsInfo}</li>
            </ul>
            {p.description && <p className="mt-6 whitespace-pre-line leading-relaxed">{p.description}</p>}
            <h2 className="mt-8 text-xs font-semibold uppercase tracking-luxe">{t.product.details}</h2>
            <dl className="mt-3 divide-y divide-gold/15 text-sm">
              {rows.map(([k, v]) => (
                <div key={k} className="grid grid-cols-[140px_1fr] gap-3 py-2">
                  <dt className="opacity-60">{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
        {similar.length > 0 && (
          <section className="mt-16">
            <h2 className="mb-6 font-display text-2xl font-bold">{t.product.similar}</h2>
            <ProductGrid items={similar} lang={lang} t={t} dark={dark} />
          </section>
        )}
      </div>
    </div>
  );
}
