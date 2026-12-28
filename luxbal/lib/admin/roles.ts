import type { Role } from "./types";

export type Area = "dashboard" | "catalog" | "orders" | "content" | "settings" | "team" | "tajer";

/** Rôles autorisés par zone (l'administrateur a tout). Aligné sur requireRole de luxbal-api. */
const AREA_ROLES: Record<Area, Role[]> = {
  dashboard: ["admin", "catalog", "orders", "content"],
  catalog: ["admin", "catalog"],
  orders: ["admin", "orders"],
  content: ["admin", "content"],
  // lecture : content ; écriture : admin uniquement
  settings: ["admin", "content"],
  team: ["admin"],
  tajer: ["admin", "catalog"],
};

export function can(role: Role | undefined, area: Area): boolean {
  if (!role) return false;
  return AREA_ROLES[area].includes(role);
}

export const isStaff = (role: Role | undefined) => !!role && role !== "customer";

export interface NavItem {
  href: string;
  label: string;
  area: Area;
  icon: string;
}

export const NAV: NavItem[] = [
  { href: "/admin", label: "Tableau de bord", area: "dashboard", icon: "dashboard" },
  { href: "/admin/produits", label: "Produits", area: "catalog", icon: "tag" },
  { href: "/admin/categories", label: "Catégories", area: "catalog", icon: "folder" },
  { href: "/admin/collections", label: "Collections & saisons", area: "catalog", icon: "season" },
  { href: "/admin/marques-couleurs", label: "Marques & couleurs", area: "catalog", icon: "palette" },
  { href: "/admin/commandes", label: "Commandes", area: "orders", icon: "cart" },
  { href: "/admin/devis", label: "Devis & demandes", area: "orders", icon: "inbox" },
  { href: "/admin/clients-pro", label: "Clients pro & tarifs", area: "orders", icon: "briefcase" },
  { href: "/admin/livraison", label: "Livraison & devises", area: "orders", icon: "truck" },
  { href: "/admin/contenus", label: "Contenus", area: "content", icon: "doc" },
  { href: "/admin/parametres", label: "Paramètres", area: "settings", icon: "gear" },
  { href: "/admin/equipe", label: "Équipe & clients", area: "team", icon: "users" },
  { href: "/admin/tajer", label: "TAJER", area: "tajer", icon: "sync" },
];
