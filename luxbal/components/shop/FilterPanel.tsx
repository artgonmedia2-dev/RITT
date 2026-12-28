"use client";

import { useState, type ReactNode } from "react";
import { FilterIcon } from "../Icons";

/** Filtres : toujours visibles sur ordinateur, repliés derrière un bouton sur mobile et tablette. */
export function FilterPanel({ label, active, dark, children }: { label: string; active: number; dark: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls="filters"
        onClick={() => setOpen(!open)}
        className={`flex w-full items-center justify-center gap-2 rounded-full border px-4 py-2.5 text-sm font-semibold lg:hidden ${dark ? "border-gold/40" : "border-gold/50 bg-ivory"}`}
      >
        <FilterIcon width={18} height={18} /> {label}
        {active > 0 && <span className="bg-gold-gradient grid h-5 min-w-5 place-items-center rounded-full px-1 text-[11px] font-bold text-navy">{active}</span>}
      </button>
      <div id="filters" className={`${open ? "mt-3" : "hidden"} rounded-lg border p-4 lg:mt-0 lg:block ${dark ? "border-gold/20 bg-white/5" : "border-gold/25 bg-ivory"}`}>
        <p className="hidden text-sm font-semibold uppercase tracking-wider lg:block">{label}</p>
        {children}
      </div>
    </>
  );
}

/** Liste de marques avec recherche ; les cases cochées restent toujours visibles. */
export function SearchableChecks({ name, values, selected, placeholder, empty, dark }: { name: string; values: { value: string; count: number }[]; selected: string[]; placeholder: string; empty: string; dark: boolean }) {
  const [q, setQ] = useState("");
  const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const match = (v: string) => !q || norm(v).includes(norm(q));
  const none = q !== "" && !values.some((v) => match(v.value));
  return (
    <>
      {values.length > 6 && (
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
          placeholder={placeholder}
          aria-label={placeholder}
          className={`mb-2 w-full rounded border px-2 py-1.5 text-sm ${dark ? "border-gold/30 bg-transparent" : "border-gold/40 bg-white"}`}
        />
      )}
      <div className="max-h-52 space-y-1.5 overflow-y-auto pe-1">
        {values.map((v) => (
          <label key={v.value} className={`cursor-pointer items-center gap-2 text-sm ${match(v.value) || selected.includes(v.value) ? "flex" : "hidden"}`}>
            <input type="checkbox" name={name} value={v.value} defaultChecked={selected.includes(v.value)} className="accent-[#c9a24a]" />
            <span className="flex-1">{v.value}</span>
            <span className="text-xs opacity-60">{v.count}</span>
          </label>
        ))}
        {none && <p className="text-xs opacity-60">{empty}</p>}
      </div>
    </>
  );
}
