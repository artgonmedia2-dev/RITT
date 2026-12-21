import type { Metadata } from "next";
import { Bodoni_Moda, Montserrat } from "next/font/google";
import AdminRoot from "@/components/admin/AdminShell";
import "../globals.css";

const bodoni = Bodoni_Moda({ subsets: ["latin"], variable: "--font-bodoni" });
const montserrat = Montserrat({ subsets: ["latin"], variable: "--font-montserrat" });

export const metadata: Metadata = {
  title: { default: "Administration · LUX BAL", template: "%s · Admin LUX BAL" },
  robots: { index: false, follow: false },
  icons: { icon: "/brand/lb-monogram.png" },
};

export default function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr" className={`${bodoni.variable} ${montserrat.variable}`}>
      <body className="min-h-screen bg-ivory antialiased">
        <AdminRoot>{children}</AdminRoot>
      </body>
    </html>
  );
}
