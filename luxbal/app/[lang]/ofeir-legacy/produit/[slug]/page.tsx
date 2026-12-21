import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ProductView, { productMetadata } from "@/components/shop/ProductView";
import { isLang } from "@/lib/i18n";

export async function generateMetadata({ params }: PageProps<"/[lang]/ofeir-legacy/produit/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  return isLang(lang) ? productMetadata(lang, slug) : {};
}

export default async function ProductPage({ params }: PageProps<"/[lang]/ofeir-legacy/produit/[slug]">) {
  const { lang, slug } = await params;
  if (!isLang(lang)) notFound();
  return <ProductView lang={lang} slug={slug} universe="ofeir" />;
}
