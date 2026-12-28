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
export type ProductStatus = "draft" | "available" | "reserved" | "sold" | "archived";
export type Gender = "homme" | "femme" | "garcon" | "fille" | "enfant" | "unisexe";
export type SaleUnit = "piece" | "kg" | "lot";
export type Channel = "retail" | "wholesale" | "export";
export type PriceMode = "public" | "pro" | "quote";
export type LotKind = "category" | "mixed";
export type L3 = Partial<Record<Lang, string>>;

export interface Variant {
  id?: number;
  size: string;
  color: string;
  model: string;
  sku: string;
  quantity: number;
}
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
  colors: string[];
  sizes: string[];
  composition: string;
  defects: string;
  origin: string;
  sale_unit: SaleUnit;
  channels: Channel[];
  price: number;
  price_mode: PriceMode;
  promo_price: number | null;
  wholesale_price: number | null;
  wholesale_moq: number;
  export_price: number | null;
  quantity: number;
  moq: number;
  qty_step: number;
  low_stock: number;
  unique_piece: boolean;
  weight_kg: number;
  lot_kind: LotKind | null;
  lot_pieces: number | null;
  lot_composition: L3;
  category_ids: number[];
  collection_ids: number[];
  variants: Variant[];
  status: ProductStatus;
  featured: boolean;
  images: string[];
  videos: string[];
  i18n: I18n<"name" | "description">;
  seo: I18n<"title" | "description">;
  tajer_id: string | null;
}

export interface Product extends ProductInput {
  id: number;
  slug: string;
  name: string;
  color: string;
  availability: "in_stock" | "low" | "out";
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

export type FilterKey = "category" | "gender" | "season" | "condition" | "grade" | "size" | "brand" | "color" | "price" | "availability" | "sale_unit" | "origin";

/** Contenu automatique d'une catégorie (« Nouveautés », « Promotions », offres professionnelles…). */
export interface CategoryRule {
  gender?: Gender[];
  condition?: Condition[];
  sale_unit?: SaleUnit[];
  lot_kind?: LotKind;
  channel?: Channel;
  universe?: Universe;
  promo?: boolean;
  new_days?: number;
  latest?: number;
  categories?: string[];
  in_collection?: boolean;
}

export interface Category {
  id: number;
  slug: string;
  path: string;
  parent_id: number | null;
  universe: Universe;
  name: L3;
  description: L3;
  seo: I18n<"title" | "description">;
  image: string;
  filters: FilterKey[] | null;
  rule: CategoryRule;
  link: string;
  active: boolean;
  in_menu: boolean;
  position: number;
  /** Calculés par l'API : liste déjà rangée, chaque rubrique suivie de ses sous-rubriques. */
  depth: number;
  visible: boolean;
  product_count: number;
  linked_count: number;
  children_count: number;
}

export interface Collection {
  id: number;
  slug: string;
  kind: "season" | "custom";
  name: L3;
  description: L3;
  seo: I18n<"title" | "description">;
  image: string;
  active: boolean;
  in_menu: boolean;
  featured: boolean;
  auto_feature: boolean;
  period_start: string;
  period_end: string;
  position: number;
  linked_count: number;
  featured_now: boolean;
}

export interface Attribute {
  id: number;
  type: "brand" | "color";
  value: string;
  name: L3;
  hex: string;
  position: number;
  linked_count: number;
}

export interface Company {
  name?: string;
  tax_id?: string;
  activity?: string;
  country?: string;
  city?: string;
  message?: string;
  [k: string]: string | undefined;
}

export type ProStatus = "none" | "pending" | "approved" | "refused";

export interface Customer {
  id: number;
  email: string;
  name: string;
  phone: string;
  pro_status: ProStatus;
  company: Company | null;
  group_id: number | null;
  group_name: string | null;
  pro_note: string;
  created_at: string;
  rules_count: number;
  orders_count: number;
}

export interface CustomerGroup {
  id: number;
  name: string;
  kind: "wholesale" | "export";
  discount_percent: number;
  note: string;
  position: number;
}

export interface PriceRule {
  id: number;
  user_id: number | null;
  group_id: number | null;
  product_id: number | null;
  category_id: number | null;
  min_qty: number;
  price: number | null;
  discount_percent: number | null;
  starts_on: string | null;
  ends_on: string | null;
  active: boolean;
  note: string;
  user_name: string | null;
  user_email: string | null;
  company_name: string | null;
  group_name: string | null;
  product_sku: string | null;
  product_name: string | null;
  sale_unit: SaleUnit | null;
  category_path: string | null;
}

export type PriceLevel = "contract" | "group" | "volume";

export interface PricePreview {
  id: number;
  sku: string;
  name: string;
  sale_unit: SaleUnit;
  public_price: number | null;
  tiers: { min_qty: number; unit_price: number | null; source: PriceLevel | "public" | "quote" }[];
}

export interface ViewStats {
  days: number;
  products: { ref: string; name: string; views: number }[];
  categories: { ref: string; name: string; views: number }[];
  collections: { ref: string; name: string; views: number }[];
}

export type OrderStatus = "new" | "confirmed" | "preparing" | "shipped" | "delivered" | "cancelled";
export type PaymentStatus = "pending" | "to_verify" | "paid" | "cancelled" | "refunded";

export interface OrderItem {
  product_id: number;
  sku: string;
  name: string;
  size: string | null;
  color?: string | null;
  model?: string | null;
  unit?: SaleUnit;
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

export interface QuoteItem {
  product_id: number;
  sku: string;
  name: string;
  unit: SaleUnit;
  qty: number;
  size?: string | null;
  color?: string | null;
  offer_price: number | null;
}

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
  user_id: number | null;
  items: QuoteItem[];
  destination_country: string;
  sale_mode: string;
  offer_note: string;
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
  low_stock: { id: number; sku: string; slug: string; quantity: number; sale_unit?: SaleUnit; i18n: I18n<"name"> }[];
  pro_pending?: number;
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
