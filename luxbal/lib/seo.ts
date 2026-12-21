import type { Metadata } from "next";
import { LANGS, SITE_URL, type Lang } from "./i18n";

/** Métadonnées communes : canonique + hreflang (fr / en / ar / x-default). */
export function pageMeta(lang: Lang, path: string, title: string, description: string, extra: Metadata = {}): Metadata {
  const languages = Object.fromEntries(LANGS.map((l) => [l, `${SITE_URL}/${l}${path}`]));
  return {
    title,
    description,
    alternates: { canonical: `${SITE_URL}/${lang}${path}`, languages: { ...languages, "x-default": `${SITE_URL}/fr${path}` } },
    openGraph: {
      title,
      description,
      url: `${SITE_URL}/${lang}${path}`,
      siteName: "LUX BAL",
      locale: lang === "ar" ? "ar_MA" : lang === "en" ? "en_GB" : "fr_MA",
      type: "website",
      images: [{ url: `${SITE_URL}/brand/carte-recto.jpg` }],
    },
    ...extra,
  };
}

export function jsonLd(data: unknown) {
  return { __html: JSON.stringify(data).replace(/</g, "\\u003c") };
}
