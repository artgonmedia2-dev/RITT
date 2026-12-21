import Link from "next/link";

// La langue n'est pas disponible ici : textes trilingues.
export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-6 py-24 text-center">
      <p className="text-gold-gradient font-display text-7xl font-bold">404</p>
      <h1 className="mt-4 font-display text-2xl font-bold">Page introuvable · Page not found</h1>
      <p dir="rtl" lang="ar" className="mt-1 font-arabic text-xl">الصفحة غير موجودة</p>
      <div className="mt-8 flex justify-center gap-3 text-sm">
        <Link href="/fr" className="bg-gold-gradient rounded-full px-5 py-2.5 font-bold text-navy">Accueil</Link>
        <Link href="/en" className="rounded-full border border-gold px-5 py-2.5">Home</Link>
        <Link href="/ar" className="rounded-full border border-gold px-5 py-2.5">الرئيسية</Link>
      </div>
    </div>
  );
}
