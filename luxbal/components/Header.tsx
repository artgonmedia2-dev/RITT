"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const links = [
  { href: "/", label: "Accueil", ar: "الرئيسية" },
  { href: "/contact", label: "Contact", ar: "اتصل بنا" },
];

export default function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-gold/25 bg-ink/95 backdrop-blur">
      <div className="mx-auto flex h-20 max-w-6xl items-center justify-between px-5">
        <Link href="/" className="flex items-center gap-3" onClick={() => setOpen(false)}>
          <Image src="/brand/lb-monogram.png" alt="LUX BAL" width={46} height={48} priority className="h-11 w-auto" />
          <span className="h-9 w-px bg-gold/70" />
          <Image src="/brand/ofeir-monogram.png" alt="Ofeir Legacy" width={46} height={47} priority className="h-11 w-auto" />
          <span className="ml-2 hidden font-display text-xl tracking-[0.2em] text-gold-gradient sm:block">LUX BAL</span>
        </Link>

        <nav className="hidden items-center gap-10 md:flex">
          {links.map((l) => {
            const active = pathname === l.href;
            return (
              <Link
                key={l.href}
                href={l.href}
                className={`text-xs font-semibold uppercase tracking-luxe transition-colors ${
                  active ? "text-gold-light" : "text-ivory/80 hover:text-gold-light"
                }`}
              >
                {l.label}
                <span className={`mt-1 block h-px bg-gold transition-all ${active ? "w-full" : "w-0"}`} />
              </Link>
            );
          })}
          <Link
            href="/contact#ecrire"
            className="bg-gold-gradient rounded-full px-6 py-2.5 text-xs font-bold uppercase tracking-[0.2em] text-ink shadow-lg shadow-gold/20 transition hover:brightness-110"
          >
            Commander
          </Link>
        </nav>

        <button
          type="button"
          aria-label="Menu"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="flex h-10 w-10 flex-col items-center justify-center gap-1.5 md:hidden"
        >
          <span className={`h-0.5 w-6 bg-gold transition ${open ? "translate-y-2 rotate-45" : ""}`} />
          <span className={`h-0.5 w-6 bg-gold transition ${open ? "opacity-0" : ""}`} />
          <span className={`h-0.5 w-6 bg-gold transition ${open ? "-translate-y-2 -rotate-45" : ""}`} />
        </button>
      </div>

      {open && (
        <nav className="border-t border-gold/20 bg-ink px-5 pb-6 md:hidden">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className={`flex items-center justify-between border-b border-gold/10 py-4 text-sm uppercase tracking-luxe ${
                pathname === l.href ? "text-gold-light" : "text-ivory/85"
              }`}
            >
              {l.label}
              <span className="font-arabic text-base normal-case tracking-normal text-gold">{l.ar}</span>
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
