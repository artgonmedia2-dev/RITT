import Link from "next/link";
import type { Dict } from "@/lib/dict";
import { href, type Lang } from "@/lib/i18n";
import type { CategoryPage } from "@/lib/types";

/** Sous-rubriques d'une page de catégorie. Celles sans article restent dans le menu mais pas ici. */
export default function SubNav({ lang, t, items, dark, center = false }: { lang: Lang; t: Dict; items: CategoryPage["children"]; dark: boolean; center?: boolean }) {
  const list = items.filter((x) => x.link || x.product_count > 0);
  if (!list.length) return null;
  return (
    <nav aria-label={t.menu.subcategories} className={center ? "mt-6" : "mb-8"}>
      <ul className={`flex flex-wrap gap-2 ${center ? "justify-center" : ""}`}>
        {list.map((x) => (
          <li key={x.href}>
            <Link href={href(lang, x.href)} className={`inline-block rounded-full border px-4 py-2 text-sm font-medium transition hover:border-gold hover:bg-gold hover:text-navy ${dark ? "border-gold/40" : "border-gold/40 bg-ivory"}`}>
              {x.name}
              {!x.link && <span className="ms-1.5 text-xs opacity-60">{x.product_count}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
