"use client";

import Link from "next/link";
import { RequireArea } from "@/components/admin/AdminShell";
import ProductForm from "@/components/admin/ProductForm";
import { PageHeader } from "@/components/admin/ui";

export default function NewProductPage() {
  return (
    <RequireArea area="catalog">
      <Link href="/admin/produits" className="text-xs text-navy/60 hover:text-gold-deep">
        ← Produits
      </Link>
      <PageHeader title="Nouveau produit" />
      <ProductForm />
    </RequireArea>
  );
}
