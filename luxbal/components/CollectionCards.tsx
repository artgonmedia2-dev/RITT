import Link from "next/link";
import type { Dict } from "@/lib/dict";
import { href, type Lang } from "@/lib/i18n";
import type { Collection } from "@/lib/types";

/** Cartes des collections saisonnières ; celle à la une est dorée. */
export default function CollectionCards({ lang, t, items }: { lang: Lang; t: Dict; items: Collection[] }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((c) => (
        <li key={c.id}>
          <Link href={href(lang, `/collections/${c.slug}`)} className={`relative flex h-full min-h-44 flex-col justify-end overflow-hidden rounded-2xl p-6 transition hover:shadow-xl ${c.featured ? "bg-gold-gradient text-navy" : "bg-navy text-ivory"}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {c.image && <img src={c.image} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-35" />}
            <span className="relative">
              {c.featured && <span className="mb-2 block text-[10px] font-bold uppercase tracking-wider">{t.menu.featured}</span>}
              <span className="block font-display text-2xl font-bold">{c.name}</span>
              <span className="mt-1 block text-sm opacity-80">{c.description}</span>
              {c.product_count > 0 && (
                <span className="mt-3 block text-xs font-semibold opacity-80">
                  {c.product_count} {t.menu.pieces}
                </span>
              )}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
