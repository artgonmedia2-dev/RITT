import type {
  Condition,
  Gender,
  Grade,
  OrderStatus,
  PaymentStatus,
  ProductStatus,
  QuoteKind,
  QuoteStatus,
  StaffRole,
  Universe,
} from "./types";

const moneyFmt = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });

/** 1290 → « 1 290 MAD » (espaces normales pour un rendu stable). */
export function money(n: number | null | undefined, currency = "MAD"): string {
  if (n == null || Number.isNaN(n)) return "—";
  return `${moneyFmt.format(n).replace(/[\u202f\u00a0]/g, " ")} ${currency}`;
}

export function num(n: number | null | undefined): string {
  if (n == null) return "—";
  return moneyFmt.format(n).replace(/[\u202f\u00a0]/g, " ");
}

export function dateTime(s: string | null | undefined): string {
  if (!s) return "—";
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function dateOnly(s: string | null | undefined): string {
  if (!s) return "—";
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

/** Lien WhatsApp à partir d'un numéro libre (« +212 6 61… » → wa.me/2126…). */
export function waLink(phone: string, text?: string): string | null {
  let digits = (phone || "").replace(/\D/g, "");
  if (!digits) return null;
  if (digits.startsWith("00")) digits = digits.slice(2);
  // numéro marocain local 06… / 07…
  if (digits.length === 10 && digits.startsWith("0")) digits = `212${digits.slice(1)}`;
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

export type Tone = "neutral" | "gold" | "navy" | "green" | "amber" | "red" | "blue" | "violet";

export interface Label {
  label: string;
  tone: Tone;
}

export const ORDER_STATUS: Record<OrderStatus, Label> = {
  new: { label: "Nouvelle", tone: "blue" },
  confirmed: { label: "Confirmée", tone: "navy" },
  preparing: { label: "En préparation", tone: "violet" },
  shipped: { label: "Expédiée", tone: "gold" },
  delivered: { label: "Livrée", tone: "green" },
  cancelled: { label: "Annulée", tone: "red" },
};

export const PAYMENT_STATUS: Record<PaymentStatus, Label> = {
  pending: { label: "En attente", tone: "neutral" },
  to_verify: { label: "À vérifier", tone: "amber" },
  paid: { label: "Payé", tone: "green" },
  cancelled: { label: "Annulé", tone: "red" },
  refunded: { label: "Remboursé", tone: "violet" },
};

export const QUOTE_STATUS: Record<QuoteStatus, Label> = {
  received: { label: "Reçue", tone: "blue" },
  in_progress: { label: "En cours", tone: "amber" },
  sent: { label: "Devis transmis", tone: "gold" },
  accepted: { label: "Acceptée", tone: "green" },
  refused: { label: "Refusée", tone: "red" },
  closed: { label: "Clôturée", tone: "neutral" },
};

export const QUOTE_KIND: Record<QuoteKind, string> = {
  wholesale: "Gros",
  export: "Export",
  ofeir: "Ofeir",
  contact: "Contact",
};

export const PRODUCT_STATUS: Record<ProductStatus, Label> = {
  available: { label: "Disponible", tone: "green" },
  reserved: { label: "Réservé", tone: "amber" },
  sold: { label: "Vendu", tone: "navy" },
  archived: { label: "Archivé", tone: "neutral" },
};

export const UNIVERSE: Record<Universe, string> = { luxbal: "LUX BAL", ofeir: "Ofeir Legacy" };

export const GENDER: Record<Gender, string> = { homme: "Homme", femme: "Femme", enfant: "Enfant", unisexe: "Unisexe" };

export const CONDITION: Record<Condition, string> = { new: "Neuf", used: "Seconde main" };

export const GRADE: Record<Grade, string> = { excellent: "Excellent", tres_bon: "Très bon", bon: "Bon" };

export const ROLE_LABEL: Record<StaffRole | "customer", string> = {
  admin: "Administrateur",
  catalog: "Catalogue",
  orders: "Commandes",
  content: "Contenus",
  customer: "Client",
};

export const HISTORY_EVENT: Record<string, string> = {
  created: "Commande créée",
  received: "Demande reçue",
  status: "Statut",
  payment: "Paiement",
  payment_declared: "Virement déclaré par le client",
  tracking: "Numéro de suivi",
  reservation_expired: "Réservation expirée (annulation automatique)",
};

export function labelFor(map: Record<string, Label>, key: string): Label {
  return map[key] ?? { label: key, tone: "neutral" };
}

export function entries<K extends string, V>(o: Record<K, V>): [K, V][] {
  return Object.entries(o) as [K, V][];
}
