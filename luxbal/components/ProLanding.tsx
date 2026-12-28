import Breadcrumbs from "@/components/Breadcrumbs";
import PageHeader from "@/components/PageHeader";
import ProNotice from "@/components/ProNotice";
import QuoteForm from "@/components/QuoteForm";
import SubNav from "@/components/SubNav";
import { ProductGrid } from "@/components/shop/ProductCard";
import { getFaqs, getProducts, getSettings, resolvePath } from "@/lib/api";
import type { Dict } from "@/lib/dict";
import type { Lang } from "@/lib/i18n";
import { jsonLd } from "@/lib/seo";

/** Pages professionnelles : vente en gros / export & distribution. */
export default async function ProLanding({ lang, t, kind }: { lang: Lang; t: Dict; kind: "wholesale" | "export" }) {
  const c = kind === "wholesale" ? t.wholesale : t.exportPage;
  const [settings, faqs, offers, rubric] = await Promise.all([
    getSettings(),
    getFaqs(lang, kind === "wholesale" ? "gros" : "livraison"),
    getProducts(lang, { channel: kind, per_page: 4, facets: 0 }),
    resolvePath(lang, "professionnels"),
  ]);
  const links = rubric.type === "category" ? rubric.category.children.filter((x) => !x.link) : [];
  const minKg = settings?.wholesale_min_kg ?? 20;
  const faqLd = faqs?.length
    ? { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }
    : null;
  return (
    <>
      {faqLd && <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(faqLd)} />}
      <PageHeader kicker={c.kicker} title={c.title} intro={c.intro}>
        <Breadcrumbs lang={lang} items={[{ label: t.common.breadcrumbHome, path: "" }, { label: c.title }]} dark />
      </PageHeader>
      <section className="mx-auto max-w-7xl px-6 py-12">
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {c.points.map(([title, text]) => (
            <li key={title} className="rounded-xl bg-ivory p-6 ring-1 ring-gold/25">
              <p className="font-display text-xl font-bold text-gold-deep">{title.replace("20", String(minKg))}</p>
              <p className="mt-2 text-sm text-navy/70">{text}</p>
            </li>
          ))}
        </ul>
      </section>
      <section className="mx-auto max-w-7xl px-6 pb-12">
        <ProNotice lang={lang} t={t} />
        <SubNav lang={lang} t={t} items={links} dark={false} />
        {offers && offers.items.length > 0 && <ProductGrid items={offers.items} lang={lang} t={t} />}
      </section>
      <section className="mx-auto grid max-w-7xl gap-10 px-6 pb-16 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <h2 className="mb-5 font-display text-2xl font-bold">{c.formTitle}</h2>
          <QuoteForm t={t} lang={lang} kind={kind} minKg={kind === "wholesale" ? minKg : undefined} />
        </div>
        {faqs && faqs.length > 0 && (
          <aside>
            <h2 className="mb-5 font-display text-2xl font-bold">{t.home.faq}</h2>
            <div className="divide-y divide-gold/20">
              {faqs.map((f) => (
                <details key={f.id} className="py-3">
                  <summary className="cursor-pointer font-semibold">{f.q}</summary>
                  <p className="mt-2 text-sm text-navy/75">{f.a}</p>
                </details>
              ))}
            </div>
          </aside>
        )}
      </section>
    </>
  );
}
