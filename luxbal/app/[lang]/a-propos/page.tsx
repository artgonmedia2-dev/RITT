import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import ContentPage from "@/components/ContentPage";
import { getPage } from "@/lib/api";
import { getDict } from "@/lib/dict";
import { isLang } from "@/lib/i18n";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[lang]/a-propos">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const page = await getPage(lang, "a-propos");
  const t = getDict(lang);
  return pageMeta(lang, "/a-propos", page?.seo_title || page?.title || t.nav.about, page?.seo_description || t.home.heroText);
}

export default async function AboutPage({ params }: PageProps<"/[lang]/a-propos">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = getDict(lang);
  const page = await getPage(lang, "a-propos");
  return (
    <ContentPage lang={lang} t={t} title={page?.title ?? t.nav.about} body={page?.body ?? t.home.heroText}>
      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        <Image src="/brand/carte-recto.jpg" alt="LUX BAL" width={600} height={340} className="rounded-xl shadow-lg" />
        <Image src="/brand/carte-verso.jpg" alt="OFEIR LEGACY" width={600} height={340} className="rounded-xl shadow-lg" />
      </div>
    </ContentPage>
  );
}
