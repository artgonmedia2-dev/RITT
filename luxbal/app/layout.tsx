import type { Metadata } from "next";
import { Amiri, Bodoni_Moda, Montserrat } from "next/font/google";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import "./globals.css";

const bodoni = Bodoni_Moda({ subsets: ["latin"], variable: "--font-bodoni" });
const montserrat = Montserrat({ subsets: ["latin"], variable: "--font-montserrat" });
const amiri = Amiri({ subsets: ["arabic"], weight: ["400", "700"], variable: "--font-amiri" });

export const metadata: Metadata = {
  title: {
    default: "LUX BAL · Ofeir Legacy — Vêtements d'occasion et neufs",
    template: "%s · LUX BAL",
  },
  description:
    "LUX BAL, le LUX des vêtements d'occasion : vêtements d'occasion et neufs, européens et anglais. Gros, détail, importation & exportation à Casablanca. Avec Ofeir Legacy, marque marocaine de vêtements.",
  icons: { icon: "/brand/lb-monogram.png" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr" className={`${bodoni.variable} ${montserrat.variable} ${amiri.variable}`}>
      <body className="flex min-h-screen flex-col antialiased">
        <Header />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
