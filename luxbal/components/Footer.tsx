import Image from "next/image";
import Link from "next/link";
import { site } from "@/lib/site";
import { PhoneIcon, PinIcon, SocialIcon } from "./Icons";

export default function Footer() {
  return (
    <footer className="bg-ink text-ivory/80">
      <div className="gold-rule" />
      <div className="mx-auto grid max-w-6xl gap-12 px-5 py-14 md:grid-cols-3">
        <div>
          <div className="flex items-center gap-3">
            <Image src="/brand/lb-monogram.png" alt="LUX BAL" width={56} height={58} className="h-14 w-auto" />
            <span className="h-10 w-px bg-gold/70" />
            <Image src="/brand/ofeir-monogram.png" alt="Ofeir Legacy" width={56} height={57} className="h-14 w-auto" />
          </div>
          <p className="mt-5 font-arabic text-2xl text-gold" dir="rtl" lang="ar">
            {site.tagline.ar}
          </p>
          <p className="mt-1 text-xs uppercase tracking-luxe text-gold/80">{site.tagline.en}</p>
        </div>

        <div className="space-y-4 text-sm">
          <h3 className="text-xs font-semibold uppercase tracking-luxe text-gold">Contact</h3>
          {site.phones.map((p) => (
            <a key={p.tel} href={`tel:${p.tel}`} className="flex items-center gap-3 hover:text-gold-light">
              <PhoneIcon className="h-4 w-4 text-gold" />
              {p.display} <span className="text-ivory/50">· {p.name}</span>
            </a>
          ))}
          <p className="flex items-start gap-3">
            <PinIcon className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
            <span>
              {site.address.fr}
              <br />
              <span className="font-arabic text-base" dir="rtl" lang="ar">
                {site.address.ar}
              </span>
            </span>
          </p>
        </div>

        <div className="space-y-4 text-sm">
          <h3 className="text-xs font-semibold uppercase tracking-luxe text-gold">Suivez-nous</h3>
          {site.socials.map((s) => (
            <a key={s.network} href={s.href} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 hover:text-gold-light">
              <SocialIcon network={s.network} className="h-4 w-4 text-gold" />
              {s.label}
            </a>
          ))}
          <div className="flex gap-6 pt-2 text-xs uppercase tracking-[0.2em]">
            <Link href="/" className="hover:text-gold-light">Accueil</Link>
            <Link href="/contact" className="hover:text-gold-light">Contact</Link>
          </div>
        </div>
      </div>
      <div className="border-t border-gold/15 py-5 text-center text-xs text-ivory/45">
        © {new Date().getFullYear()} LUX BAL · Ofeir Legacy — {site.slogan}
      </div>
    </footer>
  );
}
