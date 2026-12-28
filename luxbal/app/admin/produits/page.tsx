"use client";

import Link from "next/link";
import { useState } from "react";
import { RequireArea } from "@/components/admin/AdminShell";
import { useApi } from "@/components/admin/AuthProvider";
import { categoryOptions, nameOf, useCategories, useCollections } from "@/components/admin/catalog";
import { useConfirm } from "@/components/admin/Confirm";
import { useDebounced, useResource } from "@/components/admin/hooks";
import { useToast } from "@/components/admin/Toast";
import { Badge, Button, Card, Empty, ErrorBox, LinkButton, Loading, PageHeader, Pagination, Select, StatusBadge, Table, Td, TextInput } from "@/components/admin/ui";
import { errorMessage, qs } from "@/lib/admin/api";
import { CONDITION, GRADE, entries, labelFor, money, PRICE_MODE, PRODUCT_STATUS, qtyUnit, SALE_UNIT, unitName } from "@/lib/admin/format";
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
  const [category, setCategory] = useState("");
  const [collection, setCollection] = useState("");
  const [unit, setUnit] = useState("");
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState<number[]>([]);
  const dq = useDebounced(q);
  const cats = useCategories();
  const cols = useCollections();
  const path = `/api/admin/products${qs({ q: dq.trim(), status, category, collection, sale_unit: unit, page, per_page: 50 })}`;
  const { data, error, loading, reload } = useResource<Paginated<Product>>(path);

  const filter = (fn: (v: string) => void) => (v: string) => {
    fn(v);
    setPage(1);
    setPicked([]);
  };
  const ids = data?.items.map((p) => p.id) ?? [];
  const allPicked = ids.length > 0 && ids.every((id) => picked.includes(id));

  return (
    <>
      <PageHeader
        title="Produits"
        subtitle={data ? `${data.total} article${data.total > 1 ? "s" : ""}` : "Catalogue LUX BAL & Ofeir Legacy"}
        actions={
          <LinkButton href="/admin/produits/nouveau" variant="gold">
            + Nouveau produit
          </LinkButton>
        }
      />
      <Card padded={false}>
        <div className="grid gap-3 border-b border-navy/10 p-3 sm:grid-cols-2 lg:grid-cols-[1fr_auto_auto_auto_auto]">
          <TextInput value={q} onChange={filter(setQ)} placeholder="Rechercher (nom, SKU, marque, couleur…)" type="search" aria-label="Recherche" />
          <Select value={category} onChange={filter(setCategory)} placeholder="Toutes catégories" options={categoryOptions(cats.data, (c) => !c.link, (c) => c.path)} aria-label="Catégorie" />
          <Select value={collection} onChange={filter(setCollection)} placeholder="Toutes saisons" options={(cols.data ?? []).map((c) => ({ value: c.slug, label: nameOf(c) }))} aria-label="Saison ou collection" />
          <Select value={unit} onChange={filter(setUnit)} placeholder="Tous types de vente" options={entries(SALE_UNIT).map(([value, label]) => ({ value, label }))} aria-label="Type de vente" />
          <Select value={status} onChange={filter(setStatus)} placeholder="Tous statuts" options={entries(PRODUCT_STATUS).map(([v, l]) => ({ value: v, label: l.label }))} aria-label="Statut" />
        </div>
        {picked.length > 0 && (
          <BulkBar
            ids={picked}
            categories={categoryOptions(cats.data, (c) => !c.link)}
            collections={(cols.data ?? []).map((c) => ({ value: String(c.id), label: nameOf(c) }))}
            onClear={() => setPicked([])}
            onDone={() => {
              setPicked([]);
              reload();
            }}
          />
        )}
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
              <Table
                head={[
                  <input
                    key="all"
                    type="checkbox"
                    className="h-4 w-4 accent-[#0b1545]"
                    aria-label="Tout sélectionner sur cette page"
                    checked={allPicked}
                    onChange={() => setPicked(allPicked ? picked.filter((id) => !ids.includes(id)) : [...new Set([...picked, ...ids])])}
                  />,
                  "",
                  "Produit",
                  "SKU",
                  "État",
                  "Prix",
                  "Stock",
                  "Statut",
                ]}
              >
                {data.items.map((p) => (
                  <tr key={p.id} className={picked.includes(p.id) ? "bg-gold/10" : "hover:bg-cream/50"}>
                    <Td className="w-8">
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-[#0b1545]"
                        aria-label={`Sélectionner ${p.name}`}
                        checked={picked.includes(p.id)}
                        onChange={() => setPicked(picked.includes(p.id) ? picked.filter((x) => x !== p.id) : [...picked, p.id])}
                      />
                    </Td>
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
                        {p.sale_unit !== "piece" && <Badge tone="blue">{SALE_UNIT[p.sale_unit]}</Badge>}
                        {p.featured && <Badge tone="gold">★ Vedette</Badge>}
                      </div>
                    </Td>
                    <Td className="font-mono text-xs">{p.sku}</Td>
                    <Td className="whitespace-nowrap text-xs">
                      {CONDITION[p.condition]}
                      {p.grade && <span className="text-navy/55"> · {GRADE[p.grade]}</span>}
                    </Td>
                    <Td className="whitespace-nowrap tabular-nums">
                      {p.price_mode === "quote" ? (
                        "Sur devis"
                      ) : p.on_sale ? (
                        <>
                          <span className="font-semibold text-red-700">{money(p.effective_price)}</span> <span className="text-xs text-navy/45 line-through">{money(p.price)}</span>
                        </>
                      ) : (
                        <>
                          {money(p.price)}
                          {p.sale_unit !== "piece" && ` / ${unitName(p.sale_unit)}`}
                        </>
                      )}
                      {p.price_mode === "pro" && <span className="block text-[11px] text-navy/55">{PRICE_MODE.pro}</span>}
                    </Td>
                    <Td className="whitespace-nowrap tabular-nums">
                      {p.unique_piece ? (
                        <span className="text-xs text-navy/55">Pièce unique</span>
                      ) : (
                        <span className={p.availability === "low" ? "font-semibold text-amber-700" : p.quantity <= 0 ? "font-semibold text-red-700" : ""}>{qtyUnit(p.quantity, p.sale_unit)}</span>
                      )}
                    </Td>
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

type Opt = { value: string; label: string };

/** Changer de saison, de rayon ou de statut pour plusieurs produits d'un coup. */
function BulkBar({ ids, categories, collections, onClear, onDone }: { ids: number[]; categories: Opt[]; collections: Opt[]; onClear: () => void; onDone: () => void }) {
  const api = useApi();
  const toast = useToast();
  const confirm = useConfirm();
  const [action, setAction] = useState("add_collection");
  const [target, setTarget] = useState("");
  const [busy, setBusy] = useState(false);
  const targets: Opt[] = action === "status" ? [{ value: "available", label: "Publié" }, { value: "draft", label: "Brouillon" }, { value: "archived", label: "Désactivé" }] : action.endsWith("collection") ? collections : categories;
  const n = ids.length;

  const run = async () => {
    if (action === "status" && target !== "available") {
      const ok = await confirm({
        title: "Retirer du site",
        message: `${n} produit(s) ne seront plus visibles sur le site. Vous pourrez les republier à tout moment.`,
        confirmLabel: "Continuer",
      });
      if (!ok) return;
    }
    setBusy(true);
    try {
      await api.post("/api/admin/products/bulk", { ids, [action]: action === "status" ? target : Number(target) });
      toast.success(`${n} produit(s) mis à jour.`);
      onDone();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-gold/40 bg-gold/10 p-3 text-sm">
      <strong className="mr-1">{n} sélectionné(s)</strong>
      <div>
        <Select
          value={action}
          onChange={(v) => {
            setAction(v);
            setTarget("");
          }}
          aria-label="Action"
          options={[
            { value: "add_collection", label: "Ajouter à la saison / collection" },
            { value: "remove_collection", label: "Retirer de la saison / collection" },
            { value: "add_category", label: "Montrer aussi dans le rayon" },
            { value: "remove_category", label: "Retirer du rayon secondaire" },
            { value: "status", label: "Changer le statut" },
          ]}
        />
      </div>
      <div className="max-w-64">
        <Select value={target} onChange={setTarget} placeholder="— Choisir —" options={targets} aria-label="Valeur" />
      </div>
      <Button onClick={run} loading={busy} disabled={!target}>
        Appliquer
      </Button>
      <Button variant="ghost" onClick={onClear}>
        Annuler
      </Button>
    </div>
  );
}
