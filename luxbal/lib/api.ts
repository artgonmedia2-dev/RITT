import "server-only";
import type { Category, CategoryPage, Collection, Currency, Faq, Menu, Post, Product, ProductDetail, ProductList, Settings } from "./types";
import type { Lang } from "./i18n";

const API_URL = (process.env.API_URL ?? "http://localhost:4000").replace(/\/$/, "");

/**
 * Lecture côté serveur de l'API Express. Ne lève jamais : en cas d'indisponibilité
 * on renvoie `null` pour que les pages restent affichables (contenu de repli).
 */
export async function apiGet<T>(path: string, revalidate = 60): Promise<T | null> {
  try {
    const res = await fetch(`${API_URL}${path}`, {
      ...(revalidate === 0 ? { cache: "no-store" as const } : { next: { revalidate } }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export const qs = (params: Record<string, string | number | boolean | undefined | null | string[]>) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v == null || v === "" || v === false) continue;
    u.set(k, Array.isArray(v) ? v.join(",") : String(v));
  }
  const s = u.toString();
  return s ? `?${s}` : "";
};

/**
 * Champs ajoutés avec les unités de vente et les collections. Le site et l'API se déploient séparément,
 * et une réponse mise en cache peut dater d'avant : une valeur absente vaut « vente à la pièce, prix public ».
 */
const complete = <T extends Product>(p: T): T => ({
  ...({ sale_unit: "piece", channels: ["retail"], price_mode: "public", moq: 1, qty_step: 1, videos: [], colors: [], origin: "", lot_pieces: null, lot_composition_text: "", availability: p.status === "available" ? "in_stock" : "out" } satisfies Partial<Product>),
  ...p,
});

export const getProducts = async (lang: Lang, params: Record<string, any> = {}): Promise<ProductList | null> => {
  const list = await apiGet<ProductList>(`/api/products${qs({ lang, ...params })}`, 30);
  return list && { ...list, items: list.items.map(complete) };
};

export const getProduct = async (lang: Lang, slug: string) => {
  const data = await apiGet<{ product: ProductDetail; similar: Product[] }>(`/api/products/${encodeURIComponent(slug)}?lang=${lang}`, 0);
  const details: Partial<ProductDetail> = { variants: [], color_labels: {}, trail: [], categories: [], collections: [] };
  return data && { product: { ...details, ...complete(data.product) } as ProductDetail, similar: data.similar.map(complete) };
};

export const getCategories = (lang: Lang, universe?: string) => apiGet<Category[]>(`/api/categories${qs({ lang, universe })}`, 60);
export const getMenu = (lang: Lang) => apiGet<Menu>(`/api/menu?lang=${lang}`, 60);
export const getCollections = (lang: Lang) => apiGet<Collection[]>(`/api/collections?lang=${lang}`, 60);

export type Resolved = { type: "category"; category: CategoryPage } | { type: "redirect"; to: string } | { type: "notFound" } | { type: "down" };

/**
 * À quoi correspond une adresse du site ? Distingue « page inexistante » de « API injoignable »,
 * pour ne jamais répondre 404 sur une rubrique valide pendant une panne.
 */
export async function resolvePath(lang: Lang, path: string): Promise<Resolved> {
  try {
    const res = await fetch(`${API_URL}/api/resolve${qs({ lang, path })}`, { next: { revalidate: 60 }, signal: AbortSignal.timeout(8000) });
    // Une API plus ancienne que le site ignore cette route : ce n'est pas la page qui manque
    if (res.status === 404) return ((await res.json()) as { error?: string }).error === "Route introuvable" ? { type: "down" } : { type: "notFound" };
    if (!res.ok) return { type: "down" };
    return (await res.json()) as Resolved;
  } catch {
    return { type: "down" };
  }
}

export const getCurrencies = () => apiGet<{ currencies: Currency[] }>(`/api/currencies`, 300);
export const getSettings = () => apiGet<Settings>(`/api/settings`, 300);
export const getPosts = (lang: Lang) => apiGet<Post[]>(`/api/posts?lang=${lang}`, 300);
export const getPost = (lang: Lang, slug: string) => apiGet<Post>(`/api/posts/${encodeURIComponent(slug)}?lang=${lang}`, 300);
export const getFaqs = (lang: Lang, topic?: string) => apiGet<Faq[]>(`/api/faqs${qs({ lang, topic })}`, 300);
export const getPage = (lang: Lang, slug: string) =>
  apiGet<{ slug: string; title: string; body: string; seo_title?: string; seo_description?: string }>(`/api/pages/${slug}?lang=${lang}`, 300);
