import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ProLanding from "@/components/ProLanding";
import { getDict } from "@/lib/dict";
import { isLang } from "@/lib/i18n";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[lang]/vente-en-gros">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = getDict(lang);
  return pageMeta(lang, "/vente-en-gros", t.wholesale.title, t.wholesale.intro);
}

export default async function Page({ params }: PageProps<"/[lang]/vente-en-gros">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return <ProLanding lang={lang} t={getDict(lang)} kind="wholesale" />;
}
