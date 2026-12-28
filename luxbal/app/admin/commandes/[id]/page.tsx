"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { RequireArea } from "@/components/admin/AdminShell";
import { useApi } from "@/components/admin/AuthProvider";
import { useConfirm } from "@/components/admin/Confirm";
import { useResource } from "@/components/admin/hooks";
import { useToast } from "@/components/admin/Toast";
import { Badge, Button, Card, Checkbox, ErrorBox, Loading, Notice, NumberInput, PageHeader, Select, StatusBadge, TextArea, TextInput } from "@/components/admin/ui";
import { errorMessage } from "@/lib/admin/api";
import { dateTime, entries, HISTORY_EVENT, labelFor, money, ORDER_STATUS, PAYMENT_STATUS, qtyUnit, waLink } from "@/lib/admin/format";
import type { HistoryEvent, Order, OrderStatus, PaymentStatus } from "@/lib/admin/types";

export default function OrderDetailPage() {
  return (
    <RequireArea area="orders">
      <OrderDetail />
    </RequireArea>
  );
}

interface EditState {
  status: OrderStatus;
  payment_status: PaymentStatus;
  tracking_number: string;
  carrier: string;
  shipping: string;
  internal_notes: string;
  notify: boolean;
}

const toEdit = (o: Order): EditState => ({
  status: o.status,
  payment_status: o.payment_status,
  tracking_number: o.tracking_number ?? "",
  carrier: o.carrier ?? "",
  shipping: String(o.shipping ?? 0),
  internal_notes: o.internal_notes ?? "",
  notify: true,
});

function historyText(h: HistoryEvent): React.ReactNode {
  const base = HISTORY_EVENT[h.event] ?? h.event;
  if (h.event === "status")
    return (
      <>
        {base} : {h.from ? <>{labelFor(ORDER_STATUS, h.from).label} → </> : null}
        <strong>{labelFor(ORDER_STATUS, h.to ?? "").label}</strong>
      </>
    );
  if (h.event === "payment")
    return (
      <>
        {base} : {h.from ? <>{labelFor(PAYMENT_STATUS, h.from).label} → </> : null}
        <strong>{labelFor(PAYMENT_STATUS, h.to ?? "").label}</strong>
      </>
    );
  if (h.event === "tracking")
    return (
      <>
        {base} : <strong>{h.to}</strong>
      </>
    );
  return base;
}

