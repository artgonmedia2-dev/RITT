"use client";

import { useEffect, useState } from "react";
import { RequireArea } from "@/components/admin/AdminShell";
import { useApi, useAuth } from "@/components/admin/AuthProvider";
import { useResource } from "@/components/admin/hooks";
import { LangTabs } from "@/components/admin/i18n";
import { useToast } from "@/components/admin/Toast";
import { Button, Card, ErrorBox, FormGrid, Loading, Notice, NumberInput, PageHeader, TextArea, TextInput } from "@/components/admin/ui";
import { ApiError, errorMessage } from "@/lib/admin/api";
import type { Lang, Settings } from "@/lib/admin/types";

type L3 = Partial<Record<Lang, string>>;
interface Phone {
  name: string;
  name_ar: string;
  display: string;
  tel: string;
  wa: string;
}
interface Contact {
  email: string;
  whatsapp: string;
  map_query: string;
  phones: Phone[];
  address: L3;
  hours: L3;
  [k: string]: unknown;
}
interface Bank {
  holder: string;
  bank: string;
  rib: string;
  iban: string;
  swift: string;
  note: string;
  [k: string]: unknown;
}
interface Social {
  network: string;
  handle: string;
  url: string;
}

const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const l3 = (v: unknown): L3 => {
  const o = obj(v);
  return { fr: str(o.fr), en: str(o.en), ar: str(o.ar) };
};

const HANDLED = ["contact", "bank", "socials", "wholesale_min_kg", "announcement", "pricing_priority"];

export default function SettingsPage() {
  return (
    <RequireArea area="settings">
      <SettingsEditor />
    </RequireArea>
  );
}

