"use client";

import Arrow from "@/components/Arrow";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Dict } from "@/lib/dict";
import { href, type Lang } from "@/lib/i18n";
import type { Menu, MenuNode } from "@/lib/types";
import { ChevronIcon } from "./Icons";

export type NavItem = MenuNode & { gold?: boolean };

interface Props {
  lang: Lang;
  t: Dict;
  items: NavItem[];
  collections: Menu["collections"];
  isActive: (p: string) => boolean;
}

/** Menu principal (ordinateur) : chaque rubrique ouvre un panneau avec ses sous-catégories et les saisons. */
export function MegaMenu({ lang, t, items, collections, isActive }: Props) {
  const [open, setOpen] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const root = useRef<HTMLElement>(null);

  const later = (v: string | null, ms: number) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(v), ms);
  };
  const close = () => {
    if (timer.current) clearTimeout(timer.current);
    setOpen(null);
  };

  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    const out = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(null);
    document.addEventListener("keydown", key);
    document.addEventListener("pointerdown", out);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("pointerdown", out);
    };
  }, [open]);

  const entry = (key: string, label: string, link: string, gold: boolean, panel: React.ReactNode) => {
    const active = isActive(link);
    return (
      <li key={key} onMouseEnter={() => later(panel ? key : null, open ? 60 : 140)}>
        <span className="flex items-center">
          <Link
            href={href(lang, link)}
            onClick={close}
            className={`relative py-2.5 transition-colors hover:text-gold-light ${gold || active || open === key ? "text-gold-light" : ""} ${active ? "after:absolute after:inset-x-0 after:bottom-1.5 after:h-px after:bg-gold" : ""}`}
          >
            {label}
          </Link>
          {panel && (
            <button type="button" aria-expanded={open === key} aria-controls={`menu-${key}`} aria-label={`${t.menu.openSub} : ${label}`} onClick={() => setOpen(open === key ? null : key)} className="p-1 text-gold-light/60 hover:text-gold-light">
              <ChevronIcon width={12} height={12} className={`transition-transform ${open === key ? "rotate-180" : ""}`} />
            </button>
          )}
        </span>
        {panel && (
          <div id={`menu-${key}`} hidden={open !== key} className="absolute inset-x-0 top-full max-h-[calc(100vh-10rem)] overflow-y-auto border-t border-gold/30 bg-ivory text-navy shadow-2xl shadow-navy/30">
            <div className="mx-auto max-w-7xl px-6 py-8">{panel}</div>
          </div>
        )}
      </li>
    );
  };

  const sub = "block rounded px-2 py-1.5 text-sm hover:bg-gold/10 hover:text-gold-deep";
  const panelOf = (n: NavItem) =>
    n.children.length > 0 && (
      <div className={`grid gap-10 ${n.department && collections.length > 0 ? "grid-cols-[1fr_220px]" : ""}`}>
        <div>
          <Link href={href(lang, n.href)} onClick={close} className="inline-block px-2 font-display text-2xl font-bold hover:text-gold-deep">
            {n.label}
          </Link>
          <Link href={href(lang, n.href)} onClick={close} className="ms-3 text-xs font-semibold uppercase tracking-wider text-gold-deep hover:underline">
            {t.menu.viewAll} <Arrow />
          </Link>
          <ul className="mt-4 columns-2 gap-6 xl:columns-3">
            {n.children.map((c) => (
              <li key={c.id} className="break-inside-avoid">
                <Link href={href(lang, c.href)} prefetch={false} onClick={close} className={`${sub} ${isActive(c.href) ? "font-semibold text-gold-deep" : ""}`}>
                  {c.label}
                </Link>
                {c.children.length > 0 && (
                  <ul className="mb-1 ms-3 border-s border-gold/30 ps-2">
                    {c.children.map((g) => (
                      <li key={g.id}>
                        <Link href={href(lang, g.href)} prefetch={false} onClick={close} className={`${sub} py-1 text-[13px] text-navy/70`}>
                          {g.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </div>
        {n.department && collections.length > 0 && (
          <div className="border-s border-gold/25 ps-8">
            <p className="px-2 text-xs font-semibold uppercase tracking-luxe text-gold-deep">{t.menu.bySeason}</p>
            <ul className="mt-3">
              {collections.map((c) => (
                <li key={c.slug}>
                  <Link href={`${href(lang, n.href)}?season=${encodeURIComponent(c.slug)}`} prefetch={false} onClick={close} className={sub}>
                    {n.label} · {c.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );

  return (
    <nav ref={root} className="relative hidden border-t border-gold/15 lg:block" aria-label={t.nav.menu} onMouseLeave={() => later(null, 200)}>
      <ul className="mx-auto flex max-w-7xl items-center justify-center gap-x-1.5 whitespace-nowrap px-4 text-xs font-medium xl:gap-x-6 xl:px-6 xl:text-[13px]">
        {items.map((n) => entry(String(n.id), n.label, n.href, !!n.gold, panelOf(n)))}
        {collections.length > 0 &&
          entry(
            "collections",
            t.menu.collections,
            "/collections",
            false,
            <div>
              <Link href={href(lang, "/collections")} onClick={close} className="px-2 font-display text-2xl font-bold hover:text-gold-deep">
                {t.menu.collections}
              </Link>
              <ul className="mt-4 grid grid-cols-4 gap-3">
                {collections.map((c) => (
                  <li key={c.slug}>
                    <Link href={href(lang, c.href)} prefetch={false} onClick={close} className={`block rounded-xl px-5 py-6 transition ${c.featured ? "bg-gold-gradient text-navy" : "bg-navy text-ivory hover:bg-ink"}`}>
                      <span className="font-display text-xl font-bold">{c.label}</span>
                      {c.featured && <span className="mt-1 block text-[10px] font-bold uppercase tracking-wider">{t.menu.featured}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>,
          )}
      </ul>
    </nav>
  );
}

/** Même contenu en accordéon, pour mobile et tablette. */
export function MobileMenu({ lang, t, items, collections, onNavigate }: Omit<Props, "isActive"> & { onNavigate: () => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const row = (key: string, label: string, link: string, gold: boolean, children: { key: string; label: string; href: string; deep?: boolean }[]) => (
    <li key={key} className="border-b border-gold/10">
      <span className="flex items-center">
        <Link href={href(lang, link)} onClick={onNavigate} className={`flex-1 py-3 text-[15px] font-medium hover:text-gold-light ${gold ? "text-gold-light" : ""}`}>
          {label}
        </Link>
        {children.length > 0 && (
          <button type="button" aria-expanded={open === key} aria-controls={`m-${key}`} aria-label={`${t.menu.openSub} : ${label}`} onClick={() => setOpen(open === key ? null : key)} className="grid h-11 w-11 place-items-center text-gold-light">
            <ChevronIcon className={`transition-transform ${open === key ? "rotate-180" : ""}`} />
          </button>
        )}
      </span>
      {children.length > 0 && (
        <ul id={`m-${key}`} hidden={open !== key} className="pb-3 ps-3">
          {children.map((c) => (
            <li key={c.key}>
              <Link href={href(lang, c.href)} prefetch={false} onClick={onNavigate} className={`block rounded px-3 py-2 text-sm hover:bg-white/5 hover:text-gold-light ${c.deep ? "ms-4 text-ivory/60" : "text-ivory/80"}`}>
                {c.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
  return (
    <ul>
      {items.map((n) =>
        row(
          String(n.id),
          n.label,
          n.href,
          !!n.gold,
          n.children.flatMap((c) => [
            { key: String(c.id), label: c.label, href: c.href },
            ...c.children.map((g) => ({ key: String(g.id), label: g.label, href: g.href, deep: true })),
          ]),
        ),
      )}
      {collections.length > 0 && row("collections", t.menu.collections, "/collections", false, collections.map((c) => ({ key: c.slug, label: c.label, href: c.href })))}
    </ul>
  );
}
