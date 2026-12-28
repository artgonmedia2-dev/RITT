import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Breadcrumbs from "@/components/Breadcrumbs";
import PageHeader from "@/components/PageHeader";
import TrackView from "@/components/TrackView";
import Catalog from "@/components/shop/Catalog";
import { getCollections } from "@/lib/api";
import { getDict } from "@/lib/dict";
import { isLang } from "@/lib/i18n";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[lang]/collections/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!isLang(lang)) return {};
  const c = (await getCollections(lang))?.find((x) => x.slug === slug);
  if (!c) return {};
  const t = getDict(lang);
  // Une page saisonnière n'est indexable que si elle propose réellement des articles
  return pageMeta(lang, `/collections/${c.slug}`, c.seo_title || `${t.menu.collections} — ${c.name}`, c.seo_description || c.description, c.product_count === 0 ? { robots: { index: false, follow: true } } : {});
}

export default async function CollectionPage({ params, searchParams }: PageProps<"/[lang]/collections/[slug]">) {
  const { lang, slug } = await params;
  if (!isLang(lang)) notFound();
  const t = getDict(lang);
  const list = await getCollections(lang);
  const c = list?.find((x) => x.slug === slug);
  if (list && !c) notFound();
  return (
    <>
      {c && <TrackView kind="collection" path={c.slug} />}
      <PageHeader title={c?.name ?? t.menu.collections} kicker={c?.featured ? t.menu.featured : t.menu.collections} intro={c?.description} image={c?.image || undefined}>
        <Breadcrumbs lang={lang} items={[{ label: t.common.breadcrumbHome, path: "" }, { label: t.menu.collections, path: "/collections" }, ...(c ? [{ label: c.name }] : [])]} dark />
      </PageHeader>
      <div className="mx-auto max-w-7xl px-6 py-10">
        <Catalog
          lang={lang}
          t={t}
          path={`/collections/${slug}`}
          preset={{ collection: slug, ...(c?.kind === "season" ? { season: slug } : {}) }}
          searchParams={await searchParams}
          empty={
            <div className="py-16 text-center">
              <p className="font-display text-2xl font-bold">{t.menu.emptyTitle}</p>
              <p className="mx-auto mt-2 max-w-md opacity-70">{t.menu.emptyText}</p>
            </div>
          }
        />
      </div>
    </>
  );
}
