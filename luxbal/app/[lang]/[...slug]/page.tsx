import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import Breadcrumbs from "@/components/Breadcrumbs";
import PageHeader from "@/components/PageHeader";
import ProNotice from "@/components/ProNotice";
import SubNav from "@/components/SubNav";
import TrackView from "@/components/TrackView";
import Catalog from "@/components/shop/Catalog";
import { resolvePath } from "@/lib/api";
import { getDict } from "@/lib/dict";
import { href, isLang } from "@/lib/i18n";
import { SECTIONS } from "@/lib/sections";
import { pageMeta } from "@/lib/seo";

const noindex = { robots: { index: false, follow: true } };

/** Les adresses reçues sont encodées (%C3%A9…) ; une séquence invalide ne correspond à aucune page. */
const pathOf = (slug: string[]) => {
  try {
    return slug.map(decodeURIComponent).join("/");
  } catch {
    return "";
  }
};

export async function generateMetadata({ params }: PageProps<"/[lang]/[...slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!isLang(lang)) return {};
  const path = pathOf(slug);
  const t = getDict(lang);
  if (SECTIONS[path]) return pageMeta(lang, `/${path}`, ...t.sections[path]);
  const r = await resolvePath(lang, path);
  if (r.type !== "category") return {};
  const c = r.category;
  const title = c.seo_title || [...c.trail].reverse().map((x) => x.name).join(" — ");
  const desc = c.seo_description || c.description || `${c.trail.map((x) => x.name).join(" › ")} · LUX BAL, ${t.home.heroTitle}`;
  // Une rubrique encore vide reste accessible, mais n'est pas proposée aux moteurs de recherche
  return pageMeta(lang, `/${c.path}`, title, desc, c.product_count === 0 ? noindex : {});
}

export default async function CatalogPage({ params, searchParams }: PageProps<"/[lang]/[...slug]">) {
  const { lang, slug } = await params;
  if (!isLang(lang)) notFound();
  const t = getDict(lang);
  const path = pathOf(slug);
  const home = { label: t.common.breadcrumbHome, path: "" };

  if (SECTIONS[path]) {
    const [title, desc] = t.sections[path];
    return (
      <>
        <PageHeader title={title} intro={desc}>
          <Breadcrumbs lang={lang} items={[home, { label: title }]} dark />
        </PageHeader>
        <div className="mx-auto max-w-7xl px-6 py-10">
          <Catalog lang={lang} t={t} path={`/${path}`} preset={SECTIONS[path]} searchParams={await searchParams} />
        </div>
      </>
    );
  }

  const r = await resolvePath(lang, path);
  if (r.type === "redirect") permanentRedirect(href(lang, r.to));
  if (r.type === "notFound") notFound();
  if (r.type === "down") {
    return (
      <>
        <PageHeader title="LUX BAL" />
        <p className="mx-auto max-w-3xl px-6 py-20 text-center">{t.common.apiDown}</p>
      </>
    );
  }

  const c = r.category;
  const dark = path.startsWith("ofeir-legacy");
  const parent = c.trail.at(-2);
  return (
    <div className={dark ? "bg-ink text-ivory" : ""}>
      <TrackView kind="category" path={c.path} />
      <PageHeader title={c.name} kicker={parent?.name} intro={c.description || undefined} image={c.image || undefined} dark={dark}>
        <Breadcrumbs lang={lang} items={[home, ...c.trail.map((x) => ({ label: x.name, path: x.href }))]} dark />
      </PageHeader>
      <div className="mx-auto max-w-7xl px-6 py-10">
        {c.wholesale && <ProNotice lang={lang} t={t} />}
        <SubNav lang={lang} t={t} items={c.children} dark={dark} />
        <Catalog
          lang={lang}
          t={t}
          path={`/${c.path}`}
          preset={{ category: c.path }}
          searchParams={await searchParams}
          dark={dark}
          empty={
            <div className="py-16 text-center">
              <p className="font-display text-2xl font-bold">{t.menu.emptyTitle}</p>
              <p className="mx-auto mt-2 max-w-md opacity-70">{t.menu.emptyText}</p>
              <SubNav lang={lang} t={t} items={[...(parent ? [{ ...parent, product_count: 1, link: true }] : []), { name: t.nav.newArrivals, href: "/nouveautes", product_count: 1, link: true }]} dark={dark} center />
            </div>
          }
        />
      </div>
    </div>
  );
}
