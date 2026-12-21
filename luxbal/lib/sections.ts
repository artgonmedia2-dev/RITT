/** Rubriques du catalogue et filtres associés. */
export const SECTIONS: Record<string, Record<string, string | number | boolean>> = {
  boutique: {},
  homme: { gender: "homme" },
  femme: { gender: "femme" },
  enfant: { gender: "enfant" },
  "chaussures-accessoires": { category: "chaussures-accessoires" },
  "seconde-main": { condition: "used" },
  neuf: { condition: "new" },
  nouveautes: { new_days: 30 },
  promotions: { promo: true },
};
