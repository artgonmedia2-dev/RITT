import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import Breadcrumbs from "@/components/Breadcrumbs";
import QuoteForm from "@/components/QuoteForm";
import Catalog from "@/components/shop/Catalog";
import { ProductGrid } from "@/components/shop/ProductCard";
import SubNav from "@/components/SubNav";
import TrackView from "@/components/TrackView";
import { getProducts, resolvePath } from "@/lib/api";
import { getDict } from "@/lib/dict";
import { isLang } from "@/lib/i18n";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[lang]/ofeir-legacy">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = getDict(lang);
  return pageMeta(lang, "/ofeir-legacy", `${t.ofeir.title} — ${t.ofeir.jeansFirst}`, t.ofeir.text);
}

export default async function OfeirPage({ params, searchParams }: PageProps<"/[lang]/ofeir-legacy">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = getDict(lang);
  const [jeans, rubric] = await Promise.all([getProducts(lang, { category: "ofeir-legacy/jeans-homme", per_page: 4, facets: 0 }), resolvePath(lang, "ofeir-legacy")]);

  return (
    <div className="bg-ink text-ivory">
      <TrackView kind="category" path="ofeir-legacy" />
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 opacity-30" style={{ background: "radial-gradient(circle at 70% 30%, #c9a24a44, transparent 50%)" }} />
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-6 py-16 lg:grid-cols-2 lg:py-24">
          <div>
            <Breadcrumbs lang={lang} items={[{ label: t.common.breadcrumbHome, path: "" }, { label: t.nav.ofeir }]} dark />
            <p className="mt-6 text-xs font-semibold uppercase tracking-luxe text-gold-light">{t.ofeir.kicker}</p>
            <h1 className="text-gold-gradient !px-0 mt-3 font-display text-5xl font-bold tracking-[0.12em] sm:text-6xl">{t.ofeir.title}</h1>
            <p className="mt-5 max-w-xl text-lg text-ivory/75">{t.ofeir.text}</p>
            <div className="mt-8 flex gap-3">
              <a href="#collection" className="bg-gold-gradient rounded-full px-7 py-3.5 text-sm font-bold uppercase tracking-wider text-navy">
                {t.ofeir.collection}
              </a>
              <a href="#pro" className="rounded-full border border-gold px-7 py-3.5 text-sm font-bold uppercase tracking-wider text-gold-light">
                {t.ofeir.pro}
              </a>
            </div>
          </div>
          <Image src="/brand/ofeir-logo.png" alt="OFEIR LEGACY" width={520} height={300} priority className="mx-auto w-full max-w-md object-contain drop-shadow-2xl" />
        </div>
        <div className="gold-rule" />
      </section>

      {jeans && jeans.items.length > 0 && (
        <section className="mx-auto max-w-7xl px-6 py-14">
          <h2 className="mb-8 font-display text-3xl font-bold">{t.ofeir.jeansFirst}</h2>
          <ProductGrid items={jeans.items} lang={lang} t={t} dark />
        </section>
      )}

      <section id="collection" className="mx-auto max-w-7xl scroll-mt-32 px-6 py-14">
        <h2 className="mb-8 font-display text-3xl font-bold">{t.ofeir.collection}</h2>
        {rubric.type === "category" && <SubNav lang={lang} t={t} items={rubric.category.children} dark />}
        <Catalog lang={lang} t={t} path="/ofeir-legacy" preset={{ universe: "ofeir" }} searchParams={await searchParams} dark />
      </section>

      <section id="pro" className="scroll-mt-32 border-t border-gold/20">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 py-14 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <h2 className="font-display text-3xl font-bold">{t.ofeir.pro}</h2>
            <p className="mt-3 text-ivory/75">{t.ofeir.proText}</p>
          </div>
          <QuoteForm t={t} lang={lang} kind="ofeir" />
        </div>
      </section>
    </div>
  );
}
