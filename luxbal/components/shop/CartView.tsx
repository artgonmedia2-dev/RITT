"use client";

import Link from "next/link";
import type { Dict } from "@/lib/dict";
import { formatQty, quantityIssue } from "@/lib/format";
import { href, type Lang } from "@/lib/i18n";
import { lineKey, useCart, type CartItem } from "./CartProvider";
import Price from "./Price";
import { useAccount } from "./ProProvider";
import QtyInput from "./QtyInput";
import { useCartPricing } from "./useCartPricing";

export const itemPath = (i: Pick<CartItem, "universe" | "slug">) => (i.universe === "ofeir" ? `/ofeir-legacy/produit/${i.slug}` : `/produit/${i.slug}`);

export function LineDetails({ i, t }: { i: CartItem; t: Dict }) {
  return (
    <p className="text-xs text-navy/60">
      {[i.sku, i.size && `${t.product.size} ${i.size}`, i.color].filter(Boolean).join(" · ")}
    </p>
  );
}

export default function CartView({ lang, t }: { lang: Lang; t: Dict }) {
  const { items, ready, remove, setQty } = useCart();
  const { pro } = useAccount();
  const { unit, line, subtotal, pricing } = useCartPricing(items);
  if (!ready) return <p className="py-20 text-center">{t.common.loading}</p>;
  if (items.length === 0)
    return (
      <div className="py-20 text-center">
        <p className="text-navy/70">{t.cart.empty}</p>
        <Link href={href(lang, "/nouveautes")} className="bg-gold-gradient mt-6 inline-block rounded-full px-7 py-3 text-sm font-bold uppercase text-navy">
          {t.cart.continue}
        </Link>
      </div>
    );

  const total = (id: number) => items.reduce((s, i) => s + (i.id === id ? i.qty : 0), 0);
  const issue = (i: CartItem) => {
    const p = pricing[i.id];
    if (!p) return null;
    if (p.stock <= 0) return t.cart.unavailable;
    if (!p.orderable) return t.offer.proOnly;
    return quantityIssue({ sale_unit: p.sale_unit, moq: p.moq, qty_step: p.qty_step, quantity: p.stock }, total(i.id), t, lang);
  };
  const blocked = items.some((i) => issue(i));

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_340px]">
      <ul className="divide-y divide-gold/20">
        {items.map((i) => {
          const u = i.unit ?? "piece";
          const price = unit(i);
          const problem = issue(i);
          const src = pricing[i.id]?.source;
          return (
            <li key={lineKey(i)} className="flex gap-4 py-5">
              <Link href={href(lang, itemPath(i))} className="h-28 w-24 shrink-0 overflow-hidden rounded-lg bg-ivory ring-1 ring-gold/20">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={i.image ?? "/demo/placeholder.svg"} alt={i.name} className="h-full w-full object-cover" />
              </Link>
              <div className="flex min-w-0 flex-1 flex-col">
                <Link href={href(lang, itemPath(i))} className="font-medium hover:underline">
                  {i.name}
                </Link>
                <LineDetails i={i} t={t} />
                {(u !== "piece" || i.qty > 1) && price != null && (
                  <p className="mt-0.5 text-xs text-navy/60">
                    <Price amount={price} lang={lang} size="sm" unit={t.units.one[u]} />
                    {src && src !== "public" && src !== "quote" && <span className="ms-2 font-semibold text-gold-deep">{t.offer.sources[src]}</span>}
                  </p>
                )}
                {problem && (
                  <p role="alert" className="mt-1 text-xs font-medium text-red-700">
                    {problem}
                  </p>
                )}
                <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-2">
                  {i.max > 1 || u !== "piece" ? (
                    <QtyInput value={i.qty} min={i.moq ?? 1} step={i.step || 1} max={pro ? pricing[i.id]?.stock : i.max} unit={t.units.one[u]} label={t.cart.qty} onChange={(n) => setQty(lineKey(i), n)} />
                  ) : (
                    <span className="text-xs text-gold-deep">{t.product.uniquePiece}</span>
                  )}
                  <button onClick={() => remove(lineKey(i))} className="text-xs text-navy/60 underline">
                    {t.cart.remove}
                  </button>
                </div>
              </div>
              {price != null ? <Price amount={line(i)} lang={lang} size="sm" className="flex-col items-end" /> : <span className="text-sm">{t.offer.onQuote}</span>}
            </li>
          );
        })}
      </ul>
      <aside className="h-fit rounded-xl bg-ivory p-6 ring-1 ring-gold/25">
        {pro && <p className="bg-gold-gradient mb-4 rounded-full px-3 py-1 text-center text-[11px] font-bold uppercase tracking-wider text-navy">{t.pro.badge}</p>}
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between">
            <dt>{t.cart.subtotal}</dt>
            <dd>
              <Price amount={subtotal} lang={lang} size="sm" />
            </dd>
          </div>
          <div className="flex justify-between text-navy/60">
            <dt>{t.cart.shipping}</dt>
            <dd>{t.cart.shippingNext}</dd>
          </div>
        </dl>
        {blocked ? (
          <span aria-disabled className="mt-6 block rounded-full bg-navy/10 py-3.5 text-center text-sm font-bold uppercase tracking-wider text-navy/50">
            {t.cart.checkout}
          </span>
        ) : (
          <Link href={href(lang, "/commande")} className="bg-gold-gradient mt-6 block rounded-full py-3.5 text-center text-sm font-bold uppercase tracking-wider text-navy">
            {t.cart.checkout}
          </Link>
        )}
        <Link href={href(lang, "/boutique")} className="mt-3 block text-center text-xs underline">
          {t.cart.continue}
        </Link>
        <p className="mt-4 text-xs text-navy/60">✦ {t.product.paymentInfo}</p>
      </aside>
    </div>
  );
}

export const qtyText = (i: CartItem, t: Dict, lang: Lang) => ((i.unit ?? "piece") === "piece" ? `× ${i.qty}` : `· ${formatQty(i.qty, i.unit!, t, lang)}`);
