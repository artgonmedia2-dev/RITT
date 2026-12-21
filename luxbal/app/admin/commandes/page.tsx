"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { RequireArea } from "@/components/admin/AdminShell";
import { useDebounced, useResource } from "@/components/admin/hooks";
import { Badge, Card, Empty, ErrorBox, Loading, PageHeader, Pagination, Select, StatusBadge, Table, Td, TextInput } from "@/components/admin/ui";
import { qs } from "@/lib/admin/api";
import { dateTime, entries, labelFor, money, ORDER_STATUS, PAYMENT_STATUS } from "@/lib/admin/format";
import type { Order, Paginated } from "@/lib/admin/types";

export default function OrdersPage() {
  return (
    <RequireArea area="orders">
      <Suspense fallback={<Loading />}>
        <OrderList />
      </Suspense>
    </RequireArea>
  );
}

const PER_PAGE = 50;

function OrderList() {
  const sp = useSearchParams();
  const router = useRouter();
  const [status, setStatus] = useState(sp.get("status") ?? "");
  const [payment, setPayment] = useState(sp.get("payment_status") ?? "");
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  const { data, error, loading, reload } = useResource<Paginated<Order>>(`/api/admin/orders${qs({ status, payment_status: payment, q: dq.trim(), page })}`);

  const update = (next: { status?: string; payment?: string }) => {
    const s = next.status ?? status;
    const p = next.payment ?? payment;
    setStatus(s);
    setPayment(p);
    setPage(1);
    router.replace(`/admin/commandes${qs({ status: s, payment_status: p })}`, { scroll: false });
  };

  const pages = data ? Math.max(1, Math.ceil(data.total / PER_PAGE)) : 1;

  return (
    <>
      <PageHeader title="Commandes" subtitle="Paiement par virement : vérifiez les virements déclarés puis passez le paiement à « Payé »." />
      <div className="mb-3 flex flex-wrap gap-2">
        <QuickFilter active={payment === "to_verify"} onClick={() => update({ payment: payment === "to_verify" ? "" : "to_verify" })}>
          Paiements à vérifier
        </QuickFilter>
        <QuickFilter active={status === "new"} onClick={() => update({ status: status === "new" ? "" : "new" })}>
          Nouvelles
        </QuickFilter>
        <QuickFilter active={status === "preparing"} onClick={() => update({ status: status === "preparing" ? "" : "preparing" })}>
          En préparation
        </QuickFilter>
      </div>
      <Card padded={false}>
        <div className="grid gap-3 border-b border-navy/10 p-3 sm:grid-cols-[1fr_auto_auto]">
          <TextInput
            type="search"
            value={q}
            onChange={(v) => {
              setQ(v);
              setPage(1);
            }}
            placeholder="N° de commande, e-mail ou nom du client"
            aria-label="Recherche"
          />
          <Select value={status} onChange={(v) => update({ status: v })} placeholder="Tous statuts" options={entries(ORDER_STATUS).map(([v, l]) => ({ value: v, label: l.label }))} aria-label="Statut" />
          <Select value={payment} onChange={(v) => update({ payment: v })} placeholder="Tous paiements" options={entries(PAYMENT_STATUS).map(([v, l]) => ({ value: v, label: l.label }))} aria-label="Paiement" />
        </div>
        {error && (
          <div className="p-3">
            <ErrorBox message={error} onRetry={reload} />
          </div>
        )}
        {loading && !data ? (
          <Loading />
        ) : data && data.items.length === 0 ? (
          <Empty>Aucune commande.</Empty>
        ) : (
          data && (
            <div className={loading ? "opacity-60" : ""}>
              <Table head={["N°", "Date", "Client", "Pays", "Articles", "Total", "Statut", "Paiement"]}>
                {data.items.map((o) => (
                  <tr key={o.id} className={`hover:bg-cream/50 ${o.payment_status === "to_verify" ? "bg-amber-50/60" : ""}`}>
                    <Td className="font-mono text-xs">
                      <Link href={`/admin/commandes/${o.id}`} className="font-semibold text-navy hover:text-gold-deep hover:underline">
                        {o.number}
                      </Link>
                    </Td>
                    <Td className="whitespace-nowrap text-xs text-navy/70">{dateTime(o.created_at)}</Td>
                    <Td>
                      <div>{o.customer?.name}</div>
                      <div className="text-[11px] text-navy/50">{o.email}</div>
                    </Td>
                    <Td className="text-xs">{o.customer?.country}</Td>
                    <Td className="tabular-nums">{o.items.reduce((n, i) => n + i.qty, 0)}</Td>
                    <Td className="whitespace-nowrap tabular-nums">
                      {money(o.total)}
                      {o.shipping_to_confirm && (
                        <div>
                          <Badge tone="amber">Livraison à confirmer</Badge>
                        </div>
                      )}
                    </Td>
                    <Td>
                      <StatusBadge label={labelFor(ORDER_STATUS, o.status)} />
                    </Td>
                    <Td>
                      <StatusBadge label={labelFor(PAYMENT_STATUS, o.payment_status)} />
                    </Td>
                  </tr>
                ))}
              </Table>
            </div>
          )
        )}
        {data && <Pagination page={page} pages={pages} total={data.total} onChange={setPage} />}
      </Card>
    </>
  );
}

function QuickFilter({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-3 py-1 text-xs transition ${active ? "border-navy bg-navy text-ivory" : "border-navy/20 bg-white text-navy/70 hover:border-gold"}`}
    >
      {children}
    </button>
  );
}
