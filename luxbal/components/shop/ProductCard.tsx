import Link from "next/link";
import type { Dict } from "@/lib/dict";
import { formatQty } from "@/lib/format";
import { href, type Lang } from "@/lib/i18n";
import type { Product } from "@/lib/types";
import { ProductPrice } from "./Price";

export const productPath = (p: Pick<Product, "slug" | "universe">) => (p.universe === "ofeir" ? `/ofeir-legacy/produit/${p.slug}` : `/produit/${p.slug}`);

const badge = "rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider";

export function StatusBadge({ status, t }: { status: Product["status"]; t: Dict }) {
  if (status === "available") return null;
  const cls = status === "reserved" ? "bg-gold text-navy" : "bg-ink text-ivory";
  return <span className={`${badge} ${cls}`}>{status === "reserved" ? t.common.reserved : t.common.sold}</span>;
}

export default function ProductCard({ p, lang, t, dark = false }: { p: Product; lang: Lang; t: Dict; dark?: boolean }) {
  const unavailable = p.status !== "available";
  const bulk = p.sale_unit !== "piece" || p.moq > 1;
  const details = [
    p.grade ? t.product.grade[p.grade] : p.condition === "new" ? t.product.new : "",
    p.sale_unit === "lot" && p.lot_pieces ? formatQty(p.lot_pieces, "piece", t, lang) : p.sizes.slice(0, 4).join(" · "),
  ];
  return (
    <article className="group relative flex flex-col">
      <Link href={href(lang, productPath(p))} className={`relative block aspect-[4/5] overflow-hidden rounded-lg ${dark ? "bg-white/5" : "bg-ivory"} ring-1 ring-gold/20`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={p.images[0] ?? "/demo/placeholder.svg"}
          alt={p.name}
          loading="lazy"
          className={`h-full w-full object-cover transition duration-500 group-hover:scale-105 ${unavailable ? "opacity-60 grayscale-[40%]" : ""}`}
        />
        <div className="absolute start-2 top-2 flex flex-wrap gap-1">
          <StatusBadge status={p.status} t={t} />
          {p.on_sale && p.price && p.effective_price != null && p.status === "available" && (
            <span className={`${badge} bg-red-700 text-white`} dir="ltr">
              −{Math.round((1 - p.effective_price / p.price) * 100)} %
            </span>
          )}
          {p.sale_unit !== "piece" && <span className={`${badge} bg-gold text-navy`}>{t.units.sale[p.sale_unit]}</span>}
          {p.condition === "new" && <span className={`${badge} bg-navy text-gold-light`}>{t.product.new}</span>}
        </div>
        {p.availability === "low" && <span className={`${badge} absolute bottom-2 start-2 bg-ivory/95 text-red-800`}>{t.offer.low}</span>}
      </Link>
      <div className="mt-3 flex flex-1 flex-col gap-1">
        <p className={`text-[11px] font-semibold uppercase tracking-wider ${dark ? "text-gold-light/80" : "text-gold-deep"}`}>{p.brand}</p>
        <h3 className="line-clamp-2 text-sm font-medium">
          <Link href={href(lang, productPath(p))} className="after:absolute after:inset-0">
            {p.name}
          </Link>
        </h3>
        <p className={`text-xs ${dark ? "text-ivory/60" : "text-navy/60"}`}>{details.filter(Boolean).join(" — ")}</p>
        <ProductPrice p={p} lang={lang} t={t} className="mt-auto pt-1" />
        {bulk && (
          <p className={`text-[11px] ${dark ? "text-ivory/60" : "text-navy/60"}`}>
            {t.offer.minOrder} : {formatQty(p.moq, p.sale_unit, t, lang)}
          </p>
        )}
      </div>
    </article>
  );
}

export function ProductGrid({ items, lang, t, dark = false }: { items: Product[]; lang: Lang; t: Dict; dark?: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
      {items.map((p) => (
        <ProductCard key={p.id} p={p} lang={lang} t={t} dark={dark} />
      ))}
    </div>
  );
}
