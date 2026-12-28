"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";

/** Formulaire GET des filtres : se soumet automatiquement au changement (fonctionne aussi sans JS). */
export default function FilterForm({ action, children, className }: { action: string; children: ReactNode; className?: string }) {
  const router = useRouter();
  const search = useSearchParams();
  const ref = useRef<HTMLFormElement>(null);

  // Les champs suivent l'adresse (filtre retiré, retour arrière) sans perdre le focus clavier
  useEffect(() => {
    const values = (name: string) => search.getAll(name).flatMap((v) => v.split(","));
    for (const el of ref.current?.elements ?? []) {
      if (el instanceof HTMLSelectElement) el.value = search.get(el.name) ?? el.dataset.default ?? el.value;
      else if (el instanceof HTMLInputElement && el.name) {
        if (el.type === "checkbox") el.checked = values(el.name).includes(el.value);
        else if (el.type === "number" && el !== document.activeElement) el.value = search.get(el.name) ?? "";
      }
    }
  }, [search]);

  const go = (form: HTMLFormElement) => {
    const params = new URLSearchParams();
    for (const [k, v] of new FormData(form).entries()) if (String(v).trim() !== "") params.append(k, String(v));
    params.delete("page");
    // La devise n'a de sens que pour un filtre de prix ; le tri par défaut n'a pas à figurer dans l'adresse
    if (!params.has("min_price") && !params.has("max_price")) params.delete("currency");
    if (params.get("sort") === (params.has("q") ? "relevance" : "new")) params.delete("sort");
    router.push(`${action}${params.size ? `?${params}` : ""}`, { scroll: false });
  };

  return (
    <form
      ref={ref}
      action={action}
      method="get"
      className={className}
      onChange={(e) => {
        const el = e.target as unknown as HTMLInputElement;
        if (el.type !== "number" && el.type !== "search") go(e.currentTarget);
      }}
      onSubmit={(e) => {
        e.preventDefault();
        go(e.currentTarget);
      }}
    >
      {children}
    </form>
  );
}
