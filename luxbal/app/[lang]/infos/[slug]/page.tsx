import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ContentPage from "@/components/ContentPage";
import { getPage } from "@/lib/api";
import { getDict } from "@/lib/dict";
import { isLang } from "@/lib/i18n";
import { pageMeta } from "@/lib/seo";

const SLUGS = ["livraison", "retours", "cgv", "mentions-legales", "confidentialite"];

export function generateStaticParams() {
  return SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/infos/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!isLang(lang)) return {};
  const page = await getPage(lang, slug);
  const title = page?.seo_title || page?.title || getDict(lang).footer.legal[slug] || slug;
  return pageMeta(lang, `/infos/${slug}`, title, page?.seo_description || page?.body?.slice(0, 160) || title);
}

export default async function InfoPage({ params }: PageProps<"/[lang]/infos/[slug]">) {
  const { lang, slug } = await params;
  if (!isLang(lang)) notFound();
  const t = getDict(lang);
  const page = await getPage(lang, slug);
  if (!page && !SLUGS.includes(slug)) notFound();
  return <ContentPage lang={lang} t={t} title={page?.title ?? t.footer.legal[slug] ?? slug} body={page?.body ?? t.common.apiDown} />;
}
