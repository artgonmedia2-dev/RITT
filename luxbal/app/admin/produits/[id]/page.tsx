"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { RequireArea } from "@/components/admin/AdminShell";
import { useResource } from "@/components/admin/hooks";
import ProductForm from "@/components/admin/ProductForm";
import { ErrorBox, Loading, PageHeader, StatusBadge } from "@/components/admin/ui";
import { labelFor, PRODUCT_STATUS } from "@/lib/admin/format";
import type { Product } from "@/lib/admin/types";

export default function EditProductPage() {
  return (
    <RequireArea area="catalog">
      <EditProduct />
    </RequireArea>
  );
}

function EditProduct() {
  const { id } = useParams<{ id: string }>();
  const { data, error, loading, reload, setData } = useResource<Product>(`/api/admin/products/${encodeURIComponent(id)}`);
  return (
    <>
      <Link href="/admin/produits" className="text-xs text-navy/60 hover:text-gold-deep">
        ← Produits
      </Link>
      {loading && !data && <Loading />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {data && (
        <>
          <PageHeader
            title={data.i18n?.fr?.name || data.sku}
            subtitle={
              <span className="flex flex-wrap items-center gap-2">
                <span className="font-mono">{data.sku}</span>
                <StatusBadge label={labelFor(PRODUCT_STATUS, data.status)} />
              </span>
            }
          />
          <ProductForm key={data.id} product={data} onSaved={setData} />
        </>
      )}
    </>
  );
}
