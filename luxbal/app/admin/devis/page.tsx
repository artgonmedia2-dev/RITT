"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { RequireArea } from "@/components/admin/AdminShell";
import { useApi } from "@/components/admin/AuthProvider";
import { useResource } from "@/components/admin/hooks";
import { useToast } from "@/components/admin/Toast";
import { Badge, Button, Card, Empty, ErrorBox, Loading, PageHeader, Select, StatusBadge, TextArea } from "@/components/admin/ui";
import { errorMessage, qs } from "@/lib/admin/api";
import { dateTime, entries, HISTORY_EVENT, labelFor, QUOTE_KIND, QUOTE_STATUS, waLink } from "@/lib/admin/format";
import type { Quote, QuoteStatus } from "@/lib/admin/types";

export default function QuotesPage() {
  return (
    <RequireArea area="orders">
      <Suspense fallback={<Loading />}>
        <Quotes />
      </Suspense>
    </RequireArea>
  );
}

const CONTACT_MODE: Record<string, string> = { whatsapp: "WhatsApp", phone: "Téléphone", email: "E-mail" };

function Quotes() {
  const sp = useSearchParams();
  const router = useRouter();
  const [status, setStatus] = useState(sp.get("status") ?? "");
  const [kind, setKind] = useState(sp.get("kind") ?? "");
  const [selected, setSelected] = useState<number | null>(null);
  const { data, error, loading, reload, setData } = useResource<Quote[]>(`/api/admin/quotes${qs({ status, kind })}`);

  const change = (s: string, k: string) => {
    setStatus(s);
    setKind(k);
    router.replace(`/admin/devis${qs({ status: s, kind: k })}`, { scroll: false });
  };

  const current = data?.find((q) => q.id === selected) ?? null;

  return (
    <>
      <PageHeader title="Devis & demandes" subtitle="Demandes de gros, export, Ofeir Legacy et contact (200 plus récentes)" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
        <Card padded={false}>
          <div className="grid gap-3 border-b border-navy/10 p-3 sm:grid-cols-2">
            <Select value={status} onChange={(v) => change(v, kind)} placeholder="Tous statuts" options={entries(QUOTE_STATUS).map(([v, l]) => ({ value: v, label: l.label }))} aria-label="Statut" />
            <Select value={kind} onChange={(v) => change(status, v)} placeholder="Tous types" options={entries(QUOTE_KIND).map(([v, l]) => ({ value: v, label: l }))} aria-label="Type" />
          </div>
          {error && (
            <div className="p-3">
              <ErrorBox message={error} onRetry={reload} />
            </div>
          )}
          {loading && !data ? (
            <Loading />
          ) : !data?.length ? (
            <Empty>Aucune demande.</Empty>
          ) : (
            <ul className={`divide-y divide-navy/5 ${loading ? "opacity-60" : ""}`}>
              {data.map((q) => (
                <li key={q.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(q.id);
                      if (window.innerWidth < 1024) setTimeout(() => document.getElementById("quote-detail")?.scrollIntoView({ behavior: "smooth" }), 50);
                    }}
                    className={`flex w-full flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-left text-sm transition hover:bg-cream/60 ${selected === q.id ? "bg-cream" : ""} ${
                      q.status === "received" ? "font-medium" : ""
                    }`}
                  >
                    <span className="font-mono text-xs text-navy/60">{q.number}</span>
                    <Badge tone="gold">{QUOTE_KIND[q.kind] ?? q.kind}</Badge>
                    <span className="min-w-0 flex-1 truncate">
                      {q.name}
                      {q.company && <span className="text-navy/55"> · {q.company}</span>}
                      {q.country && <span className="text-navy/55"> · {q.country}</span>}
                    </span>
                    <StatusBadge label={labelFor(QUOTE_STATUS, q.status)} />
                    <span className="w-full text-[11px] text-navy/50 sm:w-auto">{dateTime(q.created_at)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div id="quote-detail" className="lg:sticky lg:top-6 lg:self-start">
          {current ? (
            <QuoteDetail key={current.id} quote={current} onSaved={(q) => setData((list) => (list ?? []).map((x) => (x.id === q.id ? q : x)))} onClose={() => setSelected(null)} />
          ) : (
            <Card>
              <Empty>Sélectionnez une demande pour afficher le détail.</Empty>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}

function QuoteDetail({ quote, onSaved, onClose }: { quote: Quote; onSaved: (q: Quote) => void; onClose: () => void }) {
  const api = useApi();
  const toast = useToast();
  const [status, setStatus] = useState<QuoteStatus>(quote.status);
  const [notes, setNotes] = useState(quote.internal_notes ?? "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setStatus(quote.status);
    setNotes(quote.internal_notes ?? "");
  }, [quote]);

  const save = async () => {
    const body: Record<string, unknown> = {};
    if (status !== quote.status) body.status = status;
    if (notes !== quote.internal_notes) body.internal_notes = notes;
    if (!Object.keys(body).length) return toast.info("Aucune modification.");
    setSaving(true);
    try {
      onSaved(await api.patch<Quote>(`/api/admin/quotes/${quote.id}`, body));
      toast.success("Demande mise à jour.");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const wa = waLink(quote.phone, `Bonjour ${quote.name}, LUX BAL au sujet de votre demande ${quote.number}.`);
  const rows: [string, string][] = [
    ["Société", quote.company],
    ["Pays / ville", [quote.country, quote.city].filter(Boolean).join(" · ")],
    ["Type de marchandise", quote.goods_type],
    ["Catégorie", quote.category],
    ["Quantité / poids", quote.quantity],
    ["Fréquence", quote.frequency],
    ["Contact préféré", CONTACT_MODE[quote.contact_mode] ?? quote.contact_mode],
  ];

  return (
    <Card
      title={`${quote.number} · ${QUOTE_KIND[quote.kind] ?? quote.kind}`}
      actions={
        <button type="button" onClick={onClose} className="text-lg leading-none text-navy/50 hover:text-navy" aria-label="Fermer">
          ×
        </button>
      }
    >
      <div className="space-y-4 text-sm">
        <div>
          <p className="text-base font-semibold">{quote.name}</p>
          <p className="text-[11px] text-navy/50">Reçue le {dateTime(quote.created_at)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {wa && (
            <a href={wa} target="_blank" rel="noreferrer" className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700">
              WhatsApp
            </a>
          )}
          <a href={`tel:${quote.phone.replace(/\s/g, "")}`} className="rounded-md border border-navy/20 px-3 py-1.5 text-xs hover:bg-cream">
            {quote.phone}
          </a>
          {quote.email && (
            <a href={`mailto:${quote.email}?subject=${encodeURIComponent(`LUX BAL — Votre demande ${quote.number}`)}`} className="rounded-md border border-navy/20 px-3 py-1.5 text-xs hover:bg-cream">
              {quote.email}
            </a>
          )}
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          {rows
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-navy/55">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
        </dl>
        {quote.comment && <p className="whitespace-pre-wrap rounded-md bg-cream/60 p-3">{quote.comment}</p>}
        <div className="gold-rule" />
        <Select label="Statut" value={status} onChange={(v) => setStatus(v as QuoteStatus)} options={entries(QUOTE_STATUS).map(([value, l]) => ({ value, label: l.label }))} />
        <TextArea label="Notes internes" value={notes} onChange={setNotes} rows={4} counter={5000} />
        <Button onClick={save} loading={saving} className="w-full">
          Enregistrer
        </Button>
        {quote.history?.length > 0 && (
          <ol className="space-y-1 border-t border-navy/10 pt-3 text-xs text-navy/60">
            {[...quote.history].reverse().map((h, i) => (
              <li key={i}>
                {dateTime(h.at)} — {h.event === "status" ? <>Statut → {labelFor(QUOTE_STATUS, h.to ?? "").label}</> : HISTORY_EVENT[h.event] ?? h.event}
                {h.by && <> · {h.by}</>}
              </li>
            ))}
          </ol>
        )}
      </div>
    </Card>
  );
}
