import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Breadcrumbs from "@/components/Breadcrumbs";
import { GlobeIcon, PhoneIcon, PinIcon, SocialIcon, WhatsAppIcon } from "@/components/Icons";
import PageHeader from "@/components/PageHeader";
import QuoteForm from "@/components/QuoteForm";
import { getSettings } from "@/lib/api";
import { contactInfo } from "@/lib/contact";
import { getDict } from "@/lib/dict";
import { isLang } from "@/lib/i18n";
import { pageMeta } from "@/lib/seo";
import { site } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/[lang]/contact">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = getDict(lang);
  return pageMeta(lang, "/contact", t.contact.title, t.contact.intro);
}

export default async function ContactPage({ params }: PageProps<"/[lang]/contact">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = getDict(lang);
  const c = contactInfo(await getSettings(), lang);
  const card = "rounded-xl bg-ivory p-6 ring-1 ring-gold/25";
  return (
    <>
      <PageHeader title={t.contact.title} intro={t.contact.intro}>
        <Breadcrumbs lang={lang} items={[{ label: t.common.breadcrumbHome, path: "" }, { label: t.contact.title }]} dark />
      </PageHeader>
      <div className="mx-auto grid max-w-7xl gap-8 px-6 py-12 lg:grid-cols-[1fr_1.3fr]">
        <div className="space-y-5">
          <div className={card}>
            <h2 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-luxe text-gold-deep">
              <PhoneIcon width={16} height={16} /> {t.contact.phones}
            </h2>
            <ul className="space-y-3">
              {c.phones.map((p) => (
                <li key={p.tel} className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <strong>{lang === "ar" ? p.name_ar : p.name}</strong>{" "}
                    <a href={`tel:${p.tel}`} dir="ltr" className="text-navy/80 hover:underline">
                      {p.display}
                    </a>
                  </span>
                  <a href={`https://wa.me/${p.wa}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-[#25D366] px-3 py-1.5 text-xs font-semibold text-white">
                    <WhatsAppIcon width={14} height={14} /> WhatsApp
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div className={card}>
            <h2 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-luxe text-gold-deep">
              <PinIcon width={16} height={16} /> {t.contact.address}
            </h2>
            <p>{c.address}</p>
            {lang !== "ar" && (
              <p dir="rtl" lang="ar" className="mt-1 font-arabic text-lg text-navy/70">
                {c.addressAr}
              </p>
            )}
            {c.hours && <p className="mt-3 text-sm text-navy/70">{t.contact.hours} : {c.hours}</p>}
          </div>
          <div className={card}>
            <h2 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-luxe text-gold-deep">
              <GlobeIcon width={16} height={16} /> {t.contact.websites}
            </h2>
            <ul className="space-y-1">
              {site.websites.map((w) => (
                <li key={w.href}>
                  <a href={w.href} className="hover:underline">
                    {w.label}
                  </a>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex flex-wrap gap-2">
              {c.socials.map((s) => (
                <a key={s.network} href={s.href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full border border-gold/40 px-3 py-1.5 text-xs hover:bg-gold/10">
                  <SocialIcon network={s.network} width={14} height={14} /> {s.label}
                </a>
              ))}
            </div>
          </div>
        </div>
        <div className="space-y-6">
          <h2 className="font-display text-2xl font-bold">{t.contact.form}</h2>
          <QuoteForm t={t} lang={lang} kind="contact" />
          <iframe
            title="Google Maps"
            src={`https://www.google.com/maps?q=${encodeURIComponent(c.mapQuery)}&output=embed`}
            className="h-72 w-full rounded-xl ring-1 ring-gold/25"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
      </div>
    </>
  );
}
