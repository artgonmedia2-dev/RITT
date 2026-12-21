import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import PageHeader from "@/components/PageHeader";
import TrackView from "@/components/shop/TrackView";
import { getSettings } from "@/lib/api";
import { contactInfo } from "@/lib/contact";
import { getDict } from "@/lib/dict";
import { isLang } from "@/lib/i18n";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[lang]/commande/confirmation">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  return pageMeta(lang, "/commande/confirmation", getDict(lang).checkout.thanks, "", { robots: { index: false, follow: false } });
}

export default async function Page({ params }: PageProps<"/[lang]/commande/confirmation">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = getDict(lang);
  const whatsapp = contactInfo(await getSettings(), lang).whatsapp;
  return (
    <>
      <PageHeader title={t.checkout.thanks} />
      <div className="mx-auto max-w-7xl px-6 py-10">
        <Suspense fallback={<p>{t.common.loading}</p>}>
          <TrackView lang={lang} t={t} whatsapp={whatsapp} />
        </Suspense>
      </div>
    </>
  );
}
