import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import Breadcrumbs from "@/components/Breadcrumbs";
import { getProduct, getSettings } from "@/lib/api";
import { contactInfo } from "@/lib/contact";
import type { Dict } from "@/lib/dict";
import { getDict } from "@/lib/dict";
import { SITE_URL, href, type Lang } from "@/lib/i18n";
import { jsonLd, pageMeta } from "@/lib/seo";
import { countryName } from "@/lib/countries";
import { formatQty } from "@/lib/format";
import type { Product } from "@/lib/types";
import Link from "next/link";
import TrackView from "../TrackView";
import AddToCart from "./AddToCart";
import Gallery from "./Gallery";
import { ProductPrice } from "./Price";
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
  p.availability === "in_stock" ? "https://schema.org/InStock" : p.availability === "low" || p.status === "reserved" ? "https://schema.org/LimitedAvailability" : "https://schema.org/SoldOut";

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
    // Un prix réservé aux professionnels ou sur devis ne figure pas dans les données publiques
    ...(p.effective_price != null
      ? { offers: { "@type": "Offer", url, priceCurrency: "MAD", price: p.effective_price, availability: availability(p), seller: { "@type": "Organization", name: "LUX BAL" } } }
      : {}),
  };

  const seasons = p.collections.filter((x) => x.kind === "season").map((x) => x.name);
  const colorNames = p.colors.map((x) => p.color_labels[x]?.label ?? x).join(", ") || p.color;
  const lot = p.sale_unit === "lot";
  const rows: [string, string][] = [
    [t.product.brand, p.brand],
    [t.filters.gender, p.gender ? (t.product.gender[p.gender] ?? "") : ""],
    [t.product.condition, p.condition === "new" ? t.product.new : `${t.product.used}${p.grade ? ` — ${t.product.grade[p.grade]}` : ""}`],
    [t.offer.season, seasons.join(", ")],
    [t.offer.saleUnit, p.sale_unit === "piece" && p.channels.includes("retail") ? "" : t.units.sale[p.sale_unit]],
    [t.offer.minOrder, p.moq > 1 || p.sale_unit !== "piece" ? formatQty(p.moq, p.sale_unit, t, lang) : ""],
    [t.offer.lotContent, p.lot_composition_text],
    [t.offer.lotPieces, lot && p.lot_pieces ? String(p.lot_pieces) : ""],
    [t.offer.lotWeight, lot && p.weight_kg ? formatQty(p.weight_kg, "kg", t, lang) : ""],
    [t.product.color, colorNames],
    [t.product.sizes, p.sizes.join(", ")],
    [t.product.composition, p.composition],
    [t.offer.origin, p.origin ? countryName(p.origin, lang) : ""],
    [t.product.defects, p.defects],
    [t.product.sku, p.sku],
  ].filter(([, v]) => v) as [string, string][];

  const crumbs = [
    { label: t.common.breadcrumbHome, path: "" },
    ...(universe === "ofeir" && !p.trail.some((x) => x.href === "/ofeir-legacy") ? [{ label: t.nav.ofeir, path: "/ofeir-legacy" }] : []),
    ...p.trail.map((x) => ({ label: x.name, path: x.href })),
    { label: p.name },
  ];
  const elsewhere = [...p.categories, ...p.collections.map((x) => ({ name: x.name, href: `/collections/${x.slug}` }))];

  return (
    <div className={dark ? "bg-ink text-ivory" : ""}>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ld)} />
      <TrackView kind="product" path={p.slug} />
      <div className="mx-auto max-w-7xl px-6 py-8">
        <Breadcrumbs lang={lang} items={crumbs} dark={dark} />
        <div className="mt-6 grid gap-10 lg:grid-cols-2">
          <Gallery images={p.images} videos={p.videos} alt={p.name} videoLabel={t.offer.video} />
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
                p.status === "available" && (
                  <span className="opacity-70">
                    {formatQty(p.quantity, p.sale_unit, t, lang)} {t.product.inStock}
                  </span>
                )
              )}
              {p.availability === "low" && <span className="rounded-full bg-red-800 px-2.5 py-1 font-semibold text-white">{t.offer.low}</span>}
            </div>
            <ProductPrice p={p} lang={lang} t={t} size="lg" className="mt-5" />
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
            {elsewhere.length > 0 && (
              <p className="mt-6 text-sm">
                <span className="opacity-60">{t.offer.alsoIn} : </span>
                {elsewhere.map((x, i) => (
                  <span key={x.href}>
                    {i > 0 && " · "}
                    <Link href={href(lang, x.href)} className="underline underline-offset-2">
                      {x.name}
                    </Link>
                  </span>
                ))}
              </p>
            )}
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
