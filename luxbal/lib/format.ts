import { LOCALE, type Lang } from "./i18n";

export function formatMoney(amount: number, code = "MAD", lang: Lang = "fr") {
  const n = new Intl.NumberFormat(LOCALE[lang], { maximumFractionDigits: code === "MAD" || code === "XOF" ? 0 : 2 }).format(amount);
  if (code === "MAD") return lang === "ar" ? `${n} درهم` : `${n} MAD`;
  return `${n} ${code}`;
}

export function formatDate(d: string | Date, lang: Lang = "fr", withTime = false) {
  return new Intl.DateTimeFormat(LOCALE[lang], { dateStyle: "long", ...(withTime ? { timeStyle: "short" } : {}) }).format(new Date(d));
}

export const waLink = (phone: string, text: string) => `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
