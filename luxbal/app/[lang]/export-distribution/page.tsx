import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ProLanding from "@/components/ProLanding";
import { getDict } from "@/lib/dict";
import { isLang } from "@/lib/i18n";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[lang]/export-distribution">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = getDict(lang);
  return pageMeta(lang, "/export-distribution", t.exportPage.title, t.exportPage.intro);
}

export default async function Page({ params }: PageProps<"/[lang]/export-distribution">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return <ProLanding lang={lang} t={getDict(lang)} kind="export" />;
}
