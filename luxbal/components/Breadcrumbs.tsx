import Link from "next/link";
import { SITE_URL, href, type Lang } from "@/lib/i18n";
import { jsonLd } from "@/lib/seo";

export default function Breadcrumbs({ lang, items, dark = false }: { lang: Lang; items: { label: string; path?: string }[]; dark?: boolean }) {
  const data = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.label,
      ...(it.path != null ? { item: `${SITE_URL}${href(lang, it.path)}` } : {}),
    })),
  };
  return (
    <nav aria-label="Breadcrumb" className={`text-xs ${dark ? "text-ivory/60" : "text-navy/60"}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(data)} />
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((it, i) => (
          <li key={i} className="flex items-center gap-1.5">
            {i > 0 && <span aria-hidden>/</span>}
            {it.path != null && i < items.length - 1 ? (
              <Link href={href(lang, it.path)} className="hover:text-gold-deep">
                {it.label}
              </Link>
            ) : (
              <span aria-current={i === items.length - 1 ? "page" : undefined}>{it.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
