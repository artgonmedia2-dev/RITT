import { qtyLabel } from "../services/units.ts";

/** Construit un lien wa.me avec un message prérempli. */
export function waLink(phone: string, text: string) {
  return `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
}

const SALE_MODE: Record<string, string> = { piece: "à la pièce", kg: "au kilo", lot: "par lot", mixed: "mixte" };

const detail = (i: Record<string, any>) => {
  const d = [i.size, i.color].filter(Boolean).join(", ");
  return d ? ` (${d})` : "";
};

export function orderSummary(o: Record<string, any>) {
  const lines = (o.items as any[]).map((i) => `• ${i.name}${detail(i)} × ${i.unit && i.unit !== "piece" ? qtyLabel(i.qty, i.unit) : i.qty} — ${i.unit_price} MAD${i.unit === "kg" ? "/kg" : ""}`);
  return [
    `Bonjour LUX BAL, je confirme ma commande ${o.number}.`,
    ...lines,
    `Total : ${o.total} ${o.currency}`,
    `Nom : ${o.customer?.name ?? ""}`,
    `Ville / pays : ${o.customer?.city ?? ""}, ${o.customer?.country ?? ""}`,
  ].join("\n");
}

export function quoteSummary(q: Record<string, any>) {
  return [
    `Bonjour LUX BAL, demande de devis ${q.number}.`,
    `Nom : ${q.name}${q.company ? ` (${q.company})` : ""}`,
    `Pays / ville : ${q.country} ${q.city}`,
    q.goods_type && `Marchandise : ${q.goods_type}`,
    q.category && `Catégorie : ${q.category}`,
    q.quantity && `Quantité / poids : ${q.quantity}`,
    ...((q.items ?? []) as any[]).map((i) => `• ${i.name} [${i.sku}]${detail(i)} : ${qtyLabel(i.qty, i.unit)}`),
    q.sale_mode && `Mode de vente : ${SALE_MODE[q.sale_mode] ?? q.sale_mode}`,
    q.destination_country && `Destination : ${q.destination_country}`,
    q.frequency && `Fréquence : ${q.frequency}`,
    q.comment && `Commentaire : ${q.comment}`,
  ]
    .filter(Boolean)
    .join("\n");
}
