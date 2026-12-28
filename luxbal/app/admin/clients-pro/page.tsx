"use client";

import { useState } from "react";
import { RequireArea } from "@/components/admin/AdminShell";
import { useApi, useAuth } from "@/components/admin/AuthProvider";
import { MoveButtons } from "@/components/admin/catalog";
import CrudPanel from "@/components/admin/CrudPanel";
import { useDebounced, useResource } from "@/components/admin/hooks";
import { useToast } from "@/components/admin/Toast";
import { Badge, Button, Card, Checkbox, Empty, ErrorBox, FormGrid, Loading, Modal, Notice, NumberInput, PageHeader, Pagination, Select, StatusBadge, Table, Tabs, Td, TextArea, TextInput } from "@/components/admin/ui";
import { errorMessage, qs } from "@/lib/admin/api";
import { dateOnly, labelFor, money, num, PRICE_LEVEL, PRICE_SOURCE, PRO_STATUS, qtyUnit, unitName, waLink } from "@/lib/admin/format";
import type { Customer, CustomerGroup, Paginated, PriceLevel, PricePreview, PriceRule, ProStatus, SaleUnit } from "@/lib/admin/types";

type Tab = "customers" | "groups" | "rules" | "priority";

export default function ProClientsPage() {
  const [tab, setTab] = useState<Tab>("customers");
  return (
    <RequireArea area="orders">
      <PageHeader title="Clients professionnels & tarifs" subtitle="Ces informations sont confidentielles : un tarif personnalisé n'est montré qu'au client concerné" />
      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "customers", label: "Comptes" },
          { value: "groups", label: "Groupes" },
          { value: "rules", label: "Tarifs personnalisés" },
          { value: "priority", label: "Priorité des prix" },
        ]}
      />
      {tab === "customers" && <Customers />}
      {tab === "groups" && <Groups />}
      {tab === "rules" && <Rules />}
      {tab === "priority" && <Priority />}
    </RequireArea>
  );
}

/* ------------------------------------------------------------------ */
/* Comptes                                                             */
/* ------------------------------------------------------------------ */

function Customers() {
  const [status, setStatus] = useState("any");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  const { data, error, loading, reload, setData } = useResource<Paginated<Customer>>(`/api/admin/customers${qs({ pro_status: status, q: dq.trim(), page })}`);
  const groups = useResource<CustomerGroup[]>("/api/admin/customer-groups");
  const [selected, setSelected] = useState<Customer | null>(null);

  return (
    <>
      {error && <ErrorBox message={error} onRetry={reload} />}
      <Card padded={false}>
        <div className="grid gap-3 border-b border-navy/10 p-3 sm:grid-cols-[1fr_auto]">
          <TextInput
            type="search"
            value={q}
            onChange={(v) => {
              setQ(v);
              setPage(1);
            }}
            placeholder="Nom, société ou e-mail…"
            aria-label="Rechercher un client"
          />
          <Select
            value={status}
            onChange={(v) => {
              setStatus(v);
              setPage(1);
            }}
            aria-label="Statut"
            options={[
              { value: "any", label: "Toutes les demandes pro" },
              { value: "pending", label: "À valider" },
              { value: "approved", label: "Validés" },
              { value: "refused", label: "Refusés" },
              { value: "none", label: "Particuliers" },
            ]}
          />
        </div>
        {loading && !data ? (
          <Loading />
        ) : !data?.items.length ? (
          <Empty>{status === "any" || status === "pending" ? "Aucune demande de compte professionnel." : "Aucun client."}</Empty>
        ) : (
          <Table head={["Client", "Société", "Statut", "Groupe", "Tarifs", "Commandes", "Inscrit le", ""]}>
            {data.items.map((c) => (
              <tr key={c.id} className={c.pro_status === "pending" ? "bg-amber-50/60" : "hover:bg-cream/50"}>
                <Td>
                  <span className="font-medium">{c.name}</span>
                  <span className="block text-xs text-navy/55">{c.email}</span>
                </Td>
                <Td>
                  {c.company?.name || "—"}
                  <span className="block text-xs text-navy/55">{[c.company?.city, c.company?.country].filter(Boolean).join(", ")}</span>
                </Td>
                <Td>
                  <StatusBadge label={labelFor(PRO_STATUS, c.pro_status)} />
                </Td>
                <Td className="text-xs">{c.group_name ?? "—"}</Td>
                <Td className="tabular-nums">{c.rules_count || "—"}</Td>
                <Td className="tabular-nums">{c.orders_count}</Td>
                <Td className="whitespace-nowrap text-xs">{dateOnly(c.created_at)}</Td>
                <Td className="text-right">
                  <Button size="sm" variant={c.pro_status === "pending" ? "gold" : "secondary"} onClick={() => setSelected(c)}>
                    {c.pro_status === "pending" ? "Examiner" : "Ouvrir"}
                  </Button>
                </Td>
              </tr>
            ))}
          </Table>
        )}
        {data && <Pagination page={data.page} pages={data.pages ?? 1} total={data.total} onChange={setPage} />}
      </Card>
      {selected && (
        <CustomerModal
          key={selected.id}
          customer={selected}
          groups={groups.data ?? []}
          onClose={() => setSelected(null)}
          onSaved={(c) => {
            setSelected(c);
            setData((d) => ({ ...d!, items: d!.items.map((x) => (x.id === c.id ? c : x)) }));
          }}
        />
      )}
    </>
  );
}

