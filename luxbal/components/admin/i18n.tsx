"use client";

import { useState } from "react";
import type { I18n, Lang } from "@/lib/admin/types";
import { LANGS } from "@/lib/admin/types";
import { TextArea, TextInput } from "./ui";

export const LANG_LABEL: Record<Lang, string> = { fr: "Français", en: "English", ar: "العربية" };

/** Onglets FR / EN / AR ; le contenu reçoit la langue active. */
export function LangTabs({ children, filled }: { children: (lang: Lang) => React.ReactNode; filled?: (lang: Lang) => boolean }) {
  const [lang, setLang] = useState<Lang>("fr");
  return (
    <div>
      <div className="mb-3 inline-flex rounded-md border border-navy/15 bg-white p-0.5" role="tablist">
        {LANGS.map((l) => (
          <button
            key={l}
            type="button"
            role="tab"
            aria-selected={lang === l}
            onClick={() => setLang(l)}
            className={`flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition ${lang === l ? "bg-navy text-ivory" : "text-navy/70 hover:bg-cream"}`}
          >
            {l.toUpperCase()}
            {filled && <span className={`h-1.5 w-1.5 rounded-full ${filled(l) ? "bg-emerald-500" : "bg-navy/20"}`} title={filled(l) ? "Renseigné" : "Vide"} />}
          </button>
        ))}
      </div>
      <div key={lang} dir={lang === "ar" ? "rtl" : "ltr"} lang={lang}>
        {children(lang)}
      </div>
    </div>
  );
}

export interface I18nFieldDef<K extends string> {
  key: K;
  label: string;
  multiline?: boolean;
  rows?: number;
  max?: number;
  hint?: string;
}

/** Éditeur générique d'un objet i18n {fr:{…}, en:{…}, ar:{…}}. */
export function I18nEditor<K extends string>({ value, onChange, fields }: { value: I18n<K>; onChange: (v: I18n<K>) => void; fields: I18nFieldDef<K>[] }) {
  const set = (lang: Lang, key: K, v: string) => onChange({ ...value, [lang]: { ...(value[lang] ?? {}), [key]: v } });
  const filled = (lang: Lang) => fields.some((f) => (value[lang]?.[f.key] ?? "").trim() !== "");
  return (
    <LangTabs filled={filled}>
      {(lang) => (
        <div className="grid gap-4">
          {fields.map((f) => {
            const v = value[lang]?.[f.key] ?? "";
            const label = `${f.label} (${lang.toUpperCase()})`;
            return f.multiline ? (
              <TextArea key={f.key} label={label} hint={f.hint} value={v} rows={f.rows ?? 5} counter={f.max} dir={lang === "ar" ? "rtl" : "ltr"} onChange={(x) => set(lang, f.key, x)} />
            ) : (
              <TextInput key={f.key} label={label} hint={f.hint} value={v} counter={f.max} dir={lang === "ar" ? "rtl" : "ltr"} onChange={(x) => set(lang, f.key, x)} />
            );
          })}
        </div>
      )}
    </LangTabs>
  );
}

/** Supprime les chaînes vides et les langues vides avant envoi. */
export function cleanI18n<K extends string>(v: I18n<K>): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  for (const l of LANGS) {
    const entries = Object.entries(v[l] ?? {}).filter(([, s]) => typeof s === "string" && s.trim() !== "") as [string, string][];
    if (entries.length) out[l] = Object.fromEntries(entries.map(([k, s]) => [k, s.trim()]));
  }
  return out;
}

export function pickText<K extends string>(v: I18n<K> | undefined, key: K): string {
  return v?.fr?.[key] || v?.en?.[key] || v?.ar?.[key] || "";
}
