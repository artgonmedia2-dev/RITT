import type { Lang } from "./i18n";

/** Pays proposés au paiement (le Maroc en premier). */
export const COUNTRIES = [
  "MA", "FR", "BE", "ES", "IT", "DE", "NL", "PT", "GB", "CH", "LU",
  "SN", "CI", "ML", "GN", "MR", "BF", "NE", "TG", "BJ", "CM", "GA", "DZ", "TN",
  "AE", "SA", "QA", "KW", "BH", "OM", "US", "CA",
];

export function countryName(code: string, lang: Lang) {
  try {
    return new Intl.DisplayNames([lang], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}
