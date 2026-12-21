import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import Catalog from "@/components/shop/Catalog";
import { getDict } from "@/lib/dict";
import { isLang } from "@/lib/i18n";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[lang]/recherche">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  return pageMeta(lang, "/recherche", getDict(lang).catalog.searchTitle, "", { robots: { index: false, follow: true } });
}

export default async function SearchPage({ params, searchParams }: PageProps<"/[lang]/recherche">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = getDict(lang);
  const sp = await searchParams;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q)?.trim() ?? "";
  return (
    <>
      <PageHeader title={t.catalog.searchTitle} intro={q ? `${t.catalog.searchFor} « ${q} »` : undefined}>
        <form action="" className="mb-2 flex max-w-xl gap-2" role="search">
          <input name="q" defaultValue={q} placeholder={t.nav.searchPlaceholder} aria-label={t.nav.search} className="flex-1 rounded-full border border-gold/40 bg-white/5 px-4 py-2 text-sm text-ivory" />
          <button className="bg-gold-gradient rounded-full px-5 text-xs font-bold uppercase text-navy">{t.nav.search}</button>
        </form>
      </PageHeader>
      <div className="mx-auto max-w-7xl px-6 py-10">
        <Catalog lang={lang} t={t} path="/recherche" preset={q ? { q } : {}} searchParams={sp} />
      </div>
    </>
  );
}
