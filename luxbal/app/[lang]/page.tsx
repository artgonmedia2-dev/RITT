import Arrow from "@/components/Arrow";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BoxesIcon, ShipIcon } from "@/components/Icons";
import CollectionCards from "@/components/CollectionCards";
import { ProductGrid } from "@/components/shop/ProductCard";
import { getCollections, getFaqs, getMenu, getPosts, getProducts } from "@/lib/api";
import { getDict } from "@/lib/dict";
import { formatDate } from "@/lib/format";
import { href, isLang } from "@/lib/i18n";
import { site } from "@/lib/site";

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = getDict(lang);
  const [latest, featured, promos, menu, collections, posts, faqs] = await Promise.all([
    getProducts(lang, { per_page: 8, sort: "new", facets: 0 }),
    getProducts(lang, { per_page: 4, featured: 1, universe: "luxbal", facets: 0 }),
    getProducts(lang, { per_page: 4, promo: 1, facets: 0 }),
    getMenu(lang),
    getCollections(lang),
    getPosts(lang),
    getFaqs(lang),
  ]);

  const section = (title: string, link: string, children: React.ReactNode, cls = "") => (
    <section className={`mx-auto max-w-7xl px-6 py-14 ${cls}`}>
      <div className="mb-8 flex items-end justify-between gap-4">
        <h2 className="font-display text-3xl font-bold">{title}</h2>
        <Link href={href(lang, link)} className="shrink-0 text-xs font-semibold uppercase tracking-wider text-gold-deep hover:underline">
          {t.common.viewAll} <Arrow />
        </Link>
      </div>
      {children}
    </section>
  );

  const departments = (menu?.items ?? []).filter((n) => n.department && n.universe === "luxbal");
  // Collection mise en avant dans l'administration (ou automatiquement selon la saison)
  const seasonal = (collections ?? []).filter((c) => c.product_count > 0);
  const spotlight = seasonal.find((c) => c.featured);
  const seasonItems = spotlight ? await getProducts(lang, { collection: spotlight.slug, per_page: 4, sort: "relevance", facets: 0 }) : null;

  return (
    <>
      {/* Héro */}
      <section className="relative overflow-hidden bg-navy text-ivory">
        <div className="pointer-events-none absolute inset-0 opacity-25" style={{ background: "radial-gradient(circle at 80% 20%, #c9a24a55, transparent 45%), radial-gradient(circle at 10% 90%, #f2d27a33, transparent 40%)" }} />
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-6 py-16 lg:grid-cols-[1.2fr_1fr] lg:py-24">
          <div>
            <p className="text-xs font-semibold uppercase tracking-luxe text-gold-light">{t.home.heroKicker}</p>
            <h1 className="text-gold-gradient !px-0 mt-4 font-display text-5xl font-bold leading-tight sm:text-6xl">{t.home.heroTitle}</h1>
            {lang !== "ar" && (
              <p dir="rtl" lang="ar" className="text-gold-gradient inline-block font-arabic text-3xl">
                {site.tagline.ar}
              </p>
            )}
            <p className="mt-4 max-w-xl text-lg text-ivory/80">{t.home.heroText}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={href(lang, "/nouveautes")} className="bg-gold-gradient rounded-full px-7 py-3.5 text-sm font-bold uppercase tracking-wider text-navy">
                {t.home.shopCta}
              </Link>
              <Link href={href(lang, "/vente-en-gros")} className="rounded-full border border-gold px-7 py-3.5 text-sm font-bold uppercase tracking-wider text-gold-light hover:bg-gold hover:text-navy">
                {t.home.wholesaleCta}
              </Link>
            </div>
          </div>
          <div className="relative mx-auto flex items-center gap-6">
            <Image src="/brand/lb-monogram.png" alt="LUX BAL" width={220} height={220} priority className="h-40 w-40 object-contain drop-shadow-2xl sm:h-56 sm:w-56" />
            <Image src="/brand/ofeir-monogram.png" alt="OFEIR LEGACY" width={180} height={180} className="h-32 w-32 object-contain drop-shadow-2xl sm:h-44 sm:w-44" />
          </div>
        </div>
        <div className="gold-rule" />
      </section>

      {/* Deux univers */}
      <section className="mx-auto max-w-7xl px-6 py-14">
        <h2 className="mb-8 text-center font-display text-3xl font-bold">{t.home.universes}</h2>
        <div className="grid gap-6 md:grid-cols-2">
          <Link href={href(lang, "/boutique")} className="group relative overflow-hidden rounded-2xl bg-ivory p-8 ring-1 ring-gold/30 transition hover:shadow-xl">
            <Image src="/brand/luxbal-logo.png" alt="" width={200} height={80} className="h-16 w-auto object-contain" />
            <h3 className="mt-6 font-display text-2xl font-bold">{t.home.luxbalTitle}</h3>
            <p className="mt-2 text-navy/70">{t.home.luxbalText}</p>
            <span className="mt-6 inline-block text-xs font-bold uppercase tracking-wider text-gold-deep group-hover:underline">{t.home.shopCta} <Arrow /></span>
          </Link>
          <Link href={href(lang, "/ofeir-legacy")} className="group relative overflow-hidden rounded-2xl bg-ink p-8 text-ivory ring-1 ring-gold/40 transition hover:shadow-xl">
            <Image src="/brand/ofeir-logo.png" alt="" width={200} height={80} className="h-16 w-auto object-contain" />
            <h3 className="text-gold-gradient !px-0 mt-6 font-display text-2xl font-bold">{t.home.ofeirTitle}</h3>
            <p className="mt-2 text-ivory/70">{t.home.ofeirText}</p>
            <span className="mt-6 inline-block text-xs font-bold uppercase tracking-wider text-gold-light group-hover:underline">{t.ofeir.collection} <Arrow /></span>
          </Link>
        </div>
      </section>

      {/* Rayons */}
      {departments.length > 0 && (
        <section className="mx-auto max-w-7xl px-6 pb-4">
          <h2 className="mb-6 font-display text-2xl font-bold">{t.home.categories}</h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            {departments.map((c) => (
              <Link key={c.id} href={href(lang, c.href)} className="group relative flex min-h-24 items-end overflow-hidden rounded-xl bg-navy px-5 py-5 text-ivory transition hover:bg-ink">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {c.image && <img src={c.image} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-40" />}
                <span className="relative font-display text-lg group-hover:text-gold-light">{c.label}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Collections saisonnières */}
      {spotlight && seasonItems && seasonItems.items.length > 0 &&
        section(
          `${t.menu.featured} : ${spotlight.name}`,
          `/collections/${spotlight.slug}`,
          <>
            {spotlight.description && <p className="-mt-5 mb-8 max-w-2xl text-navy/70">{spotlight.description}</p>}
            <ProductGrid items={seasonItems.items} lang={lang} t={t} />
          </>,
        )}
      {seasonal.length > 0 && section(t.menu.collections, "/collections", <CollectionCards lang={lang} t={t} items={seasonal.slice(0, 4)} />)}

      {latest && latest.items.length > 0 && section(t.home.newArrivals, "/nouveautes", <ProductGrid items={latest.items} lang={lang} t={t} />)}

      {/* Réassurance */}
      <section className="border-y border-gold/20 bg-ivory">
        <ul className="mx-auto grid max-w-7xl gap-6 px-6 py-10 sm:grid-cols-2 lg:grid-cols-4">
          {t.home.reassurance.map(([title, text]) => (
            <li key={title}>
              <p className="font-display text-lg font-bold text-gold-deep">✦ {title}</p>
              <p className="mt-1 text-sm text-navy/70">{text}</p>
            </li>
          ))}
        </ul>
      </section>

      {featured && featured.items.length > 0 && section(t.home.featured, "/boutique?sort=relevance", <ProductGrid items={featured.items} lang={lang} t={t} />)}

      {/* Gros & export */}
      <section className="bg-navy text-ivory">
        <div className="mx-auto grid max-w-7xl gap-6 px-6 py-14 md:grid-cols-2">
          {[
            { icon: <BoxesIcon width={32} height={32} />, title: t.home.wholesaleTitle, text: t.home.wholesaleText, link: "/vente-en-gros", cta: t.nav.wholesale },
            { icon: <ShipIcon width={32} height={32} />, title: t.home.exportTitle, text: t.home.exportText, link: "/export-distribution", cta: t.nav.export },
          ].map((b) => (
            <div key={b.link} className="rounded-2xl border border-gold/30 p-8">
              <span className="text-gold-light">{b.icon}</span>
              <h2 className="mt-4 font-display text-2xl font-bold">{b.title}</h2>
              <p className="mt-2 text-ivory/75">{b.text}</p>
              <Link href={href(lang, b.link)} className="bg-gold-gradient mt-6 inline-block rounded-full px-6 py-3 text-xs font-bold uppercase tracking-wider text-navy">
                {b.cta}
              </Link>
            </div>
          ))}
        </div>
      </section>

      {promos && promos.items.length > 0 && section(t.home.promotions, "/promotions", <ProductGrid items={promos.items} lang={lang} t={t} />)}

      {posts && posts.length > 0 &&
        section(
          t.home.journal,
          "/journal",
          <div className="grid gap-6 md:grid-cols-3">
            {posts.slice(0, 3).map((p) => (
              <Link key={p.id} href={href(lang, `/journal/${p.slug}`)} className="group rounded-xl bg-ivory p-6 ring-1 ring-gold/20 hover:shadow-lg">
                {p.published_at && <p className="text-xs text-navy/50">{formatDate(p.published_at, lang)}</p>}
                <h3 className="mt-2 font-display text-xl font-bold group-hover:text-gold-deep">{p.title}</h3>
                <p className="mt-2 text-sm text-navy/70">{p.excerpt}</p>
              </Link>
            ))}
          </div>,
        )}

      {faqs && faqs.length > 0 &&
        section(
          t.home.faq,
          "/faq",
          <div className="mx-auto max-w-3xl divide-y divide-gold/20">
            {faqs.slice(0, 4).map((f) => (
              <details key={f.id} className="group py-4">
                <summary className="cursor-pointer list-none font-semibold">
                  <span className="me-2 text-gold-deep group-open:rotate-45">+</span>
                  {f.q}
                </summary>
                <p className="mt-2 text-sm text-navy/75">{f.a}</p>
              </details>
            ))}
          </div>,
          "pb-20",
        )}
    </>
  );
}
