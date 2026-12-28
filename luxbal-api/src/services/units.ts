import type { Row } from "../db/index.ts";

export const SALE_UNITS = ["piece", "kg", "lot"] as const;
export type SaleUnit = (typeof SALE_UNITS)[number];

const LABEL: Record<SaleUnit, [one: string, many: string]> = { piece: ["pièce", "pièces"], kg: ["kg", "kg"], lot: ["lot", "lots"] };

/** « 20 kg », « 1 lot », « 12 pièces » */
export const qtyLabel = (qty: number, unit: string) => {
  const [one, many] = LABEL[unit as SaleUnit] ?? LABEL.piece;
  return `${String(qty).replace(".", ",")} ${qty > 1 ? many : one}`;
};

const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;
const isInt = (n: number) => near(n, Math.round(n));

/** Poids d'expédition : au kilo, la quantité est déjà un poids. */
export const lineWeight = (p: Row, qty: number) => (p.sale_unit === "kg" ? qty : Number(p.weight_kg) * qty);

/** Pièces et lots se vendent à l'unité entière ; minimum et pas de commande selon la fiche. */
export function quantityError(p: Row, qty: number): string | null {
  const unit = p.sale_unit as string;
  const moq = Number(p.moq);
  const step = Number(p.qty_step);
  if (unit !== "kg" && !isInt(qty)) return "la quantité doit être un nombre entier";
  if (qty < moq - 1e-6) return `commande minimale : ${qtyLabel(moq, unit)}`;
  // Le reliquat de stock peut toujours être commandé en entier
  if (step > 0 && !isInt((qty - moq) / step) && !near(qty, Number(p.quantity))) return `quantité par multiples de ${qtyLabel(step, unit)} à partir de ${qtyLabel(moq, unit)}`;
  return null;
}

/** Les offres réservées aux professionnels ne se commandent pas en ligne sans compte validé. */
export const isRetail = (p: Row) => (p.channels as string[]).includes("retail");