function CustomerModal({ customer: c, groups, onClose, onSaved }: { customer: Customer; groups: CustomerGroup[]; onClose: () => void; onSaved: (c: Customer) => void }) {
  const api = useApi();
  const toast = useToast();
  const [group, setGroup] = useState(c.group_id == null ? "" : String(c.group_id));
  const [note, setNote] = useState(c.pro_note);
  const [notify, setNotify] = useState(true);
  const [busy, setBusy] = useState(false);

  const save = async (status: ProStatus, message: string) => {
    setBusy(true);
    try {
      onSaved(await api.patch<Customer>(`/api/admin/customers/${c.id}`, { pro_status: status, group_id: group ? Number(group) : null, pro_note: note, notify }));
      toast.success(message);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const wa = waLink(c.phone, `Bonjour ${c.name}, LUX BAL au sujet de votre compte professionnel.`);
  const info: [string, string | undefined][] = [
    ["Société", c.company?.name],
    ["ICE / n° fiscal", c.company?.tax_id],
    ["Activité", c.company?.activity],
    ["Ville, pays", [c.company?.city, c.company?.country].filter(Boolean).join(", ")],
    ["Message", c.company?.message],
  ];

  return (
    <Modal
      open
      wide
      title={c.company?.name || c.name}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Fermer
          </Button>
          {c.pro_status === "approved" ? (
            <>
              <Button variant="ghost" className="text-red-700" onClick={() => save("refused", "Accès professionnel retiré.")} loading={busy}>
                Retirer l&apos;accès pro
              </Button>
              <Button onClick={() => save("approved", "Client enregistré.")} loading={busy}>
                Enregistrer
              </Button>
            </>
          ) : (
            <>
              {c.pro_status === "pending" && (
                <Button variant="ghost" className="text-red-700" onClick={() => save("refused", "Demande refusée.")} loading={busy}>
                  Refuser
                </Button>
              )}
              <Button variant="gold" onClick={() => save("approved", "Compte professionnel validé.")} loading={busy}>
                Valider le compte pro
              </Button>
            </>
          )}
        </>
      }
    >
      <div className="space-y-5 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge label={labelFor(PRO_STATUS, c.pro_status)} />
          <span className="font-medium">{c.name}</span>
          <a href={`mailto:${c.email}`} className="text-gold-deep underline">
            {c.email}
          </a>
          {c.phone && (wa ? <a href={wa} target="_blank" rel="noreferrer" className="text-emerald-700 underline">WhatsApp {c.phone}</a> : c.phone)}
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          {info
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-navy/55">{k}</dt>
                <dd className="whitespace-pre-wrap">{v}</dd>
              </div>
            ))}
        </dl>
        <FormGrid>
          <Select label="Groupe de clients" value={group} onChange={setGroup} placeholder="— Aucun —" options={groups.map((g) => ({ value: String(g.id), label: `${g.name}${g.discount_percent ? ` (−${num(g.discount_percent)} %)` : ""}` }))} hint="Le groupe donne sa remise et ses tarifs." />
          <div className="flex items-center">
            <Checkbox label="Prévenir le client par e-mail" hint="En cas de validation ou de refus." checked={notify} onChange={setNotify} />
          </div>
        </FormGrid>
        <TextArea label="Note interne" value={note} onChange={setNote} rows={2} counter={2000} />
        <Preview customer={c} />
      </div>
    </Modal>
  );
}

