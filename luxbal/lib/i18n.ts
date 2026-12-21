export const LANGS = ["fr", "en", "ar"] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = "fr";

export const isLang = (v: string): v is Lang => (LANGS as readonly string[]).includes(v);
export const dirOf = (l: Lang) => (l === "ar" ? "rtl" : "ltr");
export const LANG_LABEL: Record<Lang, string> = { fr: "Français", en: "English", ar: "العربية" };
export const LOCALE: Record<Lang, string> = { fr: "fr-FR", en: "en-GB", ar: "ar-MA" };

/** Lien interne préfixé par la langue. */
export const href = (lang: Lang, path = "") => `/${lang}${path === "/" ? "" : path}`;

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.luxbal.com").replace(/\/$/, "");
