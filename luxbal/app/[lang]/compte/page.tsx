import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import PageHeader from "@/components/PageHeader";
import AccountView from "@/components/shop/AccountView";
import { getDict } from "@/lib/dict";
import { isLang } from "@/lib/i18n";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[lang]/compte">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  return pageMeta(lang, "/compte", getDict(lang).nav.account, "", { robots: { index: false, follow: false } });
}

export default async function Page({ params }: PageProps<"/[lang]/compte">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = getDict(lang);

  return (
    <>
      <PageHeader title={t.nav.account} />
      <div className="mx-auto max-w-7xl px-6 py-10">
        <Suspense fallback={<p>{t.common.loading}</p>}>
          <AccountView lang={lang} t={t} />
        </Suspense>
      </div>
    </>
  );
}
