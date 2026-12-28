import type { Dict } from "./dict";
import { LOCALE, type Lang } from "./i18n";

export function formatMoney(amount: number, code = "MAD", lang: Lang = "fr") {
  const n = new Intl.NumberFormat(LOCALE[lang], { maximumFractionDigits: code === "MAD" || code === "XOF" ? 0 : 2 }).format(amount);
  if (code === "MAD") return lang === "ar" ? `${n} درهم` : `${n} MAD`;
  return `${n} ${code}`;
}

/** « 20 kg », « 1 lot », « 12 pièces » */
export function formatQty(qty: number, unit: string, t: Dict, lang: Lang = "fr") {
  const n = new Intl.NumberFormat(LOCALE[lang], { maximumFractionDigits: 3 }).format(qty);
  return `${n} ${(qty > 1 ? t.units.many : t.units.one)[unit] ?? ""}`.trim();
}

/** Même contrôle que l'API : minimum, multiples, stock. Renvoie un message prêt à afficher, ou null. */
export function quantityIssue(p: { sale_unit: string; moq: number; qty_step: number; quantity: number }, qty: number, t: Dict, lang: Lang): string | null {
  const near = (n: number) => Math.abs(n - Math.round(n)) < 1e-6;
  const q = (n: number) => formatQty(n, p.sale_unit, t, lang);
  if (!(qty > 0) || (p.sale_unit !== "kg" && !near(qty)) || qty < p.moq) return `${t.offer.minOrder} : ${q(p.moq)}`;
  if (qty > p.quantity) return `${t.offer.badQty} ${t.offer.max} ${q(p.quantity)}`;
  if (p.qty_step > 0 && !near((qty - p.moq) / p.qty_step) && qty !== p.quantity) return `${t.offer.badQty} ${t.offer.step.toLowerCase()} ${q(p.qty_step)}`;
  return null;
}

export function formatDate(d: string | Date, lang: Lang = "fr", withTime = false) {
  return new Intl.DateTimeFormat(LOCALE[lang], { dateStyle: "long", ...(withTime ? { timeStyle: "short" } : {}) }).format(new Date(d));
}

export const waLink = (phone: string, text: string) => `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
