import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ContentPage from "@/components/ContentPage";
import { getFaqs } from "@/lib/api";
import { getDict } from "@/lib/dict";
import { href, isLang } from "@/lib/i18n";
import { jsonLd, pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[lang]/faq">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = getDict(lang);
  return pageMeta(lang, "/faq", t.faqPage.title, t.faqPage.intro);
}

export default async function FaqPage({ params }: PageProps<"/[lang]/faq">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = getDict(lang);
  const faqs = (await getFaqs(lang)) ?? [];
  const ld = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) };
  return (
    <ContentPage lang={lang} t={t} title={t.faqPage.title} body={t.faqPage.intro}>
      {faqs.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ld)} />}
      <div className="mt-8 divide-y divide-gold/20 rounded-xl bg-ivory px-6 ring-1 ring-gold/25">
        {faqs.map((f) => (
          <details key={f.id} className="py-4">
            <summary className="cursor-pointer font-semibold">{f.q}</summary>
            <p className="mt-2 text-sm leading-relaxed text-navy/75">{f.a}</p>
          </details>
        ))}
      </div>
      <p className="mt-8 text-center">
        {t.faqPage.more}{" "}
        <Link href={href(lang, "/contact")} className="font-semibold text-gold-deep underline">
          {t.nav.contact}
        </Link>
      </p>
    </ContentPage>
  );
}
