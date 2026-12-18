import Image from "next/image";
import Link from "next/link";
import { site } from "@/lib/site";
import { BoxesIcon, GlobeIcon, HangerIcon, ShipIcon, TagIcon, WhatsAppIcon } from "@/components/Icons";

const services = [
  {
    icon: BoxesIcon,
    fr: "Vente en gros",
    en: "Wholesale",
    ar: "البيع بالجملة",
    text: "Balles et lots de vêtements d'occasion triés, pour revendeurs et boutiques, à prix grossiste.",
  },
  {
    icon: TagIcon,
    fr: "Vente au détail",
    en: "Retail",
    ar: "البيع بالتقسيط",
    text: "Des pièces choisies une à une, d'occasion et neuves, à découvrir directement chez nous à Qorea.",
  },
  {
    icon: ShipIcon,
    fr: "Importation & Exportation",
    en: "Import & Export",
    ar: "الاستيراد والتصدير",
    text: "Arrivages réguliers d'Europe et d'Angleterre, et expédition de nos collections au-delà du Maroc.",
  },
];

export default function Home() {
  const whatsapp = `https://wa.me/${site.phones[0].wa}`;

  return (
    <>
      {/* HERO — reprend le verso noir et or de la carte */}
      <section className="relative overflow-hidden bg-ink text-ivory">
        <div className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[520px] -translate-x-1/2 rounded-full bg-gold/15 blur-3xl" />
        <div className="relative mx-auto flex max-w-6xl flex-col items-center px-5 pb-24 pt-20 text-center">
          <div className="flex items-center gap-6 sm:gap-10">
            <Image src="/brand/lb-monogram.png" alt="LUX BAL" width={461} height={479} priority className="h-28 w-auto sm:h-44" />
            <span className="h-24 w-px bg-gradient-to-b from-transparent via-gold to-transparent sm:h-36" />
            <Image src="/brand/ofeir-monogram.png" alt="Ofeir Legacy" width={477} height={484} priority className="h-28 w-auto sm:h-44" />
          </div>

          <p className="mt-10 font-arabic text-4xl text-gold-gradient sm:text-5xl" dir="rtl" lang="ar">
            {site.tagline.ar}
          </p>
          <p className="mt-4 text-sm uppercase tracking-[0.4em] text-gold">{site.tagline.en}</p>
          <div className="gold-rule mx-auto mt-8 w-64" />
          <h1 className="mt-8 max-w-3xl font-display text-3xl leading-tight sm:text-5xl">
            Vêtements d&apos;occasion et neufs, <span className="italic text-gold-light">européens & anglais</span>
          </h1>
          <p className="mt-5 max-w-2xl text-ivory/70">
            {site.slogan}. Gros, détail, importation & exportation depuis Casablanca — avec Ofeir Legacy, notre marque
            marocaine de vêtements.
          </p>

          <div className="mt-10 flex flex-col gap-4 sm:flex-row">
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-gold-gradient inline-flex items-center justify-center gap-2 rounded-full px-8 py-3.5 text-sm font-bold uppercase tracking-[0.18em] text-ink shadow-xl shadow-gold/20 transition hover:brightness-110"
            >
              <WhatsAppIcon className="h-5 w-5" /> WhatsApp
            </a>
            <Link
              href="/contact"
              className="inline-flex items-center justify-center rounded-full border border-gold/60 px-8 py-3.5 text-sm font-semibold uppercase tracking-[0.18em] text-gold-light transition hover:bg-gold/10"
            >
              Nous trouver
            </Link>
          </div>
        </div>
      </section>

      {/* SERVICES BANNER */}
      <section className="border-y border-gold/40 bg-ivory py-6 text-center">
        <p className="text-sm font-bold uppercase tracking-[0.3em] text-bronze">{site.services.en.join(" · ")}</p>
        <p className="mt-1 text-xs uppercase tracking-[0.3em] text-gold-deep/80">{site.services.fr.join(" · ")}</p>
      </section>

      {/* DEUX MARQUES — reprend le recto crème de la carte */}
      <section className="mx-auto max-w-6xl px-5 py-24">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-luxe text-gold-deep">Deux maisons, une passion</p>
          <h2 className="mt-3 font-display text-4xl sm:text-5xl">Nos marques</h2>
        </div>

        <div className="mt-14 grid gap-8 md:grid-cols-2">
          <article className="group flex flex-col items-center rounded-3xl border border-gold/30 bg-ivory p-10 text-center shadow-sm transition hover:-translate-y-1 hover:shadow-xl hover:shadow-gold/15">
            <Image src="/brand/luxbal-logo.png" alt="LUX BAL — Le LUX des vêtements d'occasion" width={712} height={393} className="h-36 w-auto" />
            <div className="gold-rule my-8 w-full" />
            <h3 className="text-sm font-bold uppercase tracking-[0.15em]">Vêtements d&apos;occasion et neufs</h3>
            <p className="mt-1 text-xs uppercase tracking-[0.2em] text-navy/70">Used & new clothing</p>
            <p className="mt-2 font-arabic text-xl text-gold-deep" dir="rtl" lang="ar">
              مستعمل وجديد · أوروبي وإنجليزي
            </p>
            <p className="mt-6 text-navy/75">
              Une sélection rigoureuse de vêtements européens et anglais : qualité, marques et style à petit prix, pour
              les particuliers comme pour les revendeurs.
            </p>
            <a href={site.websites[0].href} target="_blank" rel="noopener noreferrer" className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-gold-deep hover:text-navy">
              <GlobeIcon className="h-4 w-4" /> {site.websites[0].label}
            </a>
          </article>

          <article className="group flex flex-col items-center rounded-3xl border border-gold/30 bg-ivory p-10 text-center shadow-sm transition hover:-translate-y-1 hover:shadow-xl hover:shadow-gold/15">
            <Image src="/brand/ofeir-logo.png" alt="Ofeir Legacy — إرث العفير" width={453} height={422} className="h-36 w-auto" />
            <div className="gold-rule my-8 w-full" />
            <h3 className="text-sm font-bold uppercase tracking-[0.15em]">Marque marocaine de vêtements</h3>
            <p className="mt-1 text-xs uppercase tracking-[0.2em] text-navy/70">Moroccan clothing brand</p>
            <p className="mt-2 font-arabic text-xl text-gold-deep" dir="rtl" lang="ar">
              علامة مغربية للملابس
            </p>
            <p className="mt-6 text-navy/75">
              Ofeir Legacy — إرث العفير — porte un héritage : des créations marocaines pensées pour durer, où chaque
              pièce raconte une histoire.
            </p>
            <a href={site.websites[1].href} target="_blank" rel="noopener noreferrer" className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-gold-deep hover:text-navy">
              <GlobeIcon className="h-4 w-4" /> {site.websites[1].label}
            </a>
          </article>
        </div>
      </section>

      {/* SERVICES */}
      <section className="bg-navy py-24 text-ivory">
        <div className="mx-auto max-w-6xl px-5">
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-luxe text-gold">Ce que nous faisons</p>
            <h2 className="mt-3 font-display text-4xl sm:text-5xl">Nos services</h2>
          </div>
          <div className="mt-14 grid gap-6 md:grid-cols-3">
            {services.map(({ icon: Icon, ...s }) => (
              <div key={s.en} className="rounded-2xl border border-gold/25 bg-white/[0.03] p-8 transition hover:border-gold/60 hover:bg-white/[0.06]">
                <div className="bg-gold-gradient flex h-14 w-14 items-center justify-center rounded-full text-ink">
                  <Icon className="h-7 w-7" />
                </div>
                <h3 className="mt-6 font-display text-2xl">{s.fr}</h3>
                <p className="mt-1 flex justify-between text-xs uppercase tracking-[0.2em] text-gold">
                  <span>{s.en}</span>
                  <span className="font-arabic text-base normal-case tracking-normal" dir="rtl" lang="ar">
                    {s.ar}
                  </span>
                </p>
                <p className="mt-5 text-sm leading-relaxed text-ivory/70">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-5 py-24">
        <div className="relative overflow-hidden rounded-3xl bg-ink px-8 py-16 text-center text-ivory sm:px-16">
          <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-gold/20 blur-3xl" />
          <HangerIcon className="mx-auto h-10 w-10 text-gold" />
          <h2 className="mt-6 font-display text-3xl sm:text-4xl">Revendeur ou particulier&nbsp;?</h2>
          <p className="mx-auto mt-4 max-w-xl text-ivory/70">
            Demandez nos arrivages, nos prix de gros ou passez nous voir à Qorea, Sidi Maarouf.
          </p>
          <p className="mt-3 font-arabic text-2xl text-gold" dir="rtl" lang="ar">
            اكتشف عالمنا
          </p>
          <Link
            href="/contact"
            className="bg-gold-gradient mt-8 inline-flex rounded-full px-10 py-3.5 text-sm font-bold uppercase tracking-[0.18em] text-ink transition hover:brightness-110"
          >
            Contactez-nous
          </Link>
        </div>
      </section>
    </>
  );
}