function OrderDetail() {
  const { id } = useParams<{ id: string }>();
  const api = useApi();
  const toast = useToast();
  const confirm = useConfirm();
  const { data: order, error, loading, reload, setData } = useResource<Order>(`/api/admin/orders/${encodeURIComponent(id)}`);
  const [edit, setEdit] = useState<EditState | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (order) setEdit(toEdit(order));
  }, [order]);

  if (loading && !order) return <Loading />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!order || !edit) return null;

  const released = order.status === "cancelled" || order.payment_status === "cancelled" || order.payment_status === "refunded";
  const wa = waLink(order.customer?.phone ?? "", `Bonjour ${order.customer?.name ?? ""}, LUX BAL au sujet de votre commande ${order.number}.`);
  const set = <K extends keyof EditState>(k: K, v: EditState[K]) => setEdit((s) => (s ? { ...s, [k]: v } : s));

  const save = async () => {
    setSaveError(null);
    const body: Record<string, unknown> = { notify: edit.notify };
    if (edit.status !== order.status) body.status = edit.status;
    if (edit.payment_status !== order.payment_status) body.payment_status = edit.payment_status;
    if (edit.tracking_number !== order.tracking_number) body.tracking_number = edit.tracking_number.trim();
    if (edit.carrier !== order.carrier) body.carrier = edit.carrier.trim();
    if (edit.internal_notes !== order.internal_notes) body.internal_notes = edit.internal_notes;
    const ship = Number(edit.shipping.replace(",", "."));
    if (Number.isNaN(ship) || ship < 0) return setSaveError("Frais de livraison invalides.");
    // envoyer les frais valide aussi un montant « à confirmer »
    if (edit.shipping.trim() !== "" && (ship !== order.shipping || order.shipping_to_confirm)) body.shipping = ship;
    if (Object.keys(body).length === 1) {
      toast.info("Aucune modification à enregistrer.");
      return;
    }

    const releasing = !released && (edit.status === "cancelled" || edit.payment_status === "cancelled" || edit.payment_status === "refunded");
    if (releasing) {
      const ok = await confirm({
        title: "Annuler / rembourser la commande",
        message: "Les articles de cette commande seront remis en vente. Une commande annulée ne peut plus être réactivée. Continuer ?",
        confirmLabel: "Confirmer",
      });
      if (!ok) return;
    } else if (edit.payment_status === "paid" && order.payment_status !== "paid") {
      const ok = await confirm({
        title: "Valider le paiement",
        message: "Confirmez-vous avoir reçu le virement ? Les pièces seront marquées comme vendues" + (edit.notify ? " et le client sera prévenu par e-mail." : "."),
        confirmLabel: "Paiement reçu",
        danger: false,
      });
      if (!ok) return;
    }

    setSaving(true);
    try {
      const saved = await api.patch<Order>(`/api/admin/orders/${order.id}`, body);
      setData(saved);
      toast.success("Commande mise à jour.");
    } catch (e) {
      setSaveError(errorMessage(e));
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const c = order.customer ?? { name: "", phone: "", address: "", city: "", country: "" };

  return (
    <>
      <Link href="/admin/commandes" className="text-xs text-navy/60 hover:text-gold-deep">
        ← Commandes
      </Link>
      <PageHeader
        title={`Commande ${order.number}`}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            Passée le {dateTime(order.created_at)}
            <StatusBadge label={labelFor(ORDER_STATUS, order.status)} />
            <StatusBadge label={labelFor(PAYMENT_STATUS, order.payment_status)} />
          </span>
        }
        actions={
          wa && (
            <a href={wa} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700">
              WhatsApp client
            </a>
          )
        }
      />

      {order.payment_status === "to_verify" && (
        <div className="mb-4">
          <Notice tone="warning">
            <strong>Virement déclaré par le client</strong> — référence indiquée : <span className="font-mono font-semibold">{order.payment_reference || "(aucune)"}</span>. Vérifiez la réception sur le compte bancaire puis
            passez le paiement à « Payé ».
          </Notice>
        </div>
      )}
      {order.shipping_to_confirm && (
        <div className="mb-4">
          <Notice tone="warning">
            <strong>Frais de livraison à confirmer</strong> — saisissez le montant définitif ci-contre puis enregistrez (le total sera recalculé).
          </Notice>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Card title="Articles" padded={false}>
            <ul className="divide-y divide-navy/5">
              {order.items.map((it, i) => (
                <li key={i} className="flex items-center gap-3 px-4 py-3 text-sm">
                  {it.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={it.image} alt="" className="h-14 w-11 rounded bg-cream object-cover" />
                  ) : (
                    <div className="h-14 w-11 rounded bg-cream" />
                  )}
                  <div className="min-w-0 flex-1">
                    <Link href={`/admin/produits/${it.product_id}`} className="font-medium hover:text-gold-deep hover:underline">
                      {it.name}
                    </Link>
                    <p className="text-[11px] text-navy/55">
                      <span className="font-mono">{it.sku}</span>
                      {it.size && <> · Taille {it.size}</>}
                      {it.color && <> · {it.color}</>}
                      {it.model && <> · {it.model}</>}
                    </p>
                  </div>
                  <span className="whitespace-nowrap tabular-nums text-navy/70">
                    {it.unit && it.unit !== "piece" ? qtyUnit(it.qty, it.unit) : it.qty} × {money(it.unit_price)}
                  </span>
                  <span className="w-28 whitespace-nowrap text-right font-medium tabular-nums">{money(it.qty * it.unit_price)}</span>
                </li>
              ))}
            </ul>
            <dl className="space-y-1 border-t border-navy/10 bg-cream/40 px-4 py-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-navy/60">Sous-total</dt>
                <dd className="tabular-nums">{money(order.subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-navy/60">
                  Livraison {order.shipping_to_confirm && <Badge tone="amber">à confirmer</Badge>}
                </dt>
                <dd className="tabular-nums">{money(order.shipping)}</dd>
              </div>
              <div className="flex justify-between border-t border-navy/10 pt-1 text-base font-semibold">
                <dt>Total</dt>
                <dd className="tabular-nums">{money(order.total)}</dd>
              </div>
              {order.display_currency && order.display_currency !== "MAD" && <p className="text-[11px] text-navy/50">Devise d&apos;affichage choisie par le client : {order.display_currency}</p>}
            </dl>
          </Card>

          <div className="grid gap-6 md:grid-cols-2">
            <Card title="Client">
              <div className="space-y-1 text-sm">
                <p className="font-medium">{c.name}</p>
                <p>
                  <a href={`mailto:${order.email}`} className="text-navy underline-offset-2 hover:underline">
                    {order.email}
                  </a>
                </p>
                <p>
                  <a href={`tel:${c.phone}`} className="text-navy underline-offset-2 hover:underline">
                    {c.phone}
                  </a>
                  {wa && (
                    <a href={wa} target="_blank" rel="noreferrer" className="ml-2 text-xs text-emerald-700 hover:underline">
                      WhatsApp ↗
                    </a>
                  )}
                </p>
                {order.user_id ? <p className="text-[11px] text-navy/50">Compte client #{order.user_id}</p> : <p className="text-[11px] text-navy/50">Commande en invité</p>}
              </div>
            </Card>
            <Card title="Livraison">
              <address className="space-y-0.5 text-sm not-italic">
                <p>{c.address}</p>
                <p>
                  {c.postal_code} {c.city}
                </p>
                <p className="font-medium">{c.country}</p>
              </address>
              {order.reserved_until && (
                <p className="mt-2 text-[11px] text-amber-700">Pièces réservées jusqu&apos;au {dateTime(order.reserved_until)}</p>
              )}
            </Card>
          </div>

          <Card title="Paiement">
            <dl className="grid gap-2 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-[11px] uppercase tracking-wider text-navy/50">Mode</dt>
                <dd>{order.payment_method === "bank_transfer" ? "Virement bancaire" : order.payment_method}</dd>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-wider text-navy/50">Référence déclarée par le client</dt>
                <dd className="font-mono">{order.payment_reference || "—"}</dd>
              </div>
            </dl>
            {order.customer_note && (
              <div className="mt-3 rounded-md bg-cream/60 p-3 text-sm">
                <p className="text-[11px] uppercase tracking-wider text-navy/50">Note du client</p>
                <p className="whitespace-pre-wrap">{order.customer_note}</p>
              </div>
            )}
          </Card>

          <Card title="Historique">
            <ol className="relative space-y-3 border-l border-gold/40 pl-5">
              {[...(order.history ?? [])].reverse().map((h, i) => (
                <li key={i} className="text-sm">
                  <span className="absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full bg-gold" />
                  <p>{historyText(h)}</p>
                  <p className="text-[11px] text-navy/50">
                    {dateTime(h.at)}
                    {h.by && <> · {h.by}</>}
                  </p>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Traitement">
            <div className="space-y-4">
              {saveError && <ErrorBox message={saveError} />}
              {released && <Notice>Commande annulée / remboursée : elle ne peut plus être réactivée.</Notice>}
              <Select
                label="Statut de la commande"
                value={edit.status}
                onChange={(v) => set("status", v as OrderStatus)}
                options={entries(ORDER_STATUS).map(([value, l]) => ({ value, label: l.label }))}
              />
              <Select
                label="Statut du paiement"
                value={edit.payment_status}
                onChange={(v) => set("payment_status", v as PaymentStatus)}
                options={entries(PAYMENT_STATUS).map(([value, l]) => ({ value, label: l.label }))}
              />
              <NumberInput
                label="Frais de livraison (MAD)"
                value={edit.shipping}
                onChange={(v) => set("shipping", v)}
                min={0}
                hint={order.shipping_to_confirm ? "À confirmer : enregistrer valide le montant." : `Total recalculé : ${money(order.subtotal + (Number(edit.shipping) || 0))}`}
              />
              <TextInput label="Transporteur" value={edit.carrier} onChange={(v) => set("carrier", v)} maxLength={80} placeholder="Amana, DHL…" />
              <TextInput label="N° de suivi" value={edit.tracking_number} onChange={(v) => set("tracking_number", v)} maxLength={120} />
              <TextArea label="Notes internes" value={edit.internal_notes} onChange={(v) => set("internal_notes", v)} rows={4} counter={5000} hint="Jamais visibles par le client." />
              <Checkbox
                label="Prévenir le client par e-mail"
                hint="Confirmée, expédiée, livrée, annulée, paiement reçu."
                checked={edit.notify}
                onChange={(v) => set("notify", v)}
              />
              <div className="flex gap-2">
                <Button onClick={save} loading={saving} className="flex-1">
                  Enregistrer
                </Button>
                <Button variant="secondary" onClick={() => setEdit(toEdit(order))} disabled={saving}>
                  Rétablir
                </Button>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
