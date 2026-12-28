import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Breadcrumbs from "@/components/Breadcrumbs";
import { Prose } from "@/components/ContentPage";
import { getPost } from "@/lib/api";
import { getDict } from "@/lib/dict";
import { formatDate } from "@/lib/format";
import { SITE_URL, href, isLang } from "@/lib/i18n";
import { jsonLd, pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[lang]/journal/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!isLang(lang)) return {};
  const p = await getPost(lang, slug);
  if (!p) return {};
  const meta = pageMeta(lang, `/journal/${slug}`, p.title, p.excerpt);
  return { ...meta, openGraph: { ...meta.openGraph, type: "article", publishedTime: p.published_at ?? undefined } };
}

export default async function PostPage({ params }: PageProps<"/[lang]/journal/[slug]">) {
  const { lang, slug } = await params;
  if (!isLang(lang)) notFound();
  const t = getDict(lang);
  const p = await getPost(lang, slug);
  if (!p) notFound();
  const ld = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: p.title,
    description: p.excerpt,
    datePublished: p.published_at,
    inLanguage: lang,
    author: { "@type": "Organization", name: "LUX BAL" },
    publisher: { "@type": "Organization", name: "LUX BAL", logo: { "@type": "ImageObject", url: `${SITE_URL}/brand/luxbal-logo.png` } },
    mainEntityOfPage: `${SITE_URL}${href(lang, `/journal/${slug}`)}`,
  };
  return (
    <article className="mx-auto max-w-3xl px-6 py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ld)} />
      <Breadcrumbs lang={lang} items={[{ label: t.common.breadcrumbHome, path: "" }, { label: t.journal.title, path: "/journal" }, { label: p.title }]} />
      {p.published_at && <p className="mt-8 text-xs text-navy/50">{formatDate(p.published_at, lang)}</p>}
      <h1 className="mt-2 font-display text-4xl font-bold">{p.title}</h1>
      <p className="mt-3 text-lg text-navy/70">{p.excerpt}</p>
      <div className="gold-rule my-8" />
      {p.cover && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={p.cover} alt="" className="mb-8 w-full rounded-xl" />
      )}
      <Prose text={p.body ?? ""} />
      <Link href={href(lang, "/journal")} className="mt-10 inline-block text-sm font-semibold text-gold-deep">
        <span aria-hidden className="inline-block rtl:-scale-x-100">←</span> {t.journal.back}
      </Link>
    </article>
  );
}
