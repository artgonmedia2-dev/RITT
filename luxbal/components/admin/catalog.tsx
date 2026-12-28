"use client";

import { useMemo, useState } from "react";
import type { Category, Collection, I18n, L3, Lang } from "@/lib/admin/types";
import { LANGS } from "@/lib/admin/types";
import { useResource } from "./hooks";
import { LANG_LABEL } from "./i18n";
import { Badge, FormGrid, type Option, TextInput } from "./ui";

/** Trois champs côte à côte : français (obligatoire), anglais, arabe. */
export function L3Fields({ label, value, onChange, max = 80 }: { label: string; value: L3; onChange: (v: L3) => void; max?: number }) {
  return (
    <FormGrid cols={3}>
      {LANGS.map((l) => (
        <TextInput
          key={l}
          label={`${label} — ${LANG_LABEL[l]}${l === "fr" ? " *" : ""}`}
          value={value[l] ?? ""}
          onChange={(v) => onChange({ ...value, [l]: v })}
          dir={l === "ar" ? "rtl" : "ltr"}
          lang={l}
          maxLength={max}
        />
      ))}
    </FormGrid>
  );
}

/** Retire les langues vides. */
export function cleanL3(v: L3): L3 {
  return Object.fromEntries(LANGS.flatMap((l) => (v[l]?.trim() ? [[l, v[l]!.trim()]] : [])));
}

/** Description et référencement se saisissent ensemble, langue par langue. */
export type Texts = I18n<"description" | "seo_title" | "seo_description">;
export const toTexts = (description: L3, seo: I18n<"title" | "description">): Texts =>
  Object.fromEntries(LANGS.map((l) => [l, { description: description?.[l] ?? "", seo_title: seo?.[l]?.title ?? "", seo_description: seo?.[l]?.description ?? "" }]));
export function fromTexts(t: Texts): { description: L3; seo: I18n<"title" | "description"> } {
  const pick = (l: Lang, k: "description" | "seo_title" | "seo_description") => t[l]?.[k]?.trim() ?? "";
  const seo: I18n<"title" | "description"> = {};
  for (const l of LANGS) {
    const title = pick(l, "seo_title");
    const description = pick(l, "seo_description");
    if (title || description) seo[l] = { ...(title && { title }), ...(description && { description }) };
  }
  return { description: cleanL3(Object.fromEntries(LANGS.map((l) => [l, pick(l, "description")]))), seo };
}
export const TEXT_FIELDS = [
  { key: "description" as const, label: "Présentation", multiline: true, rows: 3, max: 600, hint: "Affichée en haut de la page." },
  { key: "seo_title" as const, label: "Titre pour Google", max: 70, hint: "Vide = le nom est utilisé." },
  { key: "seo_description" as const, label: "Description pour Google", multiline: true, rows: 2, max: 160 },
];

export const useCategories = () => useResource<Category[]>("/api/admin/categories");
export const useCollections = () => useResource<Collection[]>("/api/admin/collections");

export const nameOf = (x: { name: L3; slug: string }) => x.name.fr || x.slug;

/** Liste déroulante indentée (l'API renvoie déjà les rubriques dans l'ordre du menu). */
export function categoryOptions(cats: Category[] | undefined, keep: (c: Category) => boolean = () => true, value: (c: Category) => string = (c) => String(c.id)): Option[] {
  return (cats ?? []).filter(keep).map((c) => ({ value: value(c), label: `${"\u2003".repeat(c.depth)}${nameOf(c)}${c.active ? "" : " (désactivée)"}` }));
}

/** Choix de plusieurs catégories, avec recherche. */
export function CategoryPicker({ cats, value, onChange, exclude }: { cats: Category[] | undefined; value: number[]; onChange: (v: number[]) => void; exclude?: number }) {
  const [q, setQ] = useState("");
  const trail = useMemo(() => {
    const byId = new Map((cats ?? []).map((c) => [c.id, c]));
    return (c: Category) => {
      const names = [nameOf(c)];
      for (let p = c.parent_id != null ? byId.get(c.parent_id) : undefined; p; p = p.parent_id != null ? byId.get(p.parent_id) : undefined) names.unshift(nameOf(p));
      return names.join(" › ");
    };
  }, [cats]);
  const needle = q.trim().toLowerCase();
  const list = (cats ?? []).filter((c) => c.id !== exclude && !c.link && (!needle || trail(c).toLowerCase().includes(needle)));
  const chosen = (cats ?? []).filter((c) => value.includes(c.id));
  const toggle = (id: number) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);

  return (
    <div className="space-y-2">
      {chosen.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {chosen.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => toggle(c.id)} aria-label={`Retirer ${trail(c)}`}>
                <Badge tone="gold">{trail(c)} ✕</Badge>
              </button>
            </li>
          ))}
        </ul>
      )}
      <TextInput type="search" value={q} onChange={setQ} placeholder="Chercher un rayon…" aria-label="Chercher un rayon" />
      <ul className="max-h-52 overflow-y-auto rounded-md border border-navy/15 bg-white p-2 text-sm">
        {list.map((c) => (
          <li key={c.id} style={{ paddingLeft: needle ? 0 : c.depth * 16 }}>
            <label className="flex cursor-pointer items-center gap-2 rounded px-1 py-1 hover:bg-cream">
              <input type="checkbox" className="h-4 w-4 accent-[#0b1545]" checked={value.includes(c.id)} onChange={() => toggle(c.id)} />
              <span className={c.active ? "" : "text-navy/50"}>{needle ? trail(c) : nameOf(c)}</span>
            </label>
          </li>
        ))}
        {!list.length && <li className="px-1 py-2 text-navy/50">Aucun rayon trouvé.</li>}
      </ul>
    </div>
  );
}

/** Déplace un élément d'un cran dans une liste d'identifiants. */
export function moved(ids: number[], id: number, delta: -1 | 1): number[] | null {
  const i = ids.indexOf(id);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= ids.length) return null;
  const next = [...ids];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

export function MoveButtons({ label, first, last, onMove, disabled }: { label: string; first: boolean; last: boolean; onMove: (d: -1 | 1) => void; disabled?: boolean }) {
  const cls = "rounded px-1.5 py-0.5 text-navy/60 hover:bg-cream hover:text-navy disabled:opacity-25";
  return (
    <span className="inline-flex whitespace-nowrap">
      <button type="button" className={cls} disabled={first || disabled} onClick={() => onMove(-1)} aria-label={`Monter ${label}`}>
        ↑
      </button>
      <button type="button" className={cls} disabled={last || disabled} onClick={() => onMove(1)} aria-label={`Descendre ${label}`}>
        ↓
      </button>
    </span>
  );
}
