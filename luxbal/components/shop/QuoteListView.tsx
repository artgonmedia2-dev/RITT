"use client";

import Link from "next/link";
import { useState } from "react";
import type { Dict } from "@/lib/dict";
import { href, type Lang } from "@/lib/i18n";
import QuoteForm from "../QuoteForm";
import { lineKey, useQuoteList } from "./CartProvider";
import { LineDetails, itemPath } from "./CartView";
import QtyInput from "./QtyInput";

/** Demande de devis portant sur plusieurs produits, au Maroc ou à l'export. */
export default function QuoteListView({ lang, t }: { lang: Lang; t: Dict }) {
  const { items, ready, remove, setQty, clear } = useQuoteList();
  const [kind, setKind] = useState<"wholesale" | "export">("wholesale");
  const [sent, setSent] = useState(false);
  const l = t.quoteList;

  if (!ready) return <p className="py-20 text-center">{t.common.loading}</p>;
  if (!items.length && !sent)
    return (
      <div className="py-20 text-center">
        <p className="text-navy/70">{l.empty}</p>
        <Link href={href(lang, "/professionnels")} className="bg-gold-gradient mt-6 inline-block rounded-full px-7 py-3 text-sm font-bold uppercase text-navy">
          {l.browse}
        </Link>
      </div>
    );

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_1.2fr]">
      {items.length > 0 && (
        <section>
          <h2 className="mb-2 font-display text-2xl font-bold">{l.products}</h2>
          <ul className="divide-y divide-gold/20">
            {items.map((i) => (
              <li key={lineKey(i)} className="flex gap-4 py-4">
                <Link href={href(lang, itemPath(i))} className="h-24 w-20 shrink-0 overflow-hidden rounded-lg bg-ivory ring-1 ring-gold/20">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={i.image ?? "/demo/placeholder.svg"} alt={i.name} className="h-full w-full object-cover" />
                </Link>
                <div className="flex min-w-0 flex-1 flex-col">
                  <Link href={href(lang, itemPath(i))} className="font-medium hover:underline">
                    {i.name}
                  </Link>
                  <LineDetails i={i} t={t} />
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-2">
                    <QtyInput value={i.qty} min={i.moq ?? 1} step={i.step || 1} unit={t.units.one[i.unit ?? "piece"]} label={t.cart.qty} onChange={(n) => setQty(lineKey(i), n)} />
                    <button onClick={() => remove(lineKey(i))} className="text-xs text-navy/60 underline">
                      {t.cart.remove}
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <Link href={href(lang, "/professionnels")} className="mt-3 inline-block text-xs underline">
            {t.cart.continue}
          </Link>
        </section>
      )}
      <section className={items.length ? "" : "lg:col-span-2"}>
        {!sent && (
          <>
            <h2 className="mb-3 font-display text-2xl font-bold">{l.next}</h2>
            <fieldset className="mb-4 flex flex-wrap gap-2">
              <legend className="mb-2 text-sm font-medium">{l.kind}</legend>
              {(["wholesale", "export"] as const).map((k) => (
                <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={`rounded-full px-5 py-2 text-sm font-semibold ${kind === k ? "bg-gold-gradient text-navy" : "border border-gold/50"}`}>
                  {l.kinds[k]}
                </button>
              ))}
            </fieldset>
          </>
        )}
        <QuoteForm
          t={t}
          lang={lang}
          kind={kind}
          items={items.map((i) => ({ product_id: i.id, qty: i.qty, ...(i.size ? { size: i.size } : {}), ...(i.color ? { color: i.color } : {}) }))}
          onDone={() => {
            setSent(true);
            clear();
          }}
        />
      </section>
    </div>
  );
}
