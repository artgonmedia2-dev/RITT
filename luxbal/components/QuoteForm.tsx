"use client";

import { useState } from "react";
import type { Dict } from "@/lib/dict";
import { WhatsAppIcon } from "./Icons";

type Kind = "wholesale" | "export" | "ofeir" | "contact";

const input = "w-full rounded-md border border-gold/40 bg-white px-3 py-2.5 text-sm text-navy focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/30";

/** Formulaire de devis / contact relié à l'API (POST /api/quotes), sans compte. */
export default function QuoteForm({ t, kind, minKg }: { t: Dict; kind: Kind; minKg?: number }) {
  const q = t.quote;
  const [state, setState] = useState<"idle" | "sending" | "error">("idle");
  const [done, setDone] = useState<{ number: string; whatsapp_url: string } | null>(null);
  const [error, setError] = useState("");
  const pro = kind !== "contact";

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setState("sending");
    const body = Object.fromEntries(new FormData(e.currentTarget).entries());
    const res = await fetch("/api/quotes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, kind }) }).catch(() => null);
    const data = res ? await res.json().catch(() => ({})) : {};
    if (!res?.ok) {
      setState("error");
      setError(data?.details?.map((d: { path: string }) => d.path).join(", ") || data?.error || t.common.error);
      return;
    }
    setDone({ number: data.quote.number, whatsapp_url: data.whatsapp_url });
  };

  if (done)
    return (
      <div className="rounded-xl border border-gold/40 bg-ivory p-6 text-navy">
        <p className="font-display text-xl font-bold">
          {q.success} <span className="text-gold-deep">{done.number}</span>
        </p>
        <p className="mt-2 text-sm">{q.successText}</p>
        <a href={done.whatsapp_url} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#25D366] px-5 py-2.5 text-sm font-semibold text-white">
          <WhatsAppIcon width={18} height={18} /> WhatsApp
        </a>
      </div>
    );

  const field = (name: string, label: string, el: React.ReactNode, required = false) => (
    <label className="block text-sm">
      <span className="mb-1 block font-medium">
        {label} {required && <span className="text-gold-deep">*</span>}
      </span>
      {el}
    </label>
  );
  const select = (name: string, options: string[]) => (
    <select name={name} className={input} defaultValue="">
      <option value="">—</option>
      {options.map((o) => (
        <option key={o}>{o}</option>
      ))}
    </select>
  );

  return (
    <form onSubmit={submit} className="grid gap-4 rounded-xl border border-gold/30 bg-ivory p-6 text-navy sm:grid-cols-2">
      {/* champ piège anti-robots */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      {field("name", q.name, <input name="name" required minLength={2} className={input} autoComplete="name" />, true)}
      {pro && field("company", q.company, <input name="company" className={input} autoComplete="organization" />)}
      {field("phone", q.phone, <input name="phone" required minLength={6} type="tel" className={input} autoComplete="tel" dir="ltr" />, true)}
      {field("email", q.email, <input name="email" type="email" className={input} autoComplete="email" />)}
      {field("country", q.country, <input name="country" className={input} autoComplete="country-name" defaultValue={kind === "wholesale" ? "Maroc" : ""} />)}
      {field("city", q.city, <input name="city" className={input} autoComplete="address-level2" />)}
      {pro && field("goods_type", q.goodsType, select("goods_type", q.goods))}
      {pro && field("category", q.category, select("category", q.categories))}
      {pro && field("quantity", q.quantity, <input name="quantity" className={input} placeholder={minKg ? `≥ ${minKg} kg` : ""} />)}
      {pro && field("frequency", q.frequency, select("frequency", q.frequencies))}
      {field(
        "contact_mode",
        q.contactMode,
        <select name="contact_mode" className={input} defaultValue="whatsapp">
          {Object.entries(q.modes).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>,
      )}
      <div className="sm:col-span-2">{field("comment", q.comment, <textarea name="comment" rows={4} className={input} />)}</div>
      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
        <button disabled={state === "sending"} className="bg-gold-gradient rounded-full px-7 py-3 text-sm font-bold uppercase tracking-wider text-navy disabled:opacity-60">
          {state === "sending" ? t.common.loading : q.submit}
        </button>
        {pro && <span className="text-xs text-navy/60">✦ {q.noAccount}</span>}
        {state === "error" && <p className="w-full text-sm text-red-700">{error}</p>}
      </div>
    </form>
  );
}
