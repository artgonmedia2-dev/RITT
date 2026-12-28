"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { RequireArea } from "@/components/admin/AdminShell";
import { useAuth } from "@/components/admin/AuthProvider";
import { useResource } from "@/components/admin/hooks";
import { Card, Empty, ErrorBox, Loading, PageHeader, StatusBadge, Table, Tabs, Td } from "@/components/admin/ui";
import { dateTime, entries, money, ORDER_STATUS, PAYMENT_STATUS, PRODUCT_STATUS, qtyUnit, QUOTE_STATUS, UNIVERSE, labelFor } from "@/lib/admin/format";
import { can } from "@/lib/admin/roles";
import type { Stats, ViewStats } from "@/lib/admin/types";

function Kpi({ label, value, sub, highlight, href }: { label: string; value: React.ReactNode; sub?: React.ReactNode; highlight?: boolean; href?: string }) {
  const body = (
    <div
      className={`h-full rounded-lg border p-4 shadow-sm transition ${
        highlight ? "border-amber-400 bg-amber-50 ring-2 ring-amber-300/60" : "border-navy/10 bg-white"
      } ${href ? "hover:border-gold" : ""}`}
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-navy/55">{label}</p>
      <p className={`mt-2 font-display text-2xl sm:text-3xl ${highlight ? "text-amber-900" : "text-navy"}`}>{value}</p>
      {sub && <p className="mt-1 text-xs text-navy/55">{sub}</p>}
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

function Bars({ rows }: { rows: { label: React.ReactNode; n: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  if (!rows.length) return <Empty>Aucune donnée.</Empty>;
  return (
    <ul className="space-y-2">
      {rows.map((r, i) => (
        <li key={i} className="grid grid-cols-[minmax(0,9rem)_1fr_2.5rem] items-center gap-3 text-sm">
          <span className="truncate">{r.label}</span>
          <span className="h-2 overflow-hidden rounded-full bg-navy/5">
            <span className="block h-full rounded-full bg-gold-gradient" style={{ width: `${(r.n / max) * 100}%` }} />
          </span>
          <span className="text-right tabular-nums text-navy/70">{r.n}</span>
        </li>
      ))}
    </ul>
  );
}

export default function DashboardPage() {
  return (
    <RequireArea area="dashboard">
      <Dashboard />
    </RequireArea>
  );
}

/** Pages les plus consultées, comptées sans cookie ni donnée personnelle. */
function Views() {
  const [kind, setKind] = useState<"products" | "categories" | "collections">("products");
  const { data, error, loading, reload } = useResource<ViewStats>("/api/admin/views?days=30");
  return (
    <Card title="Pages les plus vues — 30 derniers jours">
      <Tabs
        value={kind}
        onChange={setKind}
        tabs={[
          { value: "products", label: "Produits" },
          { value: "categories", label: "Catégories" },
          { value: "collections", label: "Saisons et collections" },
        ]}
      />
      {error ? <ErrorBox message={error} onRetry={reload} /> : loading && !data ? <Loading /> : <Bars rows={(data?.[kind] ?? []).map((v) => ({ label: <span title={v.name}>{v.name}</span>, n: v.views }))} />}
    </Card>
  );
}

function Dashboard() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useResource<Stats>("/api/admin/stats");
  const showOrders = can(user?.role, "orders");
  const showCatalog = can(user?.role, "catalog");

  const agg = useMemo(() => {
    if (!data) return null;
    const byStatus: Record<string, number> = {};
    const byPayment: Record<string, number> = {};
    let totalOrders = 0;
    for (const o of data.orders) {
      byStatus[o.status] = (byStatus[o.status] ?? 0) + o.n;
      byPayment[o.payment_status] = (byPayment[o.payment_status] ?? 0) + o.n;
      totalOrders += o.n;
    }
    const prodStatus: Record<string, number> = {};
    const prodUniverse: Record<string, number> = {};
    for (const p of data.products) {
      prodStatus[p.status] = (prodStatus[p.status] ?? 0) + p.n;
      prodUniverse[p.universe] = (prodUniverse[p.universe] ?? 0) + p.n;
    }
    const quotes: Record<string, number> = {};
    for (const q of data.quotes) quotes[q.status] = q.n;
    return { byStatus, byPayment, totalOrders, prodStatus, prodUniverse, quotes };
  }, [data]);

  return (
    <>
      <PageHeader title={`Bonjour${user?.name ? `, ${user.name.split(" ")[0]}` : ""}`} subtitle="Vue d'ensemble de l'activité LUX BAL & Ofeir Legacy" />
      {loading && !data && <Loading />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {data && agg && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi
              label="Paiements à vérifier"
              value={agg.byPayment.to_verify ?? 0}
              sub="Virements déclarés par les clients"
              highlight={(agg.byPayment.to_verify ?? 0) > 0}
              href={showOrders ? "/admin/commandes?payment_status=to_verify" : undefined}
            />
            <Kpi label="CA encaissé — ce mois" value={money(data.revenue.month_total)} sub={`Total encaissé : ${money(data.revenue.paid_total)}`} />
            <Kpi
              label="Commandes"
              value={agg.totalOrders}
              sub={`${agg.byStatus.new ?? 0} nouvelle(s) · ${agg.byStatus.preparing ?? 0} en préparation`}
              href={showOrders ? "/admin/commandes" : undefined}
            />
            <Kpi
              label="Devis reçus"
              value={agg.quotes.received ?? 0}
              sub={`${agg.quotes.in_progress ?? 0} en cours de traitement`}
              highlight={(agg.quotes.received ?? 0) > 0}
              href={showOrders ? "/admin/devis?status=received" : undefined}
            />
          </div>
          {!!data.pro_pending && showOrders && (
            <Link href="/admin/clients-pro" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-400 bg-amber-50 px-4 py-3 text-sm text-amber-900 hover:border-gold">
              <span>
                <strong>{data.pro_pending}</strong> demande(s) de compte professionnel à valider
              </span>
              <span className="font-medium underline">Examiner</span>
            </Link>
          )}

          <div className="grid gap-6 lg:grid-cols-3">
            <Card title="Commandes par statut">
              <Bars rows={entries(ORDER_STATUS).map(([k, l]) => ({ label: <StatusBadge label={l} />, n: agg.byStatus[k] ?? 0 }))} />
            </Card>
            <Card title="Paiements">
              <Bars rows={entries(PAYMENT_STATUS).map(([k, l]) => ({ label: <StatusBadge label={l} />, n: agg.byPayment[k] ?? 0 }))} />
            </Card>
            <Card title="Demandes de devis">
              <Bars rows={entries(QUOTE_STATUS).map(([k, l]) => ({ label: <StatusBadge label={l} />, n: agg.quotes[k] ?? 0 }))} />
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card title="Produits par statut">
              <Bars rows={entries(PRODUCT_STATUS).map(([k, l]) => ({ label: <StatusBadge label={l} />, n: agg.prodStatus[k] ?? 0 }))} />
            </Card>
            <Card title="Produits par univers">
              <Bars rows={entries(UNIVERSE).map(([k, l]) => ({ label: l, n: agg.prodUniverse[k] ?? 0 }))} />
            </Card>
            <Card title="Stock limité (hors pièces uniques)" padded={false}>
              {data.low_stock.length === 0 ? (
                <Empty>Aucun article en stock faible.</Empty>
              ) : (
                <ul className="divide-y divide-navy/5 text-sm">
                  {data.low_stock.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-2 px-4 py-2">
                      {showCatalog ? (
                        <Link href={`/admin/produits/${p.id}`} className="truncate hover:text-gold-deep hover:underline">
                          {p.i18n?.fr?.name || p.sku}
                        </Link>
                      ) : (
                        <span className="truncate">{p.i18n?.fr?.name || p.sku}</span>
                      )}
                      <span className={`tabular-nums font-semibold ${p.quantity === 0 ? "text-red-700" : "text-amber-700"}`}>{qtyUnit(p.quantity, p.sale_unit)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          {(showCatalog || can(user?.role, "content")) && <Views />}

          <Card title="Dernières commandes" padded={false} actions={showOrders ? <Link href="/admin/commandes" className="text-xs text-gold-deep hover:underline">Tout voir →</Link> : undefined}>
            {data.recent_orders.length === 0 ? (
              <Empty>Aucune commande pour le moment.</Empty>
            ) : (
              <Table head={["N°", "Date", "Client", "Total", "Statut", "Paiement"]}>
                {data.recent_orders.map((o) => (
                  <tr key={o.id} className="hover:bg-cream/50">
                    <Td className="font-mono text-xs">
                      {showOrders ? (
                        <Link href={`/admin/commandes/${o.id}`} className="text-navy underline-offset-2 hover:underline">
                          {o.number}
                        </Link>
                      ) : (
                        o.number
                      )}
                    </Td>
                    <Td className="whitespace-nowrap text-navy/70">{dateTime(o.created_at)}</Td>
                    <Td>{o.customer?.name}</Td>
                    <Td className="whitespace-nowrap tabular-nums">{money(o.total)}</Td>
                    <Td>
                      <StatusBadge label={labelFor(ORDER_STATUS, o.status)} />
                    </Td>
                    <Td>
                      <StatusBadge label={labelFor(PAYMENT_STATUS, o.payment_status)} />
                    </Td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>
        </div>
      )}
    </>
  );
}
