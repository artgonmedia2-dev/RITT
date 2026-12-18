import type { Metadata } from "next";
import ContactForm from "@/components/ContactForm";
import { GlobeIcon, PhoneIcon, PinIcon, SocialIcon, WhatsAppIcon } from "@/components/Icons";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contact",
  description: "Contactez LUX BAL et Ofeir Legacy : téléphone, WhatsApp, adresse à Qorea, Sidi Maarouf, et réseaux sociaux.",
};

export default function ContactPage() {
  const mapSrc = `https://www.google.com/maps?q=${encodeURIComponent(site.address.mapsQuery)}&output=embed`;

  return (
    <>
      <section className="bg-ink py-20 text-center text-ivory">
        <p className="text-xs font-semibold uppercase tracking-luxe text-gold">Scan to connect with us</p>
        <h1 className="mt-4 font-display text-5xl sm:text-6xl">Contact</h1>
        <p className="mt-4 font-arabic text-3xl text-gold-gradient" dir="rtl" lang="ar">
          اكتشف عالمنا
        </p>
        <div className="gold-rule mx-auto mt-8 w-64" />
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20">
        <div className="grid gap-6 md:grid-cols-2">
          {site.phones.map((p) => (
            <div key={p.tel} className="flex items-center gap-5 rounded-3xl border border-gold/30 bg-ivory p-7 shadow-sm">
              <div className="bg-gold-gradient flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-ink">
                <PhoneIcon className="h-6 w-6" />
              </div>
              <div className="flex-1">
                <p className="flex items-baseline gap-3">
                  <span className="font-display text-2xl">{p.name}</span>
                  <span className="font-arabic text-xl text-gold-deep" lang="ar">{p.nameAr}</span>
                </p>
                <a href={`tel:${p.tel}`} className="mt-1 block text-lg font-medium hover:text-gold-deep">
                  {p.display}
                </a>
              </div>
              <a
                href={`https://wa.me/${p.wa}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`WhatsApp ${p.name}`}
                className="flex h-12 w-12 items-center justify-center rounded-full border border-gold/50 text-gold-deep transition hover:bg-gold hover:text-ink"
              >
                <WhatsAppIcon className="h-6 w-6" />
              </a>
            </div>
          ))}
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-3">
          <div className="rounded-3xl border border-gold/30 bg-ivory p-7 md:col-span-1">
            <PinIcon className="h-7 w-7 text-gold" />
            <h2 className="mt-4 text-xs font-bold uppercase tracking-luxe text-gold-deep">Adresse</h2>
            <p className="mt-3 text-lg">{site.address.fr}</p>
            <p className="mt-1 font-arabic text-xl" dir="rtl" lang="ar">{site.address.ar}</p>
          </div>
          <div className="rounded-3xl border border-gold/30 bg-ivory p-7">
            <GlobeIcon className="h-7 w-7 text-gold" />
            <h2 className="mt-4 text-xs font-bold uppercase tracking-luxe text-gold-deep">Sites web</h2>
            {site.websites.map((w) => (
              <a key={w.href} href={w.href} target="_blank" rel="noopener noreferrer" className="mt-3 block text-lg hover:text-gold-deep">
                {w.label}
              </a>
            ))}
          </div>
          <div className="rounded-3xl bg-ink p-7 text-ivory">
            <h2 className="text-xs font-bold uppercase tracking-luxe text-gold">Réseaux sociaux</h2>
            <ul className="mt-4 space-y-4">
              {site.socials.map((s) => (
                <li key={s.network}>
                  <a href={s.href} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 hover:text-gold-light">
                    <SocialIcon network={s.network} className="h-5 w-5 text-gold" />
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-16 grid gap-10 lg:grid-cols-5">
          <div id="ecrire" className="scroll-mt-28 lg:col-span-3">
            <p className="text-xs font-semibold uppercase tracking-luxe text-gold-deep">Écrivez-nous</p>
            <h2 className="mt-3 font-display text-4xl">Une demande, une commande&nbsp;?</h2>
            <p className="mb-8 mt-3 text-navy/70">Remplissez le formulaire : votre message s&apos;ouvre directement dans WhatsApp.</p>
            <ContactForm />
          </div>
          <div className="overflow-hidden rounded-3xl border border-gold/30 shadow-sm lg:col-span-2">
            <iframe
              title="Carte — LUX BAL, Sidi Maarouf"
              src={mapSrc}
              className="h-full min-h-[420px] w-full"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
        </div>
      </section>
    </>
  );
}
