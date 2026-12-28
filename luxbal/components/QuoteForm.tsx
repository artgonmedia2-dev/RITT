"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/client";
import { COUNTRIES, countryName } from "@/lib/countries";
import type { Dict } from "@/lib/dict";
import type { Lang } from "@/lib/i18n";
import { WhatsAppIcon } from "./Icons";
import { useAccount } from "./shop/ProProvider";

type Kind = "wholesale" | "export" | "ofeir" | "contact";
export interface QuoteItem {
  product_id: number;
  qty: number;
  size?: string;
  color?: string;
}

const input = "w-full rounded-md border border-gold/40 bg-white px-3 py-2.5 text-sm text-navy focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/30";

/** Formulaire de devis / contact relié à l'API (POST /api/quotes), sans compte. `items` : demande portant sur des produits précis. */
export default function QuoteForm({ t, lang, kind, minKg, items, onDone }: { t: Dict; lang: Lang; kind: Kind; minKg?: number; items?: QuoteItem[]; onDone?: () => void }) {
  const q = t.quote;
  const { user } = useAccount();
  const [state, setState] = useState<"idle" | "sending" | "error">("idle");
  const [done, setDone] = useState<{ number: string; whatsapp_url: string } | null>(null);
  const [error, setError] = useState("");
  const pro = kind !== "contact";
  const isExport = kind === "export";

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setState("sending");
    const body = Object.fromEntries(new FormData(e.currentTarget).entries());
    const res = await apiFetch("/api/quotes", { method: "POST", json: { ...body, kind, ...(items ? { items } : {}) } });
    if (!res.ok) {
      setState("error");
      const d = res.data?.details;
      setError((Array.isArray(d) ? d.map((x: { path: string }) => x.path).join(", ") : "") || res.data?.error || t.common.error);
      return;
    }
    setDone({ number: res.data.quote.number, whatsapp_url: res.data.whatsapp_url });
    onDone?.();
  };

  if (done)
    return (
      <div role="status" className="rounded-xl border border-gold/40 bg-ivory p-6 text-navy">
        <p className="font-display text-xl font-bold">
          {q.success} <span className="text-gold-deep">{done.number}</span>
        </p>
        <p className="mt-2 text-sm">{q.successText}</p>
        <a href={done.whatsapp_url} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#25D366] px-5 py-2.5 text-sm font-semibold text-white">
          <WhatsAppIcon width={18} height={18} /> WhatsApp
        </a>
      </div>
    );

  const field = (label: string, el: React.ReactNode, required = false) => (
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
    <form key={user?.id ?? "guest"} onSubmit={submit} className="grid gap-4 rounded-xl border border-gold/30 bg-ivory p-6 text-navy sm:grid-cols-2">
      {/* champ piège anti-robots */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      {field(q.name, <input name="name" required minLength={2} className={input} autoComplete="name" defaultValue={user?.name} />, true)}
      {pro && field(q.company, <input name="company" className={input} autoComplete="organization" defaultValue={user?.company?.name} />)}
      {field(q.phone, <input name="phone" required minLength={6} type="tel" className={input} autoComplete="tel" dir="ltr" defaultValue={user?.phone} />, true)}
      {field(q.email, <input name="email" type="email" className={input} autoComplete="email" defaultValue={user?.email} />)}
      {field(q.country, <input key={kind} name="country" className={input} autoComplete="country-name" defaultValue={user?.company?.country || (kind === "wholesale" ? countryName("MA", lang) : "")} />)}
      {field(q.city, <input name="city" className={input} autoComplete="address-level2" defaultValue={user?.company?.city} />)}
      {isExport &&
        field(
          t.quoteList.destination,
          <select name="destination_country" required className={input} defaultValue="">
            <option value="" disabled>
              —
            </option>
            {COUNTRIES.filter((c) => c !== "MA").map((c) => (
              <option key={c} value={c}>
                {countryName(c, lang)}
              </option>
            ))}
          </select>,
          true,
        )}
      {pro &&
        kind !== "ofeir" &&
        field(
          t.quoteList.saleMode,
          <select name="sale_mode" className={input} defaultValue="">
            <option value="">—</option>
            {Object.entries(t.units.sale).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>,
        )}
      {pro && !items && field(q.goodsType, select("goods_type", q.goods))}
      {pro && !items && field(q.category, select("category", q.categories))}
      {pro && !items && field(q.quantity, <input name="quantity" className={input} placeholder={minKg ? `≥ ${minKg} kg` : ""} />)}
      {pro && field(q.frequency, select("frequency", q.frequencies))}
      {field(
        q.contactMode,
        <select name="contact_mode" className={input} defaultValue="whatsapp">
          {Object.entries(q.modes).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>,
      )}
      <div className="sm:col-span-2">{field(q.comment, <textarea name="comment" rows={4} className={input} />)}</div>
      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
        <button disabled={state === "sending"} className="bg-gold-gradient rounded-full px-7 py-3 text-sm font-bold uppercase tracking-wider text-navy disabled:opacity-60">
          {state === "sending" ? t.common.loading : q.submit}
        </button>
        {pro && <span className="text-xs text-navy/60">✦ {q.noAccount}</span>}
        {state === "error" && (
          <p role="alert" className="w-full text-sm text-red-700">
            {error}
          </p>
        )}
      </div>
    </form>
  );
}
