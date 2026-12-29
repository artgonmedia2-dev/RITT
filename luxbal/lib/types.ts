export type SaleUnit = "piece" | "kg" | "lot";

export interface Variant {
  id: number;
  size: string;
  color: string;
  model: string;
  quantity: number;
}

export interface NamedLink {
  name: string;
  href: string;
}

/** Fiche complète renvoyée par /api/products/:slug */
export interface ProductDetail extends Product {
  variants: Variant[];
  color_labels: Record<string, { label: string; hex: string }>;
  trail: NamedLink[];
  categories: NamedLink[];
  collections: Collection[];
}

export interface Collection {
  id: number;
  slug: string;
  kind: "season" | "custom";
  name: string;
  description: string;
  seo_title: string;
  seo_description: string;
  image: string;
  in_menu: boolean;
  featured: boolean;
  product_count: number;
}

export interface MenuNode {
  id: number;
  label: string;
  href: string;
  image: string;
  universe: string;
  department: boolean;
  children: MenuNode[];
}
export interface Menu {
  items: MenuNode[];
  collections: { slug: string; label: string; href: string; featured: boolean }[];
}

export interface CategoryPage {
  id: number;
  path: string;
  name: string;
  description: string;
  seo_title: string;
  seo_description: string;
  image: string;
  wholesale: boolean;
  product_count: number;
  trail: NamedLink[];
  children: (NamedLink & { product_count: number; link: boolean })[];
}

/** Prix applicable au visiteur (POST /api/pricing). */
export interface Pricing {
  product_id: number;
  qty: number;
  unit_price: number | null;
  source: "contract" | "group" | "volume" | "public" | "quote";
  public_price: number | null;
  tiers: { min_qty: number; unit_price: number; source: string }[];
  sale_unit: SaleUnit;
  moq: number;
  qty_step: number;
  stock: number;
  orderable: boolean;
}

export interface Account {
  id: number;
  email: string;
  name: string;
  phone: string;
  pro_status: "none" | "pending" | "approved" | "refused";
  company: { name?: string; tax_id?: string; activity?: string; country?: string; city?: string; message?: string };
  group_name: string | null;
  /** Absents d'une API plus ancienne. */
  email_verified?: boolean;
  can_verify_email?: boolean;
}

export interface ClientQuote {
  id: number;
  number: string;
  kind: string;
  status: string;
  created_at: string;
  destination_country: string;
  offer_note: string;
  items: { product_id: number; sku: string; name: string; unit: SaleUnit; qty: number; size: string; color: string; offer_price?: number | null }[];
}

export interface Product {
  id: number;
  sku: string;
  slug: string;
  universe: "luxbal" | "ofeir";
  gender: string;
  condition: "new" | "used";
  grade: string | null;
  brand: string;
  color: string;
  sizes: string[];
  composition: string;
  defects: string;
  /** null quand le prix n'est pas public (réservé aux professionnels ou sur devis). */
  price: number | null;
  promo_price: number | null;
  effective_price: number | null;
  on_sale: boolean;
  price_mode: "public" | "pro" | "quote";
  price_hidden: boolean;
  sale_unit: SaleUnit;
  channels: ("retail" | "wholesale" | "export")[];
  moq: number;
  qty_step: number;
  availability: "in_stock" | "low" | "out";
  weight_kg: number;
  lot_pieces: number | null;
  lot_composition_text: string;
  origin: string;
  colors: string[];
  videos: string[];
  /** Quantité dans l'unité de vente : pièces, kilogrammes ou lots. */
  quantity: number;
  unique_piece: boolean;
  status: "available" | "reserved" | "sold" | "archived";
  featured: boolean;
  images: string[];
  name: string;
  description: string;
  seo_title: string;
  seo_description: string;
  category: { slug: string; path: string; name: string } | null;
  created_at: string;
  updated_at: string;
}

export interface Facet {
  value: string;
  count: number;
  label?: string;
  hex?: string;
  group?: string;
}

export interface Facets {
  /** Filtres prévus pour cette rubrique (réglables dans l'administration). */
  filters: string[];
  category: Facet[];
  season: Facet[];
  gender: Facet[];
  condition: Facet[];
  grade: Facet[];
  size: Facet[];
  brand: Facet[];
  color: Facet[];
  sale_unit: Facet[];
  origin: Facet[];
  availability: Facet[];
  price: { min: number | null; max: number | null };
}

export interface ProductList {
  items: Product[];
  total: number;
  page: number;
  per_page: number;
  pages: number;
  facets: Facets | null;
}

export interface Category {
  id: number;
  slug: string;
  path: string;
  href: string;
  image: string;
  parent_id: number | null;
  universe: string;
  label: string;
  product_count: number;
}

export interface Post {
  id: number;
  slug: string;
  cover: string;
  tags: string[];
  published_at: string | null;
  title: string;
  excerpt: string;
  body?: string;
}

export interface Faq {
  id: number;
  topic: string;
  q: string;
  a: string;
}

export interface Phone {
  name: string;
  name_ar: string;
  display: string;
  tel: string;
  wa: string;
}

export interface Settings {
  contact?: {
    phones: Phone[];
    whatsapp: string;
    email: string;
    address: Record<string, string>;
    hours: Record<string, string>;
    map_query: string;
  };
  socials?: { network: "tiktok" | "facebook" | "instagram"; handle: string; url: string }[];
  bank?: Record<string, string>;
  wholesale_min_kg?: number;
  announcement?: Record<string, string>;
}

export interface Currency {
  code: string;
  symbol: string;
  rate: number;
  countries: string[];
}

export interface Order {
  id: number;
  number: string;
  email: string;
  customer: Record<string, string>;
  items: { product_id: number; sku: string; slug: string; name: string; size: string | null; color?: string | null; qty: number; unit?: SaleUnit; unit_price: number; image: string | null }[];
  subtotal: number;
  shipping: number;
  shipping_to_confirm: boolean;
  total: number;
  payment_status: string;
  status: string;
  tracking_number: string;
  carrier: string;
  reserved_until: string | null;
  created_at: string;
  history: { at: string; event: string; to?: string }[];
}
