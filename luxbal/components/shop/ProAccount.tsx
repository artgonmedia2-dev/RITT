"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/client";
import type { Dict } from "@/lib/dict";
import { formatDate, formatMoney, formatQty } from "@/lib/format";
import { countryName } from "@/lib/countries";
import { href, type Lang } from "@/lib/i18n";
import type { Account, ClientQuote } from "@/lib/types";

const input = "w-full rounded-md border border-gold/40 bg-white px-3 py-2.5 text-sm";
const FIELDS = ["name", "tax_id", "activity", "country", "city", "message"] as const;

/** Champs société préfixés, pour cohabiter avec ceux du compte dans le même formulaire. */
export const companyFrom = (f: Record<string, string>) => Object.fromEntries(FIELDS.map((k) => [k, f[`company_${k}`] ?? ""]));

export function CompanyFields({ t, lang, value }: { t: Dict; lang: Lang; value?: Account["company"] }) {
  const p = t.pro;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <input name="company_name" required minLength={2} placeholder={p.company} aria-label={p.company} defaultValue={value?.name} className={input} autoComplete="organization" />
      <input name="company_tax_id" placeholder={p.taxId} aria-label={p.taxId} defaultValue={value?.tax_id} className={input} dir="ltr" />
      <input name="company_activity" placeholder={p.activity} aria-label={p.activity} defaultValue={value?.activity} className={input} />
      <input name="company_country" placeholder={p.country} aria-label={p.country} defaultValue={value?.country || countryName("MA", lang)} className={input} autoComplete="country-name" />
      <input name="company_city" placeholder={p.city} aria-label={p.city} defaultValue={value?.city} className={input} autoComplete="address-level2" />
      <textarea name="company_message" rows={2} placeholder={p.message} aria-label={p.message} defaultValue={value?.message} className={`${input} sm:col-span-2`} />
    </div>
  );
}

/** Espace professionnel du client : demande d'ouverture, statut, devis et réponses aux offres. */
export default function ProAccount({ user, lang, t, onChange }: { user: Account; lang: Lang; t: Dict; onChange: () => Promise<unknown> }) {
  const p = t.pro;
  const asPro = useSearchParams().get("pro") === "1";
  const [quotes, setQuotes] = useState<ClientQuote[]>([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = () => apiFetch<ClientQuote[]>("/api/me/quotes").then((r) => r.ok && setQuotes(r.data));
  useEffect(() => {
    void load();
  }, [user.id]);

  const apply = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    const f = Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string, string>;
    const r = await apiFetch("/api/me/pro", { method: "POST", json: { ...companyFrom(f), ...(f.phone ? { phone: f.phone } : {}) } });
    setBusy(false);
    if (!r.ok) return setMsg(r.data?.error ?? t.common.error);
    setMsg("");
    await onChange();
  };
  const answer = async (q: ClientQuote, accept: boolean) => {
    setBusy(true);
    const r = await apiFetch(`/api/me/quotes/${q.id}/answer`, { method: "POST", json: { accept } });
    setBusy(false);
    setMsg(r.ok ? "" : (r.data?.error ?? t.common.error));
    await load();
  };

  const canApply = user.pro_status === "none" || user.pro_status === "refused";
  const btn = "rounded-full px-5 py-2 text-xs font-bold uppercase tracking-wider disabled:opacity-60";
  return (
    <>
      <div className={`rounded-xl p-6 ${user.pro_status === "approved" ? "bg-navy text-ivory" : "bg-ivory ring-1 ring-gold/25"}`}>
        <h2 className={`font-display text-2xl font-bold ${user.pro_status === "approved" ? "text-gold-light" : ""}`}>{user.pro_status === "approved" ? p.approved : p.title}</h2>
        {user.pro_status === "approved" ? (
          <>
            <p className="mt-2 text-sm text-ivory/80">{[user.company?.name, user.group_name && `${p.group} : ${user.group_name}`].filter(Boolean).join(" · ")}</p>
            <Link href={href(lang, "/professionnels")} className={`${btn} bg-gold-gradient mt-4 inline-block text-navy`}>
              {p.browse}
            </Link>
          </>
        ) : (
          <p className="mt-2 text-sm text-navy/75">{user.pro_status === "pending" ? p.pending : user.pro_status === "refused" ? p.refused : p.intro}</p>
        )}
        {canApply && (
          <details className="mt-4" open={user.pro_status === "refused" || asPro}>
            <summary className="cursor-pointer text-sm font-semibold text-gold-deep">{p.openAccount}</summary>
            <form onSubmit={apply} className="mt-4 space-y-3">
              <CompanyFields t={t} lang={lang} value={user.company} />
              {!user.phone && <input name="phone" type="tel" required minLength={6} placeholder={t.account.phone} aria-label={t.account.phone} className={input} dir="ltr" />}
              <button disabled={busy} className={`${btn} bg-gold-gradient text-navy`}>
                {p.submit}
              </button>
            </form>
          </details>
        )}
        {msg && (
          <p role="alert" className="mt-3 text-sm text-red-700">
            {msg}
          </p>
        )}
      </div>

      {quotes.length > 0 && (
        <div>
          <h2 className="mb-4 font-display text-2xl font-bold">{p.myQuotes}</h2>
          <ul className="space-y-4">
            {quotes.map((q) => {
              const priced = q.items.filter((i) => i.offer_price != null);
              return (
                <li key={q.id} className="rounded-xl bg-ivory p-5 text-sm ring-1 ring-gold/25">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      <span className="font-mono font-bold">{q.number}</span>
                      <span className="ms-2 text-xs text-navy/60">{formatDate(q.created_at, lang)}</span>
                    </span>
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${q.status === "sent" ? "bg-gold text-navy" : "bg-navy/10"}`}>{p.quoteStatus[q.status] ?? q.status}</span>
                  </div>
                  {q.items.length > 0 && (
                    <ul className="mt-3 divide-y divide-gold/15">
                      {q.items.map((i, k) => (
                        <li key={k} className="flex justify-between gap-4 py-1.5">
                          <span>
                            {i.name} · {formatQty(i.qty, i.unit, t, lang)}
                          </span>
                          {i.offer_price != null && (
                            <span className="shrink-0 font-semibold">
                              {formatMoney(i.offer_price, "MAD", lang)} / {t.units.one[i.unit]}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                  {priced.length > 0 && priced.length === q.items.length && (
                    <p className="mt-2 text-end font-semibold">
                      {t.cart.total} : {formatMoney(priced.reduce((s, i) => s + i.offer_price! * i.qty, 0), "MAD", lang)}
                    </p>
                  )}
                  {q.offer_note && (
                    <p className="mt-3 whitespace-pre-line rounded-lg bg-white p-3">
                      <span className="block text-xs font-semibold uppercase tracking-wider text-gold-deep">{p.offer}</span>
                      {q.offer_note}
                    </p>
                  )}
                  {q.status === "sent" && (
                    <div className="mt-4 flex gap-2">
                      <button disabled={busy} onClick={() => answer(q, true)} className={`${btn} bg-gold-gradient text-navy`}>
                        {p.accept}
                      </button>
                      <button disabled={busy} onClick={() => answer(q, false)} className={`${btn} border border-gold/50`}>
                        {p.refuse}
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </>
  );
}
