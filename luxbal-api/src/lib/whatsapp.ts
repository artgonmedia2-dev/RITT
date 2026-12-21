/** Construit un lien wa.me avec un message prérempli. */
export function waLink(phone: string, text: string) {
  return `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
}

export function orderSummary(o: Record<string, any>) {
  const lines = (o.items as any[]).map((i) => `• ${i.name}${i.size ? ` (${i.size})` : ""} × ${i.qty} — ${i.unit_price} MAD`);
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
    q.frequency && `Fréquence : ${q.frequency}`,
    q.comment && `Commentaire : ${q.comment}`,
  ]
    .filter(Boolean)
    .join("\n");
}
