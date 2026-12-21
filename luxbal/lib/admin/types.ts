/** Types partagés de l'administration (formes renvoyées par luxbal-api). */

export type Role = "customer" | "admin" | "catalog" | "orders" | "content";
export type StaffRole = Exclude<Role, "customer">;
export type Lang = "fr" | "en" | "ar";
export const LANGS: Lang[] = ["fr", "en", "ar"];

export type I18n<K extends string> = Partial<Record<Lang, Partial<Record<K, string>>>>;

export interface AdminUser {
  id: number;
  email: string;
  name: string;
  phone?: string;
  role: Role;
  created_at?: string;
}

export type Universe = "luxbal" | "ofeir";
export type ProductStatus = "available" | "reserved" | "sold" | "archived";
export type Gender = "homme" | "femme" | "enfant" | "unisexe";
export type Condition = "new" | "used";
export type Grade = "excellent" | "tres_bon" | "bon";

export interface ProductInput {
  sku: string;
  slug?: string;
  universe: Universe;
  category_id: number | null;
  gender: Gender;
  condition: Condition;
  grade: Grade | null;
  brand: string;
  color: string;
  sizes: string[];
  composition: string;
  defects: string;
  price: number;
  promo_price: number | null;
  wholesale_price: number | null;
  quantity: number;
  unique_piece: boolean;
  weight_kg: number;
  status: ProductStatus;
  featured: boolean;
  images: string[];
  i18n: I18n<"name" | "description">;
  seo: I18n<"title" | "description">;
  tajer_id: string | null;
}

export interface Product extends ProductInput {
  id: number;
  slug: string;
  name: string;
  effective_price: number;
  on_sale: boolean;
  reserved_until: string | null;
  category: { slug: string; name: string } | null;
  created_at: string;
  updated_at: string;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  per_page?: number;
  pages?: number;
}

export interface Category {
  id: number;
  slug: string;
  parent_id: number | null;
  universe: Universe;
  name: Partial<Record<Lang, string>>;
  position: number;
}

export type OrderStatus = "new" | "confirmed" | "preparing" | "shipped" | "delivered" | "cancelled";
export type PaymentStatus = "pending" | "to_verify" | "paid" | "cancelled" | "refunded";

export interface OrderItem {
  product_id: number;
  sku: string;
  name: string;
  size: string | null;
  qty: number;
  unit_price: number;
  image?: string;
  slug?: string;
}

export interface HistoryEvent {
  at: string;
  by?: string;
  event: string;
  from?: string;
  to?: string;
}

export interface Order {
  id: number;
  number: string;
  user_id: number | null;
  email: string;
  customer: { name: string; phone: string; address: string; city: string; postal_code?: string; country: string };
  items: OrderItem[];
  subtotal: number;
  shipping: number;
  shipping_to_confirm: boolean;
  total: number;
  currency: string;
  display_currency: string;
  payment_method: string;
  payment_status: PaymentStatus;
  status: OrderStatus;
  payment_reference: string;
  tracking_number: string;
  carrier: string;
  customer_note: string;
  internal_notes: string;
  history: HistoryEvent[];
  lang: string;
  reserved_until: string | null;
  created_at: string;
  updated_at: string;
}

export type QuoteStatus = "received" | "in_progress" | "sent" | "accepted" | "refused" | "closed";
export type QuoteKind = "wholesale" | "export" | "ofeir" | "contact";

export interface Quote {
  id: number;
  number: string;
  kind: QuoteKind;
  name: string;
  company: string;
  phone: string;
  email: string;
  country: string;
  city: string;
  goods_type: string;
  category: string;
  quantity: string;
  frequency: string;
  contact_mode: "whatsapp" | "phone" | "email";
  comment: string;
  status: QuoteStatus;
  internal_notes: string;
  history: HistoryEvent[];
  created_at: string;
}

export interface Stats {
  orders: { status: OrderStatus; payment_status: PaymentStatus; n: number }[];
  revenue: { paid_total: number; month_total: number };
  products: { status: ProductStatus; universe: Universe; n: number }[];
  quotes: { status: QuoteStatus; n: number }[];
  recent_orders: Order[];
  low_stock: { id: number; sku: string; slug: string; quantity: number; i18n: I18n<"name"> }[];
}

export interface ContentPage {
  slug: string;
  i18n: I18n<"title" | "body" | "seo_title" | "seo_description">;
  updated_at?: string;
}

export interface Banner {
  id: number;
  placement: string;
  i18n: I18n<"title" | "subtitle" | "cta">;
  link: string;
  image: string;
  active: boolean;
  position: number;
}

export interface Post {
  id: number;
  slug: string;
  i18n: I18n<"title" | "excerpt" | "body">;
  cover: string;
  tags: string[];
  published: boolean;
  published_at: string | null;
  created_at?: string;
}

export interface Faq {
  id: number;
  topic: string;
  i18n: I18n<"q" | "a">;
  position: number;
  active: boolean;
}

export interface ShippingZone {
  id: number;
  name: string;
  countries: string[];
  base_rate: number;
  per_kg: number;
  free_over: number | null;
  carrier: string;
  delay: string;
  to_confirm: boolean;
  active: boolean;
  position: number;
}

export interface Currency {
  code: string;
  symbol: string;
  rate: number;
  countries: string[];
  active: boolean;
  position: number;
  updated_at?: string;
}

export interface NewsletterSub {
  email: string;
  lang: string;
  created_at: string;
}

export interface SyncLog {
  id: number;
  source: string;
  direction: string;
  status: "success" | "error" | "skipped";
  message: string;
  stats: Record<string, unknown>;
  created_at: string;
}

export interface TajerInfo {
  configured: boolean;
  url: string | null;
  logs: SyncLog[];
}

export interface MediaItem {
  id: number;
  filename: string;
  mime: string;
  alt: string;
  created_at: string;
  url: string;
}

export type Settings = Record<string, unknown>;
