import Image from "next/image";
import Link from "next/link";
import { contactInfo } from "@/lib/contact";
import type { Dict } from "@/lib/dict";
import { href, type Lang } from "@/lib/i18n";
import type { Menu, Settings } from "@/lib/types";
import { site } from "@/lib/site";
import { PhoneIcon, PinIcon, SocialIcon, WhatsAppIcon } from "./Icons";
import Newsletter from "./Newsletter";

export default function Footer({ lang, t, menu, settings }: { lang: Lang; t: Dict; menu: Menu | null; settings: Settings | null }) {
  const c = contactInfo(settings, lang);
  const col = (title: string, links: [string, string][]) => (
    <div>
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-luxe text-gold-light">{title}</h3>
      <ul className="space-y-2 text-sm text-ivory/75">
        {links.map(([p, l]) => (
          <li key={p}>
            <Link href={href(lang, p)} className="hover:text-gold-light">
              {l}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
  // Rubriques du menu, sans les offres professionnelles qui ont leur propre colonne
  const shop: [string, string][] = menu
    ? [...menu.items.filter((n) => n.href !== "/professionnels").map((n): [string, string] => [n.href, n.label]), ...menu.collections.map((n): [string, string] => [n.href, n.label])]
    : [
        ["/nouveautes", t.nav.newArrivals],
        ["/homme", t.nav.men],
        ["/femme", t.nav.women],
        ["/enfant", t.nav.kids],
        ["/promotions", t.nav.promotions],
        ["/ofeir-legacy", t.nav.ofeir],
      ];
  return (
    <footer className="bg-ink text-ivory">
      <div className="border-b border-gold/15">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 py-8 md:flex-row">
          <p className="font-display text-lg">{t.home.newsletter}</p>
          <Newsletter lang={lang} label={t.home.newsletter} cta={t.home.newsletterCta} ok={t.home.newsletterOk} />
        </div>
      </div>
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-12 md:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <div className="flex items-center gap-3">
            <Image src="/brand/lb-monogram.png" alt="LUX BAL" width={52} height={52} className="h-12 w-12 object-contain" />
            <Image src="/brand/ofeir-monogram.png" alt="OFEIR LEGACY" width={52} height={52} className="h-12 w-12 object-contain" />
          </div>
          <p className="mt-4 font-display text-xl text-gold-light">{t.footer.tagline}</p>
          <p dir="rtl" lang="ar" className="text-gold-gradient mt-1 inline-block font-arabic text-2xl">
            {site.tagline.ar}
          </p>
          <ul className="mt-4 space-y-2 text-sm text-ivory/75">
            <li className="flex items-start gap-2">
              <PinIcon className="mt-0.5 shrink-0 text-gold" width={16} height={16} />
              {c.address}
            </li>
            {c.phones.map((p) => (
              <li key={p.tel} className="flex items-center gap-2">
                <PhoneIcon className="shrink-0 text-gold" width={16} height={16} />
                <a href={`tel:${p.tel}`} className="hover:text-gold-light" dir="ltr">
                  {p.display}
                </a>
                <span className="text-ivory/50">· {lang === "ar" ? p.name_ar : p.name}</span>
                <a href={`https://wa.me/${p.wa}`} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${p.name}`} className="text-[#25D366]">
                  <WhatsAppIcon width={16} height={16} />
                </a>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex gap-3">
            {c.socials.map((s) => (
              <a key={s.network} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={`${s.network} ${s.label}`} className="grid h-9 w-9 place-items-center rounded-full border border-gold/40 text-gold-light hover:bg-gold hover:text-navy">
                <SocialIcon network={s.network} width={16} height={16} />
              </a>
            ))}
          </div>
        </div>
        {col(t.footer.shop, shop)}
        {col(t.footer.pro, [
          ["/professionnels", t.pro.offers],
          ["/vente-en-gros", t.nav.wholesale],
          ["/export-distribution", t.nav.export],
          ["/demande-devis", t.menu.quoteList],
          ["/compte?pro=1", t.pro.openAccount],
          ["/a-propos", t.nav.about],
          ["/journal", t.nav.journal],
          ["/contact", t.nav.contact],
        ])}
        {col(t.footer.help, [
          ["/faq", t.nav.faq],
          ["/suivi", t.nav.track],
          ["/compte", t.nav.account],
          ...Object.entries(t.footer.legal).map(([slug, label]) => [`/infos/${slug}`, label] as [string, string]),
        ])}
      </div>
      <div className="gold-rule opacity-40" />
      <p className="px-6 py-5 text-center text-xs text-ivory/50">
        © {new Date().getFullYear()} LUX BAL · OFEIR LEGACY — {t.footer.rights} ·{" "}
        {site.websites.map((w) => w.label).join(" · ")}
      </p>
    </footer>
  );
}