function SettingsEditor() {
  const { user } = useAuth();
  const readOnly = user?.role !== "admin";
  const { data, error, loading, reload, setData } = useResource<Settings>("/api/admin/settings");
  const api = useApi();
  const toast = useToast();
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const save = async (key: string, value: unknown) => {
    setSavingKey(key);
    try {
      await api.put(`/api/admin/settings/${key}`, value);
      setData((s) => ({ ...(s ?? {}), [key]: value }));
      toast.success("Paramètres enregistrés.");
    } catch (e) {
      let msg = errorMessage(e);
      if (e instanceof ApiError && e.status === 400 && (typeof value !== "object" || value === null)) {
        msg += " — l'API n'accepte actuellement que des objets/tableaux JSON pour ce point d'entrée (valeur simple refusée).";
      }
      toast.error(msg);
    } finally {
      setSavingKey(null);
    }
  };

  const props = { readOnly, save, savingKey };

  return (
    <>
      <PageHeader title="Paramètres" subtitle="Coordonnées, virement bancaire, réseaux sociaux et messages du site" />
      {readOnly && (
        <div className="mb-4">
          <Notice>Lecture seule : seul un administrateur peut modifier les paramètres.</Notice>
        </div>
      )}
      {loading && !data && <Loading />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {data && (
        <div className="grid gap-6 xl:grid-cols-2">
          <ContactCard initial={data.contact} {...props} />
          <div className="space-y-6">
            <BankCard initial={data.bank} {...props} />
            <AnnouncementCard initial={data.announcement} {...props} />
            <WholesaleCard initial={data.wholesale_min_kg} {...props} />
          </div>
          <SocialsCard initial={data.socials} {...props} />
          <OtherSettings data={data} {...props} />
        </div>
      )}
    </>
  );
}

interface CardProps {
  readOnly: boolean;
  save: (key: string, value: unknown) => Promise<void>;
  savingKey: string | null;
}

function SaveBar({ k, value, readOnly, save, savingKey }: CardProps & { k: string; value: unknown }) {
  if (readOnly) return null;
  return (
    <div className="mt-4 flex justify-end border-t border-navy/10 pt-3">
      <Button onClick={() => save(k, value)} loading={savingKey === k}>
        Enregistrer
      </Button>
    </div>
  );
}

/* ---------------- Coordonnées ---------------- */

function toContact(v: unknown): Contact {
  const o = obj(v);
  const phones = Array.isArray(o.phones) ? (o.phones as unknown[]).map((p) => obj(p)) : [];
  return {
    ...o,
    email: str(o.email),
    whatsapp: str(o.whatsapp),
    map_query: str(o.map_query),
    phones: phones.map((p) => ({ name: str(p.name), name_ar: str(p.name_ar), display: str(p.display), tel: str(p.tel), wa: str(p.wa) })),
    address: l3(o.address),
    hours: l3(o.hours),
  };
}

function ContactCard({ initial, ...p }: CardProps & { initial: unknown }) {
  const [c, setC] = useState<Contact>(() => toContact(initial));
  useEffect(() => setC(toContact(initial)), [initial]);
  const ro = p.readOnly;
  const setPhone = (i: number, patch: Partial<Phone>) => setC({ ...c, phones: c.phones.map((ph, j) => (j === i ? { ...ph, ...patch } : ph)) });

  return (
    <Card title="Coordonnées & contact">
      <div className="space-y-4">
        <FormGrid>
          <TextInput label="E-mail de contact" type="email" value={c.email} onChange={(v) => setC({ ...c, email: v })} disabled={ro} />
          <TextInput label="WhatsApp principal" value={c.whatsapp} onChange={(v) => setC({ ...c, whatsapp: v.replace(/[^\d]/g, "") })} disabled={ro} hint="Chiffres uniquement, avec indicatif : 2126…" />
          <TextInput label="Recherche Google Maps" value={c.map_query} onChange={(v) => setC({ ...c, map_query: v })} disabled={ro} className="sm:col-span-2" />
        </FormGrid>

        <div>
          <p className="mb-2 text-xs font-medium text-navy/75">Téléphones</p>
          <div className="space-y-3">
            {c.phones.map((ph, i) => (
              <div key={i} className="rounded-md border border-navy/10 bg-cream/40 p-3">
                <FormGrid cols={3}>
                  <TextInput label="Nom" value={ph.name} onChange={(v) => setPhone(i, { name: v })} disabled={ro} />
                  <TextInput label="Nom (AR)" dir="rtl" value={ph.name_ar} onChange={(v) => setPhone(i, { name_ar: v })} disabled={ro} />
                  <TextInput label="Affichage" value={ph.display} onChange={(v) => setPhone(i, { display: v })} disabled={ro} placeholder="+212 (0)6…" />
                  <TextInput label="Lien tél." value={ph.tel} onChange={(v) => setPhone(i, { tel: v })} disabled={ro} placeholder="+2126…" />
                  <TextInput label="WhatsApp" value={ph.wa} onChange={(v) => setPhone(i, { wa: v.replace(/[^\d]/g, "") })} disabled={ro} placeholder="2126…" />
                  {!ro && (
                    <div className="flex items-end">
                      <Button size="sm" variant="ghost" className="text-red-700" onClick={() => setC({ ...c, phones: c.phones.filter((_, j) => j !== i) })}>
                        Retirer
                      </Button>
                    </div>
                  )}
                </FormGrid>
              </div>
            ))}
            {!ro && (
              <Button size="sm" variant="secondary" onClick={() => setC({ ...c, phones: [...c.phones, { name: "", name_ar: "", display: "", tel: "", wa: "" }] })}>
                + Ajouter un numéro
              </Button>
            )}
          </div>
        </div>

        <LangTabs>
          {(lang) => (
            <div className="grid gap-4">
              <TextArea
                label={`Adresse (${lang.toUpperCase()})`}
                rows={2}
                value={c.address[lang] ?? ""}
                onChange={(v) => setC({ ...c, address: { ...c.address, [lang]: v } })}
                disabled={ro}
                dir={lang === "ar" ? "rtl" : "ltr"}
              />
              <TextInput
                label={`Horaires (${lang.toUpperCase()})`}
                value={c.hours[lang] ?? ""}
                onChange={(v) => setC({ ...c, hours: { ...c.hours, [lang]: v } })}
                disabled={ro}
                dir={lang === "ar" ? "rtl" : "ltr"}
              />
            </div>
          )}
        </LangTabs>
        <SaveBar k="contact" value={c} {...p} />
      </div>
    </Card>
  );
}

/* ---------------- Banque ---------------- */

function toBank(v: unknown): Bank {
  const o = obj(v);
  return { ...o, holder: str(o.holder), bank: str(o.bank), rib: str(o.rib), iban: str(o.iban), swift: str(o.swift), note: str(o.note) };
}

function BankCard({ initial, ...p }: CardProps & { initial: unknown }) {
  const [b, setB] = useState<Bank>(() => toBank(initial));
  useEffect(() => setB(toBank(initial)), [initial]);
  const ro = p.readOnly;
  return (
    <Card title="Coordonnées bancaires (virement)">
      <p className="mb-3 text-xs text-navy/55">Communiquées au client après chaque commande (page de confirmation et e-mail).</p>
      {!/\d/.test(b.rib) && !/\d/.test(b.iban) && (
        <p className="mb-3 rounded-md bg-amber-50 p-3 text-sm text-amber-900">
          RIB et IBAN vides : vos clients lisent « Nos coordonnées bancaires vous seront envoyées sur WhatsApp ». Envoyez-les vous-même après chaque commande, ou remplissez l&apos;un des deux ici.
        </p>
      )}
      <FormGrid>
        <TextInput label="Titulaire" value={b.holder} onChange={(v) => setB({ ...b, holder: v })} disabled={ro} />
        <TextInput label="Banque" value={b.bank} onChange={(v) => setB({ ...b, bank: v })} disabled={ro} />
        <TextInput label="RIB" value={b.rib} onChange={(v) => setB({ ...b, rib: v })} disabled={ro} className="font-mono sm:col-span-2" />
        <TextInput label="IBAN" value={b.iban} onChange={(v) => setB({ ...b, iban: v })} disabled={ro} className="font-mono" />
        <TextInput label="SWIFT / BIC" value={b.swift} onChange={(v) => setB({ ...b, swift: v })} disabled={ro} className="font-mono" />
      </FormGrid>
      <TextArea label="Note au client" value={b.note} onChange={(v) => setB({ ...b, note: v })} disabled={ro} rows={2} className="mt-4" />
      <SaveBar k="bank" value={b} {...p} />
    </Card>
  );
}

/* ---------------- Annonce ---------------- */

function AnnouncementCard({ initial, ...p }: CardProps & { initial: unknown }) {
  const [a, setA] = useState<L3>(() => l3(initial));
  useEffect(() => setA(l3(initial)), [initial]);
  return (
    <Card title="Bandeau d'annonce">
      <LangTabs filled={(l) => !!a[l]?.trim()}>
        {(lang) => (
          <TextInput
            label={`Message (${lang.toUpperCase()})`}
            value={a[lang] ?? ""}
            onChange={(v) => setA({ ...a, [lang]: v })}
            disabled={p.readOnly}
            dir={lang === "ar" ? "rtl" : "ltr"}
            hint="Laisser vide pour masquer le bandeau dans cette langue."
          />
        )}
      </LangTabs>
      <SaveBar k="announcement" value={a} {...p} />
    </Card>
  );
}

/* ---------------- Gros ---------------- */

function WholesaleCard({ initial, ...p }: CardProps & { initial: unknown }) {
  const [v, setV] = useState(typeof initial === "number" ? String(initial) : "");
  useEffect(() => setV(typeof initial === "number" ? String(initial) : ""), [initial]);
  const n = Number(v.replace(",", "."));
  return (
    <Card title="Vente en gros">
      <NumberInput label="Minimum de commande en gros (kg)" value={v} onChange={setV} min={0} disabled={p.readOnly} />
      {!p.readOnly && (
        <div className="mt-4 flex justify-end border-t border-navy/10 pt-3">
          <Button onClick={() => p.save("wholesale_min_kg", n)} loading={p.savingKey === "wholesale_min_kg"} disabled={!v.trim() || Number.isNaN(n) || n < 0}>
            Enregistrer
          </Button>
        </div>
      )}
    </Card>
  );
}

/* ---------------- Réseaux sociaux ---------------- */

function toSocials(v: unknown): Social[] {
  return Array.isArray(v) ? v.map((s) => obj(s)).map((s) => ({ network: str(s.network), handle: str(s.handle), url: str(s.url) })) : [];
}

function SocialsCard({ initial, ...p }: CardProps & { initial: unknown }) {
  const [list, setList] = useState<Social[]>(() => toSocials(initial));
  useEffect(() => setList(toSocials(initial)), [initial]);
  const ro = p.readOnly;
  const upd = (i: number, patch: Partial<Social>) => setList(list.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  return (
    <Card title="Réseaux sociaux">
      <div className="space-y-3">
        {list.map((s, i) => (
          <div key={i} className="grid gap-2 rounded-md border border-navy/10 bg-cream/40 p-3 sm:grid-cols-[120px_1fr_1.5fr_auto]">
            <TextInput label="Réseau" value={s.network} onChange={(v) => upd(i, { network: v.toLowerCase() })} disabled={ro} placeholder="instagram" />
            <TextInput label="Nom affiché" value={s.handle} onChange={(v) => upd(i, { handle: v })} disabled={ro} />
            <TextInput label="URL" value={s.url} onChange={(v) => upd(i, { url: v })} disabled={ro} placeholder="https://…" />
            {!ro && (
              <div className="flex items-end">
                <Button size="sm" variant="ghost" className="text-red-700" onClick={() => setList(list.filter((_, j) => j !== i))}>
                  Retirer
                </Button>
              </div>
            )}
          </div>
        ))}
        {!ro && (
          <Button size="sm" variant="secondary" onClick={() => setList([...list, { network: "", handle: "", url: "" }])}>
            + Ajouter un réseau
          </Button>
        )}
      </div>
      <SaveBar k="socials" value={list} {...p} />
    </Card>
  );
}

/* ---------------- Autres (JSON) ---------------- */

function OtherSettings({ data, ...p }: CardProps & { data: Settings }) {
  const keys = Object.keys(data).filter((k) => !HANDLED.includes(k));
  const [newKey, setNewKey] = useState("");
  const [extra, setExtra] = useState<string[]>([]);
  const all = [...keys, ...extra.filter((k) => !keys.includes(k))];
  return (
    <Card title="Autres paramètres (JSON avancé)" className="xl:col-span-2">
      <p className="mb-3 text-xs text-navy/55">Édition brute des autres clés. Le contenu doit être un objet ou un tableau JSON valide.</p>
      <div className="grid gap-4 lg:grid-cols-2">
        {all.map((k) => (
          <JsonSetting key={k} k={k} initial={data[k]} {...p} />
        ))}
      </div>
      {!p.readOnly && (
        <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-navy/10 pt-3">
          <TextInput label="Nouvelle clé" value={newKey} onChange={(v) => setNewKey(v.toLowerCase().replace(/[^a-z_]/g, ""))} placeholder="ex. : home_blocks" />
          <Button
            variant="secondary"
            disabled={newKey.length < 2}
            onClick={() => {
              setExtra((e) => [...e, newKey]);
              setNewKey("");
            }}
          >
            Ajouter
          </Button>
        </div>
      )}
    </Card>
  );
}

function JsonSetting({ k, initial, ...p }: CardProps & { k: string; initial: unknown }) {
  const [text, setText] = useState(() => (initial === undefined ? "{}" : JSON.stringify(initial, null, 2)));
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => setText(initial === undefined ? "{}" : JSON.stringify(initial, null, 2)), [initial]);
  return (
    <div>
      <TextArea label={k} value={text} onChange={setText} rows={6} disabled={p.readOnly} className="font-mono" spellCheck={false} />
      {err && <p className="mt-1 text-xs text-red-700">{err}</p>}
      {!p.readOnly && (
        <div className="mt-2 flex justify-end">
          <Button
            size="sm"
            loading={p.savingKey === k}
            onClick={() => {
              try {
                const v: unknown = JSON.parse(text);
                setErr(null);
                void p.save(k, v);
              } catch {
                setErr("JSON invalide.");
              }
            }}
          >
            Enregistrer « {k} »
          </Button>
        </div>
      )}
    </div>
  );
}
