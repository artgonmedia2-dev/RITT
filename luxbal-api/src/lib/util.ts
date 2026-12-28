import { randomBytes } from "node:crypto";

export const LANGS = ["fr", "en", "ar"] as const;
export type Lang = (typeof LANGS)[number];

export function slugify(s: string) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** Numéro lisible : PREFIX-AAAAMMJJ-XXXXXX. Il sert de preuve pour retrouver une commande : il ne doit pas se deviner. */
export function makeNumber(prefix: string, d = new Date()) {
  const date = d.toISOString().slice(0, 10).replace(/-/g, "");
  const rand = randomBytes(3).toString("hex").toUpperCase();
  return `${prefix}-${date}-${rand}`;
}

export const token = (n = 24) => randomBytes(n).toString("hex");

export const num = (v: unknown) => (v == null ? null : Number(v));

/** Convertit les colonnes NUMERIC (renvoyées en texte par pg) en nombres. */
export function numeric<T extends Record<string, any>>(row: T, keys: string[]): T {
  const out: Record<string, any> = { ...row };
  for (const k of keys) if (k in out && out[k] != null) out[k] = Number(out[k]);
  return out as T;
}

export const round2 = (n: number) => Math.round(n * 100) / 100;
