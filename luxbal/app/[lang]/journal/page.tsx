import Arrow from "@/components/Arrow";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Breadcrumbs from "@/components/Breadcrumbs";
import PageHeader from "@/components/PageHeader";
import { getPosts } from "@/lib/api";
import { getDict } from "@/lib/dict";
import { formatDate } from "@/lib/format";
import { href, isLang } from "@/lib/i18n";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[lang]/journal">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = getDict(lang);
  return pageMeta(lang, "/journal", t.journal.title, t.journal.intro);
}

export default async function JournalPage({ params }: PageProps<"/[lang]/journal">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = getDict(lang);
  const posts = (await getPosts(lang)) ?? [];
  return (
    <>
      <PageHeader title={t.journal.title} intro={t.journal.intro}>
        <Breadcrumbs lang={lang} items={[{ label: t.common.breadcrumbHome, path: "" }, { label: t.journal.title }]} dark />
      </PageHeader>
      <div className="mx-auto grid max-w-7xl gap-6 px-6 py-12 md:grid-cols-2 lg:grid-cols-3">
        {posts.map((p) => (
          <article key={p.id} className="group relative rounded-xl bg-ivory p-6 ring-1 ring-gold/20 transition hover:shadow-lg">
            {p.cover && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.cover} alt="" className="mb-4 aspect-video w-full rounded-lg object-cover" loading="lazy" />
            )}
            {p.published_at && <p className="text-xs text-navy/50">{formatDate(p.published_at, lang)}</p>}
            <h2 className="mt-2 font-display text-xl font-bold group-hover:text-gold-deep">
              <Link href={href(lang, `/journal/${p.slug}`)} className="after:absolute after:inset-0">
                {p.title}
              </Link>
            </h2>
            <p className="mt-2 text-sm text-navy/70">{p.excerpt}</p>
            <p className="mt-4 text-xs font-semibold uppercase text-gold-deep">{t.common.readMore} <Arrow /></p>
          </article>
        ))}
        {posts.length === 0 && <p className="text-navy/60">{t.common.apiDown}</p>}
      </div>
    </>
  );
}
