import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { Amiri, Bodoni_Moda, Montserrat } from "next/font/google";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import WhatsAppFloat from "@/components/WhatsAppFloat";
import { CartProvider } from "@/components/shop/CartProvider";
import { CurrencyProvider } from "@/components/shop/CurrencyProvider";
import { ProProvider } from "@/components/shop/ProProvider";
import { getMenu, getSettings } from "@/lib/api";
import { contactInfo } from "@/lib/contact";
import { getDict } from "@/lib/dict";
import { LANGS, SITE_URL, dirOf, isLang } from "@/lib/i18n";
import { jsonLd, pageMeta } from "@/lib/seo";
import "../globals.css";

const bodoni = Bodoni_Moda({ subsets: ["latin"], variable: "--font-bodoni" });
const montserrat = Montserrat({ subsets: ["latin"], variable: "--font-montserrat" });
const amiri = Amiri({ subsets: ["arabic"], weight: ["400", "700"], variable: "--font-amiri" });

export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}

export const viewport: Viewport = { themeColor: "#0b1545" };

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = getDict(lang);
  const base = pageMeta(lang, "", `LUX BAL · OFEIR LEGACY — ${t.home.heroTitle}`, t.home.heroText);
  return {
    ...base,
    metadataBase: new URL(SITE_URL),
    title: { default: base.title as string, template: "%s · LUX BAL" },
    icons: { icon: "/brand/lb-monogram.png", apple: "/brand/lb-monogram.png" },
  };
}

export default async function LangLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = getDict(lang);
  const [settings, menu] = await Promise.all([getSettings(), getMenu(lang)]);
  const c = contactInfo(settings, lang);

  const org = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["Organization", "ClothingStore"],
        "@id": `${SITE_URL}/#org`,
        name: "LUX BAL",
        alternateName: ["LUXBAL", "OFEIR LEGACY", "لوكس بال"],
        url: SITE_URL,
        logo: `${SITE_URL}/brand/luxbal-logo.png`,
        image: `${SITE_URL}/brand/carte-recto.jpg`,
        slogan: "Le LUX des vêtements d'occasion",
        telephone: c.phones[0]?.tel,
        address: { "@type": "PostalAddress", streetAddress: "Qorea, Sidi Maarouf 03 rue 06", addressLocality: "Casablanca", addressCountry: "MA" },
        sameAs: c.socials.map((s) => s.href),
        brand: [{ "@type": "Brand", name: "OFEIR LEGACY", url: "https://www.ofeirlegacy.com" }],
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: SITE_URL,
        name: "LUX BAL",
        inLanguage: lang,
        publisher: { "@id": `${SITE_URL}/#org` },
        potentialAction: { "@type": "SearchAction", target: `${SITE_URL}/${lang}/recherche?q={q}`, "query-input": "required name=q" },
      },
    ],
  };

  return (
    <html lang={lang} dir={dirOf(lang)} className={`${bodoni.variable} ${montserrat.variable} ${amiri.variable}`}>
      <body className={`flex min-h-screen flex-col antialiased ${lang === "ar" ? "font-arabic" : ""}`}>
        <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(org)} />
        <CurrencyProvider>
          <ProProvider>
            <CartProvider>
              <Header lang={lang} t={t} menu={menu} announcement={settings?.announcement?.[lang]} />
              <main className="flex-1">{children}</main>
              <Footer lang={lang} t={t} menu={menu} settings={settings} />
              <WhatsAppFloat phone={c.whatsapp} text={lang === "ar" ? "مرحباً لوكس بال" : lang === "en" ? "Hello LUX BAL" : "Bonjour LUX BAL"} label="WhatsApp" />
            </CartProvider>
          </ProProvider>
        </CurrencyProvider>
      </body>
    </html>
  );
}
