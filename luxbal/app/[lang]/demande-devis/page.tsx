import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import PageHeader from "@/components/PageHeader";
import QuoteListView from "@/components/shop/QuoteListView";
import { getDict } from "@/lib/dict";
import { isLang } from "@/lib/i18n";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[lang]/demande-devis">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  return pageMeta(lang, "/demande-devis", getDict(lang).quoteList.title, getDict(lang).quoteList.intro, { robots: { index: false, follow: false } });
}

export default async function Page({ params }: PageProps<"/[lang]/demande-devis">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = getDict(lang);

  return (
    <>
      <PageHeader title={t.quoteList.title} intro={t.quoteList.intro} />
      <div className="mx-auto max-w-7xl px-6 py-10">
        <Suspense fallback={<p>{t.common.loading}</p>}>
          <QuoteListView lang={lang} t={t} />
        </Suspense>
      </div>
    </>
  );
}
