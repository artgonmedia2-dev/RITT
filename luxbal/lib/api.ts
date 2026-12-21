import "server-only";
import type { Category, Faq, Post, Product, ProductList, Settings } from "./types";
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

export const getProducts = (lang: Lang, params: Record<string, any> = {}) =>
  apiGet<ProductList>(`/api/products${qs({ lang, ...params })}`, 30);

export const getProduct = (lang: Lang, slug: string) =>
  apiGet<{ product: Product; similar: Product[] }>(`/api/products/${encodeURIComponent(slug)}?lang=${lang}`, 0);

export const getCategories = (lang: Lang, universe?: string) => apiGet<Category[]>(`/api/categories${qs({ lang, universe })}`, 300);
export const getSettings = () => apiGet<Settings>(`/api/settings`, 300);
export const getPosts = (lang: Lang) => apiGet<Post[]>(`/api/posts?lang=${lang}`, 300);
export const getPost = (lang: Lang, slug: string) => apiGet<Post>(`/api/posts/${encodeURIComponent(slug)}?lang=${lang}`, 300);
export const getFaqs = (lang: Lang, topic?: string) => apiGet<Faq[]>(`/api/faqs${qs({ lang, topic })}`, 300);
export const getPage = (lang: Lang, slug: string) =>
  apiGet<{ slug: string; title: string; body: string; seo_title?: string; seo_description?: string }>(`/api/pages/${slug}?lang=${lang}`, 300);
