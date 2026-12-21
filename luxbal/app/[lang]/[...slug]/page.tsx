import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Breadcrumbs from "@/components/Breadcrumbs";
import PageHeader from "@/components/PageHeader";
import Catalog from "@/components/shop/Catalog";
import { getDict } from "@/lib/dict";
import { isLang } from "@/lib/i18n";
import { SECTIONS } from "@/lib/sections";
import { pageMeta } from "@/lib/seo";

export function generateStaticParams() {
  return Object.keys(SECTIONS).map((s) => ({ slug: [s] }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/[...slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!isLang(lang) || slug.length !== 1 || !SECTIONS[slug[0]]) return {};
  const [title, desc] = getDict(lang).sections[slug[0]];
  return pageMeta(lang, `/${slug[0]}`, title, desc);
}

export default async function SectionPage({ params, searchParams }: PageProps<"/[lang]/[...slug]">) {
  const { lang, slug } = await params;
  if (!isLang(lang) || slug.length !== 1 || !SECTIONS[slug[0]]) notFound();
  const t = getDict(lang);
  const [title, desc] = t.sections[slug[0]];
  return (
    <>
      <PageHeader title={title} intro={desc}>
        <Breadcrumbs lang={lang} items={[{ label: t.common.breadcrumbHome, path: "" }, { label: title }]} dark />
      </PageHeader>
      <div className="mx-auto max-w-7xl px-6 py-10">
        <Catalog lang={lang} t={t} path={`/${slug[0]}`} preset={SECTIONS[slug[0]]} searchParams={await searchParams} />
      </div>
    </>
  );
}
