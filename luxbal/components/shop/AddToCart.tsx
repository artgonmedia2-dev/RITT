"use client";

import Link from "next/link";
import { useState } from "react";
import type { Dict } from "@/lib/dict";
import { href, type Lang } from "@/lib/i18n";
import type { Product } from "@/lib/types";
import { WhatsAppIcon } from "../Icons";
import { useCart } from "./CartProvider";

export default function AddToCart({ p, lang, t, whatsapp, url, dark = false }: { p: Product; lang: Lang; t: Dict; whatsapp: string; url: string; dark?: boolean }) {
  const { add, has } = useCart();
  const [size, setSize] = useState<string | null>(p.sizes.length === 1 ? p.sizes[0] : null);
  const [added, setAdded] = useState(false);
  const [err, setErr] = useState(false);
  const available = p.status === "available" && p.quantity > 0;
  const inCart = p.unique_piece && has(p.id) && !added;

  const onAdd = () => {
    if (p.sizes.length > 1 && !size) return setErr(true);
    add({
      id: p.id,
      slug: p.slug,
      sku: p.sku,
      name: p.name,
      price: p.effective_price,
      image: p.images[0] ?? null,
      size,
      qty: 1,
      max: p.unique_piece ? 1 : Math.max(1, p.quantity),
      universe: p.universe,
    });
    setAdded(true);
  };

  const waText = `${lang === "ar" ? "مرحباً، أنا مهتم بهذه القطعة" : lang === "en" ? "Hello, I'm interested in this piece" : "Bonjour, je suis intéressé(e) par cette pièce"} : ${p.name} (${p.sku}) ${url}`;

  return (
    <div className="space-y-4">
      {p.sizes.length > 0 && (
        <fieldset>
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wider">{p.sizes.length > 1 ? t.product.chooseSize : t.product.size}</legend>
          <div className="flex flex-wrap gap-2">
            {p.sizes.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setSize(s);
                  setErr(false);
                }}
                aria-pressed={size === s}
                className={`min-w-11 rounded border px-3 py-2 text-sm transition ${size === s ? "border-gold bg-gold text-navy" : dark ? "border-gold/30 hover:border-gold" : "border-navy/20 hover:border-gold"}`}
              >
                {s}
              </button>
            ))}
          </div>
          {err && <p className="mt-2 text-sm text-red-600">{t.product.chooseSize}</p>}
        </fieldset>
      )}

      {available ? (
        inCart ? (
          <Link href={href(lang, "/panier")} className="block rounded-full border border-gold py-3.5 text-center text-sm font-bold uppercase tracking-wider">
            {t.product.alreadyInCart} →
          </Link>
        ) : (
          <button onClick={onAdd} className="bg-gold-gradient w-full rounded-full py-3.5 text-sm font-bold uppercase tracking-wider text-navy shadow-lg shadow-gold/20 transition hover:brightness-105">
            {added ? t.product.addedToCart : t.common.addToCart}
          </button>
        )
      ) : (
        <p className={`rounded-lg p-4 text-sm ${dark ? "bg-white/5" : "bg-ivory"}`}>{p.status === "reserved" ? t.product.reservedHelp : t.product.soldHelp}</p>
      )}
      {added && (
        <Link href={href(lang, "/panier")} className="block text-center text-sm underline underline-offset-4">
          {t.cart.title} →
        </Link>
      )}

      <a
        href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(waText)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="flex w-full items-center justify-center gap-2 rounded-full bg-[#25D366] py-3 text-sm font-semibold text-white"
      >
        <WhatsAppIcon width={18} height={18} /> {t.product.askWhatsapp}
      </a>
    </div>
  );
}
