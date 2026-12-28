import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Breadcrumbs from "@/components/Breadcrumbs";
import CollectionCards from "@/components/CollectionCards";
import PageHeader from "@/components/PageHeader";
import { getCollections } from "@/lib/api";
import { getDict } from "@/lib/dict";
import { isLang } from "@/lib/i18n";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[lang]/collections">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = getDict(lang);
  return pageMeta(lang, "/collections", t.menu.collections, t.menu.collectionsIntro);
}

export default async function CollectionsPage({ params }: PageProps<"/[lang]/collections">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = getDict(lang);
  const list = await getCollections(lang);
  return (
    <>
      <PageHeader title={t.menu.collections} intro={t.menu.collectionsIntro}>
        <Breadcrumbs lang={lang} items={[{ label: t.common.breadcrumbHome, path: "" }, { label: t.menu.collections }]} dark />
      </PageHeader>
      <div className="mx-auto max-w-7xl px-6 py-10">
        {!list ? <p className="py-10 text-center">{t.common.apiDown}</p> : list.length === 0 ? <p className="py-10 text-center">{t.menu.emptyText}</p> : <CollectionCards lang={lang} t={t} items={list} />}
      </div>
    </>
  );
}
