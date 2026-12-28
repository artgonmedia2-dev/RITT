/**
 * Pages du catalogue qui ne sont pas des catégories. Les rubriques (Homme, Chaussures, Promotions…)
 * viennent de l'administration : voir `resolvePath` dans lib/api.ts.
 */
export const SECTIONS: Record<string, Record<string, string | number | boolean>> = {
  boutique: {},
  "seconde-main": { condition: "used" },
  neuf: { condition: "new" },
};
