"use client";

import { formatMoney } from "@/lib/format";
import type { Lang } from "@/lib/i18n";
import { useCurrency } from "./CurrencyProvider";

/** Prix en MAD + conversion indicative dans la devise choisie. */
export default function Price({ amount, original, lang, className = "", size = "md" }: { amount: number; original?: number | null; lang: Lang; className?: string; size?: "sm" | "md" | "lg" }) {
  const { convert, current } = useCurrency();
  const conv = convert(amount);
  const big = size === "lg" ? "text-2xl" : size === "sm" ? "text-sm" : "text-base";
  return (
    <span className={`inline-flex flex-wrap items-baseline gap-x-2 ${className}`}>
      <span className={`${big} font-semibold`}>{formatMoney(amount, "MAD", lang)}</span>
      {original != null && original > amount && <s className="text-sm opacity-50">{formatMoney(original, "MAD", lang)}</s>}
      {conv != null && current && (
        <span className="text-xs opacity-60" title="≈">
          ≈ {formatMoney(conv, current.code, lang)}
        </span>
      )}
    </span>
  );
}
