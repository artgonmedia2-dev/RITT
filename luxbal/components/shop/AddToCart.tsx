"use client";

import Arrow from "@/components/Arrow";
import Link from "next/link";
import { useState } from "react";
import type { Dict } from "@/lib/dict";
import { formatMoney, formatQty, quantityIssue } from "@/lib/format";
import { href, type Lang } from "@/lib/i18n";
import type { ProductDetail, Variant } from "@/lib/types";
import { WhatsAppIcon } from "../Icons";
import { useCart, useQuoteList, type CartItem } from "./CartProvider";
import { useAccount, useProPrice } from "./ProProvider";
import QtyInput from "./QtyInput";

/** Au-delà, un visiteur passe par un devis (même plafond que l'API). */
const PUBLIC_MAX = 50;
type Choice = { size: string | null; color: string | null; model: string | null };

export default function AddToCart({ p, lang, t, whatsapp, url, dark = false }: { p: ProductDetail; lang: Lang; t: Dict; whatsapp: string; url: string; dark?: boolean }) {
  const { add, has } = useCart();
  const quote = useQuoteList();
  const { pro } = useAccount();
  const mine = useProPrice(p.id, p.moq);
  const vs = p.variants;
  const uniq = (l: string[]) => [...new Set(l.filter(Boolean))];

  // Avec des variantes, on choisit parmi elles. Sans variantes : seule la taille d'une pièce se choisit
  // (les tailles d'un lot ou d'une vente au kilo décrivent son contenu).
  const options = {
    size: vs.length ? uniq(vs.map((v) => v.size)) : p.sale_unit === "piece" ? p.sizes : [],
    color: vs.length ? uniq(vs.map((v) => v.color)) : [],
    model: vs.length ? uniq(vs.map((v) => v.model)) : [],
  };
  const first = (l: string[]) => (l.length === 1 ? l[0] : null);
  const [choice, setChoice] = useState<Choice>({ size: first(options.size), color: first(options.color), model: first(options.model) });
  const [qty, setQty] = useState(p.moq);
  const [added, setAdded] = useState<"cart" | "quote" | null>(null);
  const [err, setErr] = useState("");

  const fits = (v: Variant, c: Choice) => (["size", "color", "model"] as const).every((k) => !c[k] || v[k] === c[k]);
  const complete = (["size", "color", "model"] as const).every((k) => options[k].length === 0 || choice[k]);
  const variant = vs.length && complete ? vs.find((v) => fits(v, choice)) : undefined;
  const stock = variant ? variant.quantity : p.quantity;

  const retail = p.channels.includes("retail");
  const price = mine?.unit_price ?? p.effective_price;
  const inStock = p.status === "available" && p.quantity > 0;
  const canBuy = inStock && price != null && (retail || pro);
  const canQuote = p.channels.includes("wholesale") || p.channels.includes("export") || price == null;
  const inCart = p.unique_piece && has(p.id) && added !== "cart";
  const maxBuy = pro ? stock : Math.min(stock, PUBLIC_MAX);
  const showQty = !p.unique_piece && (p.quantity > 1 || p.sale_unit !== "piece");

  const pick = (k: keyof Choice, v: string) => {
    setErr("");
    setAdded(null);
    setChoice((c) => {
      const next = { ...c, [k]: v };
      // Une combinaison impossible annule les autres choix plutôt que de bloquer le client
      return vs.length && !vs.some((x) => fits(x, next)) ? { size: null, color: null, model: null, [k]: v } : next;
    });
  };

  const line = (): CartItem => ({
    id: p.id,
    slug: p.slug,
    sku: p.sku,
    name: p.name,
    price,
    image: p.images[0] ?? null,
    size: variant ? variant.size || null : choice.size,
    color: variant ? variant.color || null : null,
    variant_id: variant?.id ?? null,
    qty: p.unique_piece ? 1 : qty,
    max: p.unique_piece ? 1 : maxBuy,
    universe: p.universe,
    unit: p.sale_unit,
    moq: p.moq,
    step: p.qty_step,
  });

  const missing = () =>
    options.size.length && !choice.size ? t.product.chooseSize : options.color.length && !choice.color ? t.offer.chooseColor : options.model.length && !choice.model ? t.offer.chooseModel : "";

  const onAdd = () => {
    const issue = missing() || (vs.length && (!variant || variant.quantity < 1) ? t.offer.unavailable : "") || (p.unique_piece ? "" : quantityIssue({ ...p, quantity: maxBuy }, qty, t, lang)) || "";
    if (issue) return setErr(issue);
    add(line());
    setAdded("cart");
  };
  const onQuote = () => {
    const issue = quantityIssue({ ...p, quantity: Infinity }, qty, t, lang);
    if (issue) return setErr(issue);
    quote.add(line());
    setAdded("quote");
  };

  const waText = `${lang === "ar" ? "مرحباً، أنا مهتم بهذه القطعة" : lang === "en" ? "Hello, I'm interested in this piece" : "Bonjour, je suis intéressé(e) par cette pièce"} : ${p.name} (${p.sku}) ${url}`;
  const swatch = (c: string) => p.color_labels[c]?.hex;

  const selector = (k: keyof Choice, legend: string) =>
    options[k].length > 0 && (
      <fieldset key={k}>
        <legend className="mb-2 text-xs font-semibold uppercase tracking-wider">{legend}</legend>
        <div className="flex flex-wrap gap-2">
          {options[k].map((v) => {
            const left = vs.length ? vs.filter((x) => x[k] === v && fits(x, { ...choice, [k]: v })).reduce((s, x) => s + x.quantity, 0) : 1;
            return (
              <button
                key={v}
                type="button"
                onClick={() => pick(k, v)}
                aria-pressed={choice[k] === v}
                className={`flex min-w-11 items-center justify-center gap-2 rounded border px-3 py-2 text-sm transition ${choice[k] === v ? "border-gold bg-gold text-navy" : dark ? "border-gold/30 hover:border-gold" : "border-navy/20 hover:border-gold"} ${left <= 0 ? "line-through opacity-40" : ""}`}
              >
                {k === "color" && swatch(v) && <span aria-hidden className="h-4 w-4 rounded-full border border-navy/20" style={{ background: swatch(v) }} />}
                {k === "color" ? (p.color_labels[v]?.label ?? v) : v}
              </button>
            );
          })}
        </div>
      </fieldset>
    );

  return (
    <div className="space-y-4">
      {selector("model", t.offer.chooseModel)}
      {selector("color", options.color.length > 1 ? t.offer.chooseColor : t.product.color)}
      {selector("size", options.size.length > 1 ? t.product.chooseSize : t.product.size)}

      {mine && mine.tiers.length > 1 && (
        <div className={`rounded-lg border border-gold/40 p-4 ${dark ? "bg-white/5" : "bg-ivory"}`}>
          <p className="text-xs font-semibold uppercase tracking-wider text-gold-deep">{t.offer.tiers}</p>
          <ul className="mt-2 space-y-1 text-sm">
            {mine.tiers.map((x) => (
              <li key={x.min_qty} className={`flex justify-between gap-4 ${qty >= x.min_qty && !mine.tiers.some((y) => y.min_qty > x.min_qty && qty >= y.min_qty) ? "font-bold" : "opacity-75"}`}>
                <span>
                  {t.offer.from} {formatQty(x.min_qty, p.sale_unit, t, lang)}
                </span>
                <span>
                  {formatMoney(x.unit_price, "MAD", lang)} / {t.units.one[p.sale_unit]}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {inStock && showQty && (canBuy || canQuote) && (
        <div className="flex flex-wrap items-center gap-4">
          <QtyInput value={qty} min={p.moq} step={p.qty_step || 1} max={canQuote ? undefined : maxBuy} unit={t.units.one[p.sale_unit]} label={t.cart.qty} dark={dark} onChange={(n) => { setQty(n); setErr(""); setAdded(null); }} />
          {(p.moq > 1 || p.sale_unit !== "piece") && (
            <span className="text-xs opacity-70">
              {t.offer.minOrder} : {formatQty(p.moq, p.sale_unit, t, lang)}
              {p.qty_step > 1 && ` · ${t.offer.step} ${formatQty(p.qty_step, p.sale_unit, t, lang)}`}
            </span>
          )}
        </div>
      )}
      {err && (
        <p role="alert" className={`text-sm ${dark ? "text-red-300" : "text-red-700"}`}>
          {err}
        </p>
      )}

      {canBuy &&
        (inCart ? (
          <Link href={href(lang, "/panier")} className="block rounded-full border border-gold py-3.5 text-center text-sm font-bold uppercase tracking-wider">
            {t.product.alreadyInCart} <Arrow />
          </Link>
        ) : (
          <button onClick={onAdd} className="bg-gold-gradient w-full rounded-full py-3.5 text-sm font-bold uppercase tracking-wider text-navy shadow-lg shadow-gold/20 transition hover:brightness-105">
            {added === "cart" ? t.product.addedToCart : t.common.addToCart}
          </button>
        ))}
      {added === "cart" && (
        <Link href={href(lang, "/panier")} className="block text-center text-sm underline underline-offset-4">
          {t.cart.title} <Arrow />
        </Link>
      )}

      {inStock && canQuote && (
        <button onClick={onQuote} className={`w-full rounded-full py-3.5 text-sm font-bold uppercase tracking-wider transition ${canBuy ? "border border-gold hover:bg-gold hover:text-navy" : "bg-gold-gradient text-navy shadow-lg shadow-gold/20 hover:brightness-105"}`}>
          {added === "quote" ? "✓ " : ""}
          {t.offer.addToQuote}
        </button>
      )}
      {(added === "quote" || quote.has(p.id)) && (
        <Link href={href(lang, "/demande-devis")} className="block text-center text-sm underline underline-offset-4">
          {t.offer.inQuote} <Arrow />
        </Link>
      )}

      {inStock && !pro && !canBuy && (
        <p className={`rounded-lg p-4 text-sm ${dark ? "bg-white/5" : "bg-ivory ring-1 ring-gold/20"}`}>
          {t.offer.proRequired}{" "}
          <Link href={href(lang, "/compte?pro=1")} className="font-semibold underline underline-offset-2">
            {t.offer.openPro}
          </Link>
        </p>
      )}
      {!inStock && <p className={`rounded-lg p-4 text-sm ${dark ? "bg-white/5" : "bg-ivory"}`}>{p.status === "reserved" ? t.product.reservedHelp : t.product.soldHelp}</p>}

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
