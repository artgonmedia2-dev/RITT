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
  price: number;
  promo_price: number | null;
  wholesale_price: number | null;
  effective_price: number;
  on_sale: boolean;
  quantity: number;
  unique_piece: boolean;
  status: "available" | "reserved" | "sold" | "archived";
  featured: boolean;
  images: string[];
  name: string;
  description: string;
  seo_title: string;
  seo_description: string;
  category: { slug: string; name: string } | null;
  created_at: string;
  updated_at: string;
}

export interface Facet {
  value: string;
  count: number;
}

export interface ProductList {
  items: Product[];
  total: number;
  page: number;
  per_page: number;
  pages: number;
  facets: null | { brand: Facet[]; color: Facet[]; gender: Facet[]; condition: Facet[]; size: Facet[]; price: { min: number; max: number } };
}

export interface Category {
  id: number;
  slug: string;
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
  items: { product_id: number; sku: string; slug: string; name: string; size: string | null; qty: number; unit_price: number; image: string | null }[];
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
