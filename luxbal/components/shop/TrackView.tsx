"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/client";
import type { Dict } from "@/lib/dict";
import type { Lang } from "@/lib/i18n";
import type { Order } from "@/lib/types";
import OrderView from "./OrderView";

/** Suivi invité (numéro + e-mail) — utilisé aussi pour la page de confirmation. */
export default function TrackView({ lang, t, whatsapp, fresh = false }: { lang: Lang; t: Dict; whatsapp: string; fresh?: boolean }) {
  const sp = useSearchParams();
  const [number, setNumber] = useState(sp.get("number") ?? "");
  const [email, setEmail] = useState(sp.get("email") ?? "");
  const [result, setResult] = useState<{ order: Order; bank: Record<string, string> } | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "notfound">("idle");

  const find = useCallback(async (n: string, e: string) => {
    setState("loading");
    const r = await apiFetch(`/api/orders/track?number=${encodeURIComponent(n.trim())}&email=${encodeURIComponent(e.trim())}`);
    if (r.ok) {
      setResult(r.data);
      setState("idle");
    } else setState("notfound");
  }, []);

  useEffect(() => {
    const n = sp.get("number");
    const e = sp.get("email");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- recherche automatique depuis l'URL
    if (n && e) void find(n, e);
  }, [sp, find]);

  if (result) return <OrderView lang={lang} t={t} order={result.order} bank={result.bank} whatsapp={whatsapp} fresh={fresh} />;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void find(number, email);
      }}
      className="mx-auto max-w-md space-y-4 rounded-xl bg-ivory p-6 ring-1 ring-gold/25"
    >
      <p className="text-sm text-navy/70">{t.track.intro}</p>
      <input value={number} onChange={(e) => setNumber(e.target.value)} required placeholder="LB-20260101-ABC123" aria-label={t.track.number} className="w-full rounded-md border border-gold/40 px-3 py-2.5 font-mono text-sm uppercase" />
      <input value={email} onChange={(e) => setEmail(e.target.value)} required type="email" placeholder={t.checkout.email} aria-label={t.checkout.email} className="w-full rounded-md border border-gold/40 px-3 py-2.5 text-sm" />
      <button className="bg-gold-gradient w-full rounded-full py-3 text-sm font-bold uppercase text-navy">{state === "loading" ? t.common.loading : t.track.find}</button>
      {state === "notfound" && <p className="text-sm text-red-700">{t.track.notFound}</p>}
    </form>
  );
}
