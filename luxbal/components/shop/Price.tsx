"use client";

import type { Dict } from "@/lib/dict";
import { formatMoney } from "@/lib/format";
import type { Lang } from "@/lib/i18n";
import type { Product } from "@/lib/types";
import { useCurrency } from "./CurrencyProvider";
import { useProPrice } from "./ProProvider";

interface Props {
  amount: number;
  original?: number | null;
  lang: Lang;
  className?: string;
  size?: "sm" | "md" | "lg";
  /** Unité affichée après le prix, ex. « kg ». */
  unit?: string;
}

/** Prix en MAD + conversion indicative dans la devise choisie. */
export default function Price({ amount, original, lang, className = "", size = "md", unit }: Props) {
  const { convert, current } = useCurrency();
  const conv = convert(amount);
  const big = size === "lg" ? "text-2xl" : size === "sm" ? "text-sm" : "text-base";
  return (
    <span className={`inline-flex flex-wrap items-baseline gap-x-2 ${className}`}>
      <span className={`${big} font-semibold`}>
        {formatMoney(amount, "MAD", lang)}
        {unit && <span className="text-xs font-medium opacity-70"> / {unit}</span>}
      </span>
      {original != null && original > amount && <s className="text-sm opacity-50">{formatMoney(original, "MAD", lang)}</s>}
      {conv != null && current && (
        <span className="text-xs opacity-60" title="≈">
          ≈ {formatMoney(conv, current.code, lang)}
        </span>
      )}
    </span>
  );
}

/** Prix d'une fiche : public par défaut, tarif du client si son compte professionnel est validé. */
export function ProductPrice({ p, lang, t, size = "sm", className = "" }: { p: Product; lang: Lang; t: Dict; size?: "sm" | "lg"; className?: string }) {
  const mine = useProPrice(p.id, p.moq);
  const unit = p.sale_unit === "piece" ? undefined : t.units.one[p.sale_unit];
  const personal = mine?.unit_price != null && mine.source !== "public";
  const amount = mine?.unit_price ?? p.effective_price;

  if (amount == null) return <span className={`text-sm font-semibold ${className}`}>{p.price_mode === "pro" && !mine ? t.offer.proOnly : t.offer.onQuote}</span>;
  return (
    <span className={`flex flex-col ${className}`}>
      {personal && <span className="text-[10px] font-bold uppercase tracking-wider text-gold-deep">{t.offer.yourPrice}</span>}
      {!personal && size === "lg" && p.channels.includes("wholesale") && <span className="text-[11px] uppercase tracking-wider opacity-60">{t.offer.indicative}</span>}
      <Price amount={amount} original={personal ? mine.public_price : p.on_sale ? p.price : null} lang={lang} size={size} unit={unit} />
    </span>
  );
}
