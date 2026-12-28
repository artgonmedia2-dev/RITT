import type { MetadataRoute } from "next";
import { LANGS, SITE_URL } from "@/lib/i18n";
import { SECTIONS } from "@/lib/sections";

export const revalidate = 3600;

const STATIC = ["", "/ofeir-legacy", "/vente-en-gros", "/export-distribution", "/a-propos", "/contact", "/journal", "/faq", "/collections",
  ...Object.keys(SECTIONS).map((s) => `/${s}`),
  ...["livraison", "retours", "cgv", "mentions-legales", "confidentialite"].map((s) => `/infos/${s}`)];

const entry = (path: string, lastModified?: string | Date, priority = 0.6): MetadataRoute.Sitemap[number] => ({
  url: `${SITE_URL}/fr${path}`,
  lastModified,
  priority,
  alternates: { languages: Object.fromEntries(LANGS.map((l) => [l, `${SITE_URL}/${l}${path}`])) },
});

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let data: { products: { slug: string; universe: string; updated_at: string }[]; posts: { slug: string; updated_at: string }[]; categories: { path?: string; updated_at: string }[]; collections: { slug: string; updated_at: string }[] } | null = null;
  try {
    const res = await fetch(`${(process.env.API_URL ?? "http://localhost:4000").replace(/\/$/, "")}/api/sitemap`, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(8000) });
    if (res.ok) data = await res.json();
  } catch {
    /* API indisponible : sitemap des pages fixes seulement */
  }
  return [
    ...STATIC.map((p) => entry(p, undefined, p === "" ? 1 : 0.7)),
    // Une réponse plus ancienne que le site (déploiements décalés, cache) n'a pas encore d'adresse complète
    ...(data?.categories ?? []).filter((c) => c.path && !STATIC.includes(`/${c.path}`)).map((c) => entry(`/${c.path}`, c.updated_at, c.path!.includes("/") ? 0.6 : 0.8)),
    ...(data?.collections ?? []).map((c) => entry(`/collections/${c.slug}`, c.updated_at, 0.7)),
    ...(data?.products ?? []).map((p) => entry(p.universe === "ofeir" ? `/ofeir-legacy/produit/${p.slug}` : `/produit/${p.slug}`, p.updated_at, 0.8)),
    ...(data?.posts ?? []).map((p) => entry(`/journal/${p.slug}`, p.updated_at, 0.5)),
  ];
}