/** « Ce que voit ce client » : contrôle des tarifs avant de lui écrire. */
function Preview({ customer }: { customer: Customer }) {
  const [q, setQ] = useState("");
  const dq = useDebounced(q.trim());
  const { data, loading, error } = useResource<PricePreview[]>(dq ? `/api/admin/customers/${customer.id}/price${qs({ q: dq })}` : null);
  return (
    <div className="rounded-md border border-navy/10 bg-white p-4">
      <TextInput label="Vérifier le prix que voit ce client" type="search" value={q} onChange={setQ} placeholder="Nom ou référence d'un produit" hint={customer.pro_status === "approved" ? undefined : "Aperçu des tarifs qu'il verra une fois son compte validé."} />
      {error && <p className="mt-2 text-red-700">{error}</p>}
      {dq && !loading && data && !data.length && <p className="mt-3 text-navy/55">Aucun produit trouvé.</p>}
      {dq && data && data.length > 0 && (
        <ul className="mt-3 divide-y divide-navy/5">
          {data.map((p) => (
            <li key={p.id} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2">
              <span>
                {p.name} <span className="font-mono text-[11px] text-navy/50">{p.sku}</span>
                <span className="block text-xs text-navy/55">Prix public : {p.public_price == null ? "masqué" : `${money(p.public_price)} / ${unitName(p.sale_unit)}`}</span>
              </span>
              <span className="text-right">
                {!p.tiers.length && <strong>Sur devis</strong>}
                {p.tiers.map((t, i) => (
                  <span key={i} className="block tabular-nums">
                    {p.tiers.length > 1 && <span className="text-navy/55">dès {qtyUnit(t.min_qty, p.sale_unit)} : </span>}
                    <strong>{t.unit_price == null ? "Sur devis" : `${money(t.unit_price)} / ${unitName(p.sale_unit)}`}</strong> <span className="text-xs text-navy/55">({PRICE_SOURCE[t.source]})</span>
                  </span>
                ))}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Groupes                                                             */
/* ------------------------------------------------------------------ */

interface GroupDraft {
  name: string;
  kind: CustomerGroup["kind"];
  discount: string;
  note: string;
}
const parseNum = (s: string) => (s.trim() ? Number(s.replace(",", ".")) : NaN);

function Groups() {
  return (
    <CrudPanel<CustomerGroup, GroupDraft>
      path="/api/admin/customer-groups"
      newLabel="Nouveau groupe"
      intro="Un groupe applique la même remise à plusieurs clients : revendeurs, grossistes, export… Les clients d'un groupe « Export » voient le prix export des fiches produits."
      keyOf={(g) => g.id}
      describe={(g) => g.name}
      removeNote={() => "Les clients du groupe restent validés mais perdent sa remise ; les tarifs réservés à ce groupe sont supprimés."}
      columns={[
        { head: "Groupe", cell: (g) => <span className="font-medium">{g.name}</span> },
        { head: "Type", cell: (g) => <Badge tone={g.kind === "export" ? "blue" : "gold"}>{g.kind === "export" ? "Export" : "Professionnels"}</Badge> },
        { head: "Remise", cell: (g) => (g.discount_percent ? `−${num(g.discount_percent)} %` : "—") },
        { head: "Note", cell: (g) => <span className="text-xs text-navy/60">{g.note || "—"}</span> },
      ]}
      empty={() => ({ name: "", kind: "wholesale", discount: "", note: "" })}
      toDraft={(g) => ({ name: g.name, kind: g.kind, discount: g.discount_percent ? String(g.discount_percent) : "", note: g.note })}
      toBody={(d) => {
        const discount = d.discount.trim() ? parseNum(d.discount) : 0;
        if (d.name.trim().length < 2) return "Donnez un nom au groupe.";
        if (Number.isNaN(discount) || discount < 0 || discount > 100) return "La remise doit être comprise entre 0 et 100 %.";
        return { name: d.name.trim(), kind: d.kind, discount_percent: discount, note: d.note.trim() };
      }}
      form={(d, set) => (
        <>
          <TextInput label="Nom *" value={d.name} onChange={(name) => set({ ...d, name })} maxLength={80} />
          <FormGrid>
            <Select
              label="Type"
              value={d.kind}
              onChange={(v) => set({ ...d, kind: v as GroupDraft["kind"] })}
              options={[
                { value: "wholesale", label: "Professionnels" },
                { value: "export", label: "Export" },
              ]}
            />
            <NumberInput label="Remise générale (%)" value={d.discount} onChange={(discount) => set({ ...d, discount })} min={0} max={100} hint="Sur tous les produits, sauf tarif plus précis." />
          </FormGrid>
          <TextArea label="Note interne" value={d.note} onChange={(note) => set({ ...d, note })} rows={2} counter={500} />
        </>
      )}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Tarifs personnalisés                                                */
/* ------------------------------------------------------------------ */

interface Targets {
  products: { id: number; sku: string; name: string | null; sale_unit: SaleUnit; price: number }[];
  categories: { id: number; label: string }[];
}
interface Picked {
  id: number;
  label: string;
  unit?: SaleUnit;
}
interface RuleDraft {
  who: "client" | "group" | "all";
  client: Picked | null;
  group: string;
  what: "all" | "product" | "category";
  product: Picked | null;
  category: string;
  min_qty: string;
  mode: "price" | "discount";
  amount: string;
  starts_on: string;
  ends_on: string;
  active: boolean;
  note: string;
}

const whoLabel = (r: PriceRule) => (r.user_id != null ? r.company_name || r.user_name || r.user_email || `Client #${r.user_id}` : r.group_id != null ? `Groupe ${r.group_name}` : "Tous les professionnels");
const whatLabel = (r: PriceRule) => (r.product_id != null ? `${r.product_name ?? ""} (${r.product_sku})` : r.category_id != null ? `Rayon ${r.category_path}` : "Tout le catalogue");
const amountLabel = (r: PriceRule) => (r.price != null ? `${money(r.price)} / ${unitName(r.sale_unit)}` : `−${num(r.discount_percent)} %`);

function Rules() {
  const groups = useResource<CustomerGroup[]>("/api/admin/customer-groups");
  const targets = useResource<Targets>("/api/admin/pricing-targets");
  return (
    <CrudPanel<PriceRule, RuleDraft>
      path="/api/admin/price-rules"
      newLabel="Nouveau tarif"
      wide
      intro="Un tarif associe un client, un groupe ou tous les professionnels à un prix ou une remise, éventuellement à partir d'une quantité. À niveau égal, le tarif d'un produit précis l'emporte sur celui d'un rayon."
      emptyText="Aucun tarif personnalisé : les professionnels voient le prix professionnel des fiches produits."
      keyOf={(r) => r.id}
      describe={(r) => `${whoLabel(r)} — ${whatLabel(r)}`}
      columns={[
        { head: "Pour", cell: (r) => <span className="font-medium">{whoLabel(r)}</span> },
        { head: "Sur", cell: whatLabel },
        { head: "À partir de", cell: (r) => (r.product_id != null ? qtyUnit(r.min_qty, r.sale_unit) : num(r.min_qty)), className: "whitespace-nowrap" },
        { head: "Tarif", cell: (r) => <strong className="whitespace-nowrap tabular-nums">{amountLabel(r)}</strong> },
        { head: "Validité", cell: (r) => <span className="text-xs">{r.starts_on || r.ends_on ? `${r.starts_on ? `du ${dateOnly(r.starts_on)} ` : ""}${r.ends_on ? `au ${dateOnly(r.ends_on)}` : ""}` : "Permanente"}</span> },
        { head: "État", cell: (r) => (r.active ? <Badge tone="green">Actif</Badge> : <Badge>Inactif</Badge>) },
      ]}
      empty={() => ({ who: "client", client: null, group: "", what: "product", product: null, category: "", min_qty: "1", mode: "price", amount: "", starts_on: "", ends_on: "", active: true, note: "" })}
      toDraft={(r) => ({
        who: r.user_id != null ? "client" : r.group_id != null ? "group" : "all",
        client: r.user_id != null ? { id: r.user_id, label: whoLabel(r) } : null,
        group: r.group_id != null ? String(r.group_id) : "",
        what: r.product_id != null ? "product" : r.category_id != null ? "category" : "all",
        product: r.product_id != null ? { id: r.product_id, label: whatLabel(r), unit: r.sale_unit ?? "piece" } : null,
        category: r.category_id != null ? String(r.category_id) : "",
        min_qty: String(r.min_qty),
        mode: r.price != null ? "price" : "discount",
        amount: String(r.price ?? r.discount_percent ?? ""),
        starts_on: r.starts_on ?? "",
        ends_on: r.ends_on ?? "",
        active: r.active,
        note: r.note,
      })}
      toBody={(d) => {
        if (d.who === "client" && !d.client) return "Choisissez le client.";
        if (d.who === "group" && !d.group) return "Choisissez le groupe.";
        if (d.what === "product" && !d.product) return "Choisissez le produit.";
        if (d.what === "category" && !d.category) return "Choisissez le rayon.";
        const amount = parseNum(d.amount);
        const min = parseNum(d.min_qty);
        const fixed = d.what === "product" && d.mode === "price";
        if (Number.isNaN(amount) || amount < 0 || (!fixed && amount > 100)) return fixed ? "Prix invalide." : "La remise doit être comprise entre 0 et 100 %.";
        if (Number.isNaN(min) || min <= 0) return "Quantité minimale invalide.";
        return {
          user_id: d.who === "client" ? d.client!.id : null,
          group_id: d.who === "group" ? Number(d.group) : null,
          product_id: d.what === "product" ? d.product!.id : null,
          category_id: d.what === "category" ? Number(d.category) : null,
          min_qty: min,
          price: fixed ? amount : null,
          discount_percent: fixed ? null : amount,
          starts_on: d.starts_on || null,
          ends_on: d.ends_on || null,
          active: d.active,
          note: d.note.trim(),
        };
      }}
      form={(d, set) => {
        const fixed = d.what === "product" && d.mode === "price";
        return (
          <>
            <FormGrid>
              <Select
                label="Pour qui ?"
                value={d.who}
                onChange={(v) => set({ ...d, who: v as RuleDraft["who"] })}
                options={[
                  { value: "client", label: "Un client précis (contrat)" },
                  { value: "group", label: "Un groupe" },
                  { value: "all", label: "Tous les professionnels (volume)" },
                ]}
              />
              {d.who === "client" && <ClientSearch value={d.client} onChange={(client) => set({ ...d, client })} />}
              {d.who === "group" && <Select label="Groupe" value={d.group} onChange={(group) => set({ ...d, group })} placeholder="— Choisir —" options={(groups.data ?? []).map((g) => ({ value: String(g.id), label: g.name }))} />}
            </FormGrid>
            <FormGrid>
              <Select
                label="Sur quoi ?"
                value={d.what}
                onChange={(v) => set({ ...d, what: v as RuleDraft["what"] })}
                options={[
                  { value: "product", label: "Un produit" },
                  { value: "category", label: "Un rayon et ses sous-rayons" },
                  { value: "all", label: "Tout le catalogue" },
                ]}
              />
              {d.what === "product" && <ProductSearch value={d.product} onChange={(product) => set({ ...d, product })} />}
              {d.what === "category" && (
                <Select label="Rayon" value={d.category} onChange={(category) => set({ ...d, category })} placeholder="— Choisir —" options={(targets.data?.categories ?? []).map((c) => ({ value: String(c.id), label: c.label }))} />
              )}
            </FormGrid>
            <FormGrid cols={3}>
              {d.what === "product" && (
                <Select
                  label="Type de tarif"
                  value={d.mode}
                  onChange={(v) => set({ ...d, mode: v as RuleDraft["mode"] })}
                  options={[
                    { value: "price", label: "Prix fixe" },
                    { value: "discount", label: "Remise en %" },
                  ]}
                />
              )}
              <NumberInput label={fixed ? `Prix / ${unitName(d.product?.unit)} (MAD)` : "Remise (%)"} value={d.amount} onChange={(amount) => set({ ...d, amount })} min={0} max={fixed ? undefined : 100} />
              <NumberInput label="À partir de (quantité)" value={d.min_qty} onChange={(min_qty) => set({ ...d, min_qty })} min={0} hint={d.product && d.what === "product" ? `en ${unitName(d.product.unit)}` : "en pièces, kg ou lots selon le produit"} />
              <TextInput label="Valable à partir du" type="date" value={d.starts_on} onChange={(starts_on) => set({ ...d, starts_on })} hint="Facultatif" />
              <TextInput label="Jusqu'au" type="date" value={d.ends_on} onChange={(ends_on) => set({ ...d, ends_on })} hint="Facultatif" />
            </FormGrid>
            <TextInput label="Note interne" value={d.note} onChange={(note) => set({ ...d, note })} maxLength={300} />
            <Checkbox label="Actif" checked={d.active} onChange={(active) => set({ ...d, active })} />
          </>
        );
      }}
    />
  );
}

/** Champ de recherche avec liste de résultats à cliquer. */
function SearchPick({ label, value, onChange, q, setQ, results, loading, placeholder }: { label: string; value: Picked | null; onChange: (v: Picked | null) => void; q: string; setQ: (v: string) => void; results: Picked[] | undefined; loading: boolean; placeholder: string }) {
  if (value)
    return (
      <div className="flex flex-col gap-1">
        <span className="text-xs font-medium text-navy/75">{label}</span>
        <div className="flex items-center justify-between gap-2 rounded-md border border-gold/50 bg-ivory px-3 py-2 text-sm">
          <span className="min-w-0 truncate">{value.label}</span>
          <button type="button" className="text-xs text-gold-deep underline" onClick={() => onChange(null)}>
            Changer
          </button>
        </div>
      </div>
    );
  return (
    <div>
      <TextInput label={label} type="search" value={q} onChange={setQ} placeholder={placeholder} />
      {q.trim() && (
        <ul className="mt-1 max-h-44 overflow-y-auto rounded-md border border-navy/15 bg-white text-sm">
          {(results ?? []).map((r) => (
            <li key={r.id}>
              <button type="button" className="w-full px-3 py-2 text-left hover:bg-cream" onClick={() => onChange(r)}>
                {r.label}
              </button>
            </li>
          ))}
          {!loading && !results?.length && <li className="px-3 py-2 text-navy/55">Aucun résultat.</li>}
        </ul>
      )}
    </div>
  );
}

function ClientSearch({ value, onChange }: { value: Picked | null; onChange: (v: Picked | null) => void }) {
  const [q, setQ] = useState("");
  const dq = useDebounced(q.trim());
  const { data, loading } = useResource<Paginated<Customer>>(dq ? `/api/admin/customers${qs({ q: dq })}` : null);
  const results = data?.items.map((c) => ({ id: c.id, label: `${c.company?.name ? `${c.company.name} — ` : ""}${c.name} (${c.email})${c.pro_status === "approved" ? "" : " · compte pro non validé"}` }));
  return <SearchPick label="Client" value={value} onChange={onChange} q={q} setQ={setQ} results={results} loading={loading} placeholder="Nom, société ou e-mail" />;
}

function ProductSearch({ value, onChange }: { value: Picked | null; onChange: (v: Picked | null) => void }) {
  const [q, setQ] = useState("");
  const dq = useDebounced(q.trim());
  const { data, loading } = useResource<Targets>(dq ? `/api/admin/pricing-targets${qs({ q: dq })}` : null);
  const results = data?.products.map((p) => ({ id: p.id, unit: p.sale_unit, label: `${p.name ?? p.sku} (${p.sku})${p.price ? ` — ${money(p.price)} / ${unitName(p.sale_unit)}` : ""}` }));
  return <SearchPick label="Produit" value={value} onChange={onChange} q={q} setQ={setQ} results={results} loading={loading} placeholder="Nom ou référence" />;
}

/* ------------------------------------------------------------------ */
/* Priorité                                                            */
/* ------------------------------------------------------------------ */

function Priority() {
  const api = useApi();
  const toast = useToast();
  const { user } = useAuth();
  const { data, error, loading, reload, setData } = useResource<PriceLevel[]>("/api/admin/pricing-priority");
  const [busy, setBusy] = useState(false);
  const admin = user?.role === "admin";
  const move = async (i: number, d: -1 | 1) => {
    const next = [...data!];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    setBusy(true);
    try {
      const saved = await api.put<{ value: PriceLevel[] }>("/api/admin/settings/pricing_priority", next);
      setData(saved.value);
      toast.success("Priorité enregistrée.");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (loading && !data) return <Loading />;
  return (
    <Card title="Quel tarif s'applique en premier ?">
      <p className="mb-4 max-w-2xl text-sm text-navy/65">
        Quand plusieurs tarifs existent pour un même client et un même produit, le premier de cette liste l&apos;emporte. S&apos;il n&apos;y en a aucun, le client voit le prix professionnel ou public de la fiche, sinon « sur devis ».
      </p>
      <ol className="max-w-2xl divide-y divide-navy/5 rounded-md border border-navy/10">
        {(data ?? []).map((l, i) => (
          <li key={l} className="flex items-center gap-3 px-4 py-3">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-navy text-xs font-semibold text-ivory">{i + 1}</span>
            <span className="flex-1">
              <span className="block text-sm font-medium">{PRICE_LEVEL[l].label}</span>
              <span className="block text-xs text-navy/55">{PRICE_LEVEL[l].hint}</span>
            </span>
            {admin && <MoveButtons label={PRICE_LEVEL[l].label} first={i === 0} last={i === data!.length - 1} onMove={(d) => move(i, d)} disabled={busy} />}
          </li>
        ))}
      </ol>
      {!admin && (
        <div className="mt-4">
          <Notice>Seul un administrateur peut changer cet ordre.</Notice>
        </div>
      )}
    </Card>
  );
}
