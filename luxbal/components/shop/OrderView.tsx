"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/client";
import type { Dict } from "@/lib/dict";
import { formatDate, formatMoney, formatQty, waLink } from "@/lib/format";
import type { Lang } from "@/lib/i18n";
import type { Order } from "@/lib/types";
import { WhatsAppIcon } from "../Icons";

/** Détail d'une commande : statut, virement à effectuer, déclaration de paiement. */
export default function OrderView({ lang, t, order: initial, bank, whatsapp, fresh = false }: { lang: Lang; t: Dict; order: Order; bank: Record<string, string>; whatsapp: string; fresh?: boolean }) {
  const [order, setOrder] = useState(initial);
  const lineText = (i: Order["items"][number]) =>
    `${i.name}${i.size || i.color ? ` (${[i.size, i.color].filter(Boolean).join(", ")})` : ""} ${!i.unit || i.unit === "piece" ? `× ${i.qty}` : `· ${formatQty(i.qty, i.unit, t, lang)}`}`;
  const [ref, setRef] = useState("");
  const [msg, setMsg] = useState("");
  const c = t.checkout;

  const declare = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await apiFetch(`/api/orders/${order.number}/payment-sent`, { method: "POST", json: { email: order.email, reference: ref } });
    if (r.ok) {
      setOrder({ ...order, payment_status: "to_verify" });
      setMsg(c.paymentDeclared);
    } else setMsg(r.data?.error ?? t.common.error);
  };

  const summary = [
    `${lang === "ar" ? "مرحباً لوكس بال، طلبي" : lang === "en" ? "Hello LUX BAL, my order" : "Bonjour LUX BAL, ma commande"} ${order.number}`,
    ...order.items.map((i) => `• ${lineText(i)}`),
    `${t.cart.total} : ${formatMoney(order.total, "MAD", lang)}`,
  ].join("\n");

  const bankRows: [string, string | undefined][] = [
    [c.holder, bank.holder],
    [c.bank, bank.bank],
    [c.rib, bank.rib],
    [c.iban, bank.iban],
    [c.swift, bank.swift],
    [c.reference, order.number],
  ];
  // L'API ne renvoie aucune coordonnée tant que le RIB et l'IBAN sont vides dans Paramètres
  const hasBank = Boolean(bank.rib || bank.iban);
  const awaiting = order.payment_status === "pending" && order.status !== "cancelled";

  return (
    <div className="space-y-6">
      {fresh && <p className="font-display text-3xl font-bold text-gold-deep">{c.thanks}</p>}
      <div className="grid gap-4 rounded-xl bg-ivory p-6 ring-1 ring-gold/25 sm:grid-cols-4">
        <div>
          <p className="text-xs uppercase text-navy/50">{c.orderNumber}</p>
          <p className="font-mono text-lg font-bold">{order.number}</p>
        </div>
        <div>
          <p className="text-xs uppercase text-navy/50">{t.track.status}</p>
          <p className="font-semibold">{t.orderStatus[order.status] ?? order.status}</p>
        </div>
        <div>
          <p className="text-xs uppercase text-navy/50">{t.track.payment}</p>
          <p className="font-semibold">{t.paymentStatus[order.payment_status] ?? order.payment_status}</p>
        </div>
        <div>
          <p className="text-xs uppercase text-navy/50">{t.track.date}</p>
          <p>{formatDate(order.created_at, lang)}</p>
        </div>
        {order.tracking_number && (
          <div className="sm:col-span-4">
            <p className="text-xs uppercase text-navy/50">{t.track.tracking}</p>
            <p className="font-mono">
              {order.carrier} {order.tracking_number}
            </p>
          </div>
        )}
      </div>

      {awaiting && (
        <div className="rounded-xl border-2 border-gold bg-white p-6">
          <h2 className="font-display text-2xl font-bold">{c.bankTitle}</h2>
          {!hasBank && (
            <div className="mt-3 rounded-lg bg-gold/10 p-4">
              <p className="font-semibold">{c.bankLater}</p>
              <p className="mt-1 text-sm text-navy/70">{c.bankLaterHint}</p>
              <a href={waLink(whatsapp, `${summary}\n\n${c.bankAskMessage}`)} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-2 rounded-full bg-[#25D366] px-5 py-3 text-sm font-semibold text-white">
                <WhatsAppIcon width={18} height={18} /> {c.bankAsk}
              </a>
            </div>
          )}
          <dl className="mt-4 divide-y divide-gold/15 text-sm">
            {bankRows.filter(([, v]) => v).map(([k, v]) => (
              <div key={k} className="grid grid-cols-[96px_1fr] gap-3 py-2 sm:grid-cols-[140px_1fr]">
                <dt className="text-navy/60">{k}</dt>
                <dd className="select-all break-all font-mono font-semibold">{v}</dd>
              </div>
            ))}
            <div className="grid grid-cols-[96px_1fr] gap-3 py-2 sm:grid-cols-[140px_1fr]">
              <dt className="text-navy/60">{t.cart.total}</dt>
              <dd className="font-semibold">{formatMoney(order.total, "MAD", lang)}{order.shipping_to_confirm && <span className="block text-xs font-normal text-gold-deep">{c.shippingToConfirm}</span>}</dd>
            </div>
          </dl>
          {bank.note && <p className="mt-3 text-sm text-navy/70">{bank.note}</p>}
          {order.reserved_until && (
            <p className="mt-3 text-sm font-semibold text-gold-deep">
              {c.reservedUntil} {formatDate(order.reserved_until, lang, true)}
            </p>
          )}
          <form onSubmit={declare} className="mt-6 flex flex-wrap gap-2">
            <input value={ref} onChange={(e) => setRef(e.target.value)} placeholder={c.paymentRef} className="min-w-0 flex-1 rounded-full border border-gold/40 px-4 py-2 text-sm" />
            <button className="bg-gold-gradient rounded-full px-5 py-2 text-xs font-bold uppercase text-navy">{c.declarePayment}</button>
          </form>
        </div>
      )}
      {msg && <p className="rounded bg-ivory p-3 text-sm">{msg}</p>}

      {(hasBank || !awaiting) && (
        <a href={waLink(whatsapp, summary)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full bg-[#25D366] px-5 py-3 text-sm font-semibold text-white">
          <WhatsAppIcon width={18} height={18} /> {c.whatsappConfirm}
        </a>
      )}

      <ul className="divide-y divide-gold/15 rounded-xl bg-ivory px-6 ring-1 ring-gold/25">
        {order.items.map((i) => (
          <li key={`${i.product_id}-${i.size}-${i.color}`} className="flex items-center gap-4 py-3 text-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={i.image ?? "/demo/placeholder.svg"} alt="" className="h-16 w-14 rounded object-cover" />
            <span className="flex-1">{lineText(i)}</span>
            <span>{formatMoney(i.unit_price * i.qty, "MAD", lang)}</span>
          </li>
        ))}
        <li className="flex justify-between py-3 text-sm">
          <span>{t.cart.shipping}</span>
          <span>{formatMoney(order.shipping, "MAD", lang)}</span>
        </li>
        <li className="flex justify-between py-3 font-semibold">
          <span>{t.cart.total}</span>
          <span>{formatMoney(order.total, "MAD", lang)}</span>
        </li>
      </ul>
    </div>
  );
}
