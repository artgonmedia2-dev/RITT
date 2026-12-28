"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import type { Dict } from "@/lib/dict";
import { LANGS, LANG_LABEL, href, type Lang } from "@/lib/i18n";
import type { Menu } from "@/lib/types";
import { CartIcon, CloseIcon, ListIcon, MenuIcon, SearchIcon, UserIcon } from "./Icons";
import { MegaMenu, MobileMenu, type NavItem } from "./MainNav";
import { useCart, useQuoteList } from "./shop/CartProvider";
import { useAccount } from "./shop/ProProvider";
import { useCurrency } from "./shop/CurrencyProvider";

export default function Header({ lang, t, menu, announcement }: { lang: Lang; t: Dict; menu: Menu | null; announcement?: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const { count, ready } = useCart();
  const quote = useQuoteList();
  const { code, currencies, setCode } = useCurrency();

  const { user } = useAccount();

  // Rubriques gérées dans l'administration ; repli minimal si l'API est injoignable
  const fallback: [string, string][] = [
    ["/nouveautes", t.nav.newArrivals],
    ["/homme", t.nav.men],
    ["/femme", t.nav.women],
    ["/enfant", t.nav.kids],
    ["/promotions", t.nav.promotions],
    ["/ofeir-legacy", t.nav.ofeir],
    ["/professionnels", t.footer.pro],
  ];
  const items: NavItem[] = (menu?.items ?? fallback.map(([h, label], i) => ({ id: -i - 1, href: h, label, image: "", universe: "luxbal", department: false, children: [] }))).map((n) => ({
    ...n,
    gold: n.href === "/ofeir-legacy",
  }));
  const collections = menu?.collections ?? [];
  const secondary = [
    { href: "/boutique", label: t.nav.shop },
    { href: "/seconde-main", label: t.nav.secondHand },
    { href: "/neuf", label: t.nav.new },
    { href: "/a-propos", label: t.nav.about },
    { href: "/journal", label: t.nav.journal },
    { href: "/faq", label: t.nav.faq },
    { href: "/contact", label: t.nav.contact },
    { href: "/suivi", label: t.nav.track },
  ];

  // Chemin courant sans le préfixe de langue (pour le sélecteur de langue)
  const rest = pathname.replace(/^\/(fr|en|ar)(?=\/|$)/, "") || "";
  const isActive = (p: string) => rest === p || rest.startsWith(`${p}/`);

  const switchLang = (l: Lang) => {
    document.cookie = `NEXT_LOCALE=${l}; path=/; max-age=31536000; samesite=lax`;
    const search = typeof window !== "undefined" ? window.location.search : "";
    router.push(`/${l}${rest}${search}`);
  };

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!q.trim()) return;
    setOpen(false);
    router.push(`${href(lang, "/recherche")}?q=${encodeURIComponent(q.trim())}`);
  };

  return (
    <header className="sticky top-0 z-40 bg-navy text-ivory shadow-lg shadow-navy/20">
      {announcement && (
        <p className="bg-gold-gradient px-4 py-1.5 text-center text-[11px] font-semibold tracking-wide text-navy">{announcement}</p>
      )}
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:px-6">
        <button className="rounded p-2 lg:hidden" onClick={() => setOpen((o) => !o)} aria-label={t.nav.menu} aria-expanded={open}>
          {open ? <CloseIcon /> : <MenuIcon />}
        </button>
        <Link href={href(lang)} className="flex shrink-0 items-center gap-3" aria-label="LUX BAL">
          <Image src="/brand/lb-monogram.png" alt="" width={44} height={44} className="h-10 w-10 object-contain" priority />
          <span className="hidden flex-col leading-none sm:flex">
            <span className="text-gold-gradient !p-0 font-display text-xl font-bold tracking-[0.2em]">LUX BAL</span>
            <span className="mt-1 text-[9px] uppercase tracking-luxe text-gold-light/70">Ofeir Legacy</span>
          </span>
        </Link>

        <form onSubmit={submitSearch} className="mx-2 hidden flex-1 md:flex" role="search">
          <label className="flex w-full max-w-md items-center gap-2 rounded-full border border-gold/30 bg-white/5 px-4 py-2 focus-within:border-gold">
            <SearchIcon width={16} height={16} className="text-gold-light" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t.nav.searchPlaceholder}
              aria-label={t.nav.search}
              className="w-full bg-transparent text-sm text-ivory placeholder:text-ivory/40 focus:outline-none"
            />
          </label>
        </form>

        <div className="ms-auto flex items-center gap-1 sm:gap-2">
          <select
            value={lang}
            onChange={(e) => switchLang(e.target.value as Lang)}
            aria-label={t.nav.language}
            className="rounded border border-gold/30 bg-navy px-1.5 py-1 text-xs text-ivory"
          >
            {LANGS.map((l) => (
              <option key={l} value={l}>
                {l === "ar" ? "ع" : l.toUpperCase()} · {LANG_LABEL[l]}
              </option>
            ))}
          </select>
          {currencies.length > 0 && (
            <select
              value={code}
              onChange={(e) => setCode(e.target.value)}
              aria-label={t.nav.currency}
              className="hidden rounded border border-gold/30 bg-navy px-1.5 py-1 text-xs text-ivory sm:block"
            >
              {currencies.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code}
                </option>
              ))}
            </select>
          )}
          {quote.ready && quote.items.length > 0 && (
            <Link href={href(lang, "/demande-devis")} className="relative rounded p-2 hover:text-gold-light" aria-label={`${t.menu.quoteList} (${quote.items.length})`} title={t.menu.quoteList}>
              <ListIcon />
              <span className="absolute -end-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-ivory px-1 text-[10px] font-bold text-navy">{quote.items.length}</span>
            </Link>
          )}
          <Link href={href(lang, "/compte")} className="relative rounded p-2 hover:text-gold-light" aria-label={t.nav.account} title={user?.pro_status === "approved" ? t.pro.badge : undefined}>
            <UserIcon />
            {user?.pro_status === "approved" && <span className="bg-gold-gradient absolute -bottom-0.5 start-1/2 -translate-x-1/2 rounded px-1 text-[8px] font-bold uppercase leading-3 text-navy rtl:translate-x-1/2">Pro</span>}
          </Link>
          <Link href={href(lang, "/panier")} className="relative rounded p-2 hover:text-gold-light" aria-label={`${t.nav.cart} (${count})`}>
            <CartIcon />
            {ready && count > 0 && (
              <span className="bg-gold-gradient absolute -end-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full px-1 text-[10px] font-bold text-navy">
                {count}
              </span>
            )}
          </Link>
        </div>
      </div>

      <MegaMenu lang={lang} t={t} items={items} collections={collections} isActive={isActive} />

      {open && (
        <nav className="max-h-[calc(100dvh-7rem)] overflow-y-auto border-t border-gold/20 lg:hidden" aria-label="Mobile">
          <form onSubmit={submitSearch} className="px-4 pt-3 md:hidden" role="search">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t.nav.searchPlaceholder}
              aria-label={t.nav.search}
              className="w-full rounded-full border border-gold/30 bg-white/5 px-4 py-2 text-sm placeholder:text-ivory/40"
            />
          </form>
          <div className="px-5 py-2">
            <MobileMenu lang={lang} t={t} items={items} collections={collections} onNavigate={() => setOpen(false)} />
          </div>
          <ul className="grid grid-cols-2 gap-x-2 px-2 pb-3 text-[13px] text-ivory/70">
            {secondary.map((n) => (
              <li key={n.href}>
                <Link href={href(lang, n.href)} onClick={() => setOpen(false)} className="block rounded px-3 py-2 hover:bg-white/5 hover:text-gold-light">
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
          {currencies.length > 0 && (
            <div className="flex items-center gap-2 px-7 pb-4 text-xs sm:hidden">
              {t.nav.currency}
              <select value={code} onChange={(e) => setCode(e.target.value)} className="rounded border border-gold/30 bg-navy px-1.5 py-1">
                {currencies.map((c) => (
                  <option key={c.code}>{c.code}</option>
                ))}
              </select>
            </div>
          )}
        </nav>
      )}
    </header>
  );
}
