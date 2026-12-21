"use client";

import Link from "next/link";
import type { Dict } from "@/lib/dict";
import { href, type Lang } from "@/lib/i18n";
import { useCart } from "./CartProvider";
import Price from "./Price";

export default function CartView({ lang, t }: { lang: Lang; t: Dict }) {
  const { items, ready, subtotal, remove, setQty } = useCart();
  const path = (u: string, slug: string) => (u === "ofeir" ? `/ofeir-legacy/produit/${slug}` : `/produit/${slug}`);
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
  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_340px]">
      <ul className="divide-y divide-gold/20">
        {items.map((i) => (
          <li key={`${i.id}-${i.size}`} className="flex gap-4 py-5">
            <Link href={href(lang, path(i.universe, i.slug))} className="h-28 w-24 shrink-0 overflow-hidden rounded-lg bg-ivory ring-1 ring-gold/20">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={i.image ?? "/demo/placeholder.svg"} alt={i.name} className="h-full w-full object-cover" />
            </Link>
            <div className="flex flex-1 flex-col">
              <Link href={href(lang, path(i.universe, i.slug))} className="font-medium hover:underline">
                {i.name}
              </Link>
              <p className="text-xs text-navy/60">
                {i.sku}
                {i.size ? ` · ${t.product.size} ${i.size}` : ""}
              </p>
              <div className="mt-auto flex items-center justify-between gap-3 pt-2">
                {i.max > 1 ? (
                  <label className="flex items-center gap-2 text-sm">
                    {t.cart.qty}
                    <input type="number" min={1} max={i.max} value={i.qty} onChange={(e) => setQty(i.id, i.size, Number(e.target.value))} className="w-16 rounded border border-gold/40 px-2 py-1" />
                  </label>
                ) : (
                  <span className="text-xs text-gold-deep">{t.product.uniquePiece}</span>
                )}
                <button onClick={() => remove(i.id, i.size)} className="text-xs text-navy/60 underline">
                  {t.cart.remove}
                </button>
              </div>
            </div>
            <Price amount={i.price * i.qty} lang={lang} size="sm" className="flex-col items-end" />
          </li>
        ))}
      </ul>
      <aside className="h-fit rounded-xl bg-ivory p-6 ring-1 ring-gold/25">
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
        <Link href={href(lang, "/commande")} className="bg-gold-gradient mt-6 block rounded-full py-3.5 text-center text-sm font-bold uppercase tracking-wider text-navy">
          {t.cart.checkout}
        </Link>
        <Link href={href(lang, "/boutique")} className="mt-3 block text-center text-xs underline">
          {t.cart.continue}
        </Link>
        <p className="mt-4 text-xs text-navy/60">✦ {t.product.paymentInfo}</p>
      </aside>
    </div>
  );
}
