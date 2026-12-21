"use client";

import Link from "next/link";
import { useState } from "react";
import { RequireArea } from "@/components/admin/AdminShell";
import { useDebounced, useResource } from "@/components/admin/hooks";
import { Badge, Card, Empty, ErrorBox, LinkButton, Loading, PageHeader, Pagination, Select, StatusBadge, Table, Td, TextInput } from "@/components/admin/ui";
import { qs } from "@/lib/admin/api";
import { CONDITION, GRADE, entries, labelFor, money, PRODUCT_STATUS, UNIVERSE } from "@/lib/admin/format";
import type { Paginated, Product } from "@/lib/admin/types";

export default function ProductsPage() {
  return (
    <RequireArea area="catalog">
      <ProductList />
    </RequireArea>
  );
}

function ProductList() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [universe, setUniverse] = useState("");
  const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  const path = `/api/admin/products${qs({ q: dq.trim(), status, universe, page, per_page: 50 })}`;
  const { data, error, loading, reload } = useResource<Paginated<Product>>(path);

  const filter = (fn: (v: string) => void) => (v: string) => {
    fn(v);
    setPage(1);
  };

  return (
    <>
      <PageHeader
        title="Produits"
        subtitle={data ? `${data.total} article${data.total > 1 ? "s" : ""}` : "Catalogue LUX BAL & Ofeir Legacy"}
        actions={<LinkButton href="/admin/produits/nouveau" variant="gold">+ Nouveau produit</LinkButton>}
      />
      <Card padded={false}>
        <div className="grid gap-3 border-b border-navy/10 p-3 sm:grid-cols-[1fr_auto_auto]">
          <TextInput value={q} onChange={filter(setQ)} placeholder="Rechercher (nom, SKU, marque, couleur…)" type="search" aria-label="Recherche" />
          <Select value={status} onChange={filter(setStatus)} placeholder="Tous statuts" options={entries(PRODUCT_STATUS).map(([v, l]) => ({ value: v, label: l.label }))} aria-label="Statut" />
          <Select value={universe} onChange={filter(setUniverse)} placeholder="Tous univers" options={entries(UNIVERSE).map(([v, l]) => ({ value: v, label: l }))} aria-label="Univers" />
        </div>
        {error && (
          <div className="p-3">
            <ErrorBox message={error} onRetry={reload} />
          </div>
        )}
        {loading && !data ? (
          <Loading />
        ) : data && data.items.length === 0 ? (
          <Empty>Aucun produit ne correspond à ces critères.</Empty>
        ) : (
          data && (
            <div className={loading ? "opacity-60 transition-opacity" : ""}>
              <Table head={["", "Produit", "SKU", "Univers", "État", "Prix", "Stock", "Statut"]}>
                {data.items.map((p) => (
                  <tr key={p.id} className="hover:bg-cream/50">
                    <Td className="w-14">
                      {p.images[0] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.images[0]} alt="" className="h-12 w-10 rounded bg-cream object-cover" loading="lazy" />
                      ) : (
                        <div className="h-12 w-10 rounded bg-cream" />
                      )}
                    </Td>
                    <Td>
                      <Link href={`/admin/produits/${p.id}`} className="font-medium text-navy hover:text-gold-deep hover:underline">
                        {p.name}
                      </Link>
                      <div className="mt-0.5 flex flex-wrap gap-1 text-[11px] text-navy/55">
                        {p.brand && <span>{p.brand}</span>}
                        {p.category && <span>· {p.category.name}</span>}
                        {p.featured && <Badge tone="gold">★ Vedette</Badge>}
                      </div>
                    </Td>
                    <Td className="font-mono text-xs">{p.sku}</Td>
                    <Td className="whitespace-nowrap text-xs">{UNIVERSE[p.universe] ?? p.universe}</Td>
                    <Td className="whitespace-nowrap text-xs">
                      {CONDITION[p.condition]}
                      {p.grade && <span className="text-navy/55"> · {GRADE[p.grade]}</span>}
                    </Td>
                    <Td className="whitespace-nowrap tabular-nums">
                      {p.on_sale ? (
                        <>
                          <span className="font-semibold text-red-700">{money(p.effective_price)}</span>{" "}
                          <span className="text-xs text-navy/45 line-through">{money(p.price)}</span>
                        </>
                      ) : (
                        money(p.price)
                      )}
                    </Td>
                    <Td className="tabular-nums">{p.unique_piece ? <span className="text-xs text-navy/55">Pièce unique</span> : p.quantity}</Td>
                    <Td>
                      <StatusBadge label={labelFor(PRODUCT_STATUS, p.status)} />
                    </Td>
                  </tr>
                ))}
              </Table>
            </div>
          )
        )}
        {data && <Pagination page={data.page} pages={data.pages ?? 1} total={data.total} onChange={setPage} />}
      </Card>
    </>
  );
}
