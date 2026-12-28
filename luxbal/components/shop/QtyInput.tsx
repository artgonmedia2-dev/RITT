"use client";

import { useState } from "react";

/** Quantité dans l'unité de vente. La saisie reste libre pendant la frappe, puis est validée en sortie de champ. */
export default function QtyInput({ value, min, step, max, unit, label, onChange, dark = false }: { value: number; min: number; step: number; max?: number; unit: string; label: string; onChange: (n: number) => void; dark?: boolean }) {
  const [draft, setDraft] = useState<string | null>(null);
  const bump = (d: number) => {
    setDraft(null);
    const n = Math.round((value + d * step) * 1000) / 1000;
    if (n >= min && (max == null || n <= max)) onChange(n);
  };
  const commit = () => {
    const n = Number(draft?.replace(",", "."));
    if (draft != null && Number.isFinite(n) && n > 0) onChange(n);
    setDraft(null);
  };
  const btn = "grid h-10 w-10 place-items-center text-lg leading-none disabled:opacity-30";
  return (
    <span className={`inline-flex items-center rounded-full border ${dark ? "border-gold/40" : "border-gold/50 bg-white"}`}>
      <button type="button" className={btn} onClick={() => bump(-1)} disabled={value - step < min} aria-label={`${label} −`}>
        −
      </button>
      <input
        inputMode="decimal"
        aria-label={label}
        value={draft ?? String(value)}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit();
          }
        }}
        className="w-14 bg-transparent text-center text-sm font-semibold focus:outline-none"
      />
      <span className="text-xs opacity-60">{unit}</span>
      <button type="button" className={btn} onClick={() => bump(1)} disabled={max != null && value + step > max} aria-label={`${label} +`}>
        +
      </button>
    </span>
  );
}
