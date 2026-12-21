"use client";

import { useState } from "react";
import { RequireArea } from "@/components/admin/AdminShell";
import { useApi, useAuth } from "@/components/admin/AuthProvider";
import { useConfirm } from "@/components/admin/Confirm";
import { NewsletterSection } from "@/components/admin/content";
import { useDebounced, useResource } from "@/components/admin/hooks";
import { useToast } from "@/components/admin/Toast";
import { Badge, Button, Card, Empty, ErrorBox, FormGrid, Loading, Modal, PageHeader, Select, Table, Tabs, Td, TextInput } from "@/components/admin/ui";
import { errorMessage } from "@/lib/admin/api";
import { dateOnly, ROLE_LABEL, waLink } from "@/lib/admin/format";
import type { AdminUser, Role, StaffRole } from "@/lib/admin/types";

const STAFF: StaffRole[] = ["admin", "catalog", "orders", "content"];
const ROLE_HELP: Record<StaffRole, string> = {
  admin: "Accès complet (équipe, paramètres, coordonnées bancaires)",
  catalog: "Produits, catégories, médias, TAJER",
  orders: "Commandes, paiements, devis, livraison, devises",
  content: "Pages, bannières, journal, FAQ, newsletter",
};

type Tab = "staff" | "customers" | "newsletter";

export default function TeamPage() {
  const [tab, setTab] = useState<Tab>("staff");
  return (
    <RequireArea area="team">
      <PageHeader title="Équipe & clients" subtitle="Comptes du back-office, comptes clients et abonnés" />
      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "staff", label: "Équipe" },
          { value: "customers", label: "Clients" },
          { value: "newsletter", label: "Newsletter" },
        ]}
      />
      {tab === "staff" && <Staff />}
      {tab === "customers" && <Customers />}
      {tab === "newsletter" && <NewsletterSection />}
    </RequireArea>
  );
}

function Staff() {
  const api = useApi();
  const toast = useToast();
  const confirm = useConfirm();
  const { user: me } = useAuth();
  const { data, error, loading, reload, setData } = useResource<AdminUser[]>("/api/admin/users");
  const [form, setForm] = useState<{ email: string; name: string; password: string; role: StaffRole } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [changing, setChanging] = useState<number | null>(null);

  const create = async () => {
    if (!form) return;
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) return setFormError("E-mail invalide.");
    if (form.name.trim().length < 2) return setFormError("Nom obligatoire.");
    if (form.password.length < 10) return setFormError("Le mot de passe doit contenir au moins 10 caractères.");
    setSaving(true);
    setFormError(null);
    try {
      await api.post("/api/admin/users", { ...form, email: form.email.trim(), name: form.name.trim() });
      toast.success("Compte créé. Communiquez le mot de passe de façon sécurisée.");
      setForm(null);
      reload();
    } catch (e) {
      setFormError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const changeRole = async (u: AdminUser, role: Role) => {
    if (role === u.role) return;
    const ok = await confirm({
      title: "Changer le rôle",
      message:
        role === "customer" ? (
          <>
            Retirer l&apos;accès au back-office à <strong>{u.email}</strong> (le compte devient un compte client) ?
          </>
        ) : (
          <>
            Passer <strong>{u.email}</strong> au rôle « {ROLE_LABEL[role]} » ? La modification prend effet à sa prochaine connexion.
          </>
        ),
      confirmLabel: "Confirmer",
      danger: role === "customer",
    });
    if (!ok) return;
    setChanging(u.id);
    try {
      const saved = await api.patch<AdminUser>(`/api/admin/users/${u.id}`, { role });
      setData((list) => (list ?? []).map((x) => (x.id === u.id ? { ...x, role: saved.role } : x)).filter((x) => x.role !== "customer"));
      toast.success("Rôle mis à jour.");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setChanging(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <ul className="grid gap-1 text-xs text-navy/60 sm:grid-cols-2">
          {STAFF.map((r) => (
            <li key={r}>
              <strong className="text-navy">{ROLE_LABEL[r]}</strong> : {ROLE_HELP[r]}
            </li>
          ))}
        </ul>
        <Button
          variant="gold"
          onClick={() => {
            setFormError(null);
            setForm({ email: "", name: "", password: "", role: "orders" });
          }}
        >
          + Nouveau membre
        </Button>
      </div>
      {error && <ErrorBox message={error} onRetry={reload} />}
      <Card padded={false}>
        {loading && !data ? (
          <Loading />
        ) : !data?.length ? (
          <Empty>Aucun membre.</Empty>
        ) : (
          <Table head={["Nom", "E-mail", "Rôle", "Créé le"]}>
            {data.map((u) => (
              <tr key={u.id}>
                <Td className="font-medium">
                  {u.name || "—"} {u.id === me?.id && <Badge tone="gold">vous</Badge>}
                </Td>
                <Td>{u.email}</Td>
                <Td>
                  <div className="flex items-center gap-2">
                    <Select
                      value={u.role}
                      onChange={(v) => changeRole(u, v as Role)}
                      disabled={changing === u.id || u.id === me?.id}
                      options={[...STAFF.map((r) => ({ value: r, label: ROLE_LABEL[r] })), { value: "customer", label: "Retirer l'accès (client)" }]}
                      aria-label={`Rôle de ${u.email}`}
                    />
                  </div>
                </Td>
                <Td className="text-xs text-navy/60">{dateOnly(u.created_at)}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      <Modal
        open={!!form}
        title="Nouveau membre de l'équipe"
        onClose={() => setForm(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setForm(null)}>
              Annuler
            </Button>
            <Button onClick={create} loading={saving}>
              Créer le compte
            </Button>
          </>
        }
      >
        {form && (
          <div className="space-y-4">
            {formError && <ErrorBox message={formError} />}
            <FormGrid>
              <TextInput label="Nom *" value={form.name} onChange={(v) => setForm({ ...form, name: v })} />
              <TextInput label="E-mail *" type="email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} autoComplete="off" />
              <TextInput
                label="Mot de passe *"
                type="text"
                value={form.password}
                onChange={(v) => setForm({ ...form, password: v })}
                autoComplete="new-password"
                hint={`${form.password.length}/10 caractères minimum`}
              />
              <Select label="Rôle" value={form.role} onChange={(v) => setForm({ ...form, role: v as StaffRole })} options={STAFF.map((r) => ({ value: r, label: ROLE_LABEL[r] }))} hint={ROLE_HELP[form.role]} />
            </FormGrid>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
                const arr = new Uint32Array(14);
                crypto.getRandomValues(arr);
                setForm({ ...form, password: Array.from(arr, (n) => chars[n % chars.length]).join("") });
              }}
            >
              Générer un mot de passe
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
}

function Customers() {
  const { data, error, loading, reload } = useResource<AdminUser[]>("/api/admin/users?customers=1");
  const [q, setQ] = useState("");
  const dq = useDebounced(q, 150).trim().toLowerCase();
  const rows = (data ?? []).filter((u) => !dq || `${u.name} ${u.email} ${u.phone ?? ""}`.toLowerCase().includes(dq));
  return (
    <Card padded={false} title={data ? `${data.length} compte(s) client (500 derniers)` : "Comptes clients"}>
      <div className="border-b border-navy/10 p-3">
        <TextInput type="search" value={q} onChange={setQ} placeholder="Filtrer par nom, e-mail, téléphone" aria-label="Filtrer" />
      </div>
      {error && (
        <div className="p-3">
          <ErrorBox message={error} onRetry={reload} />
        </div>
      )}
      {loading && !data ? (
        <Loading />
      ) : !rows.length ? (
        <Empty>Aucun client.</Empty>
      ) : (
        <Table head={["Nom", "E-mail", "Téléphone", "Inscription"]}>
          {rows.map((u) => {
            const wa = u.phone ? waLink(u.phone) : null;
            return (
              <tr key={u.id}>
                <Td className="font-medium">{u.name || "—"}</Td>
                <Td>
                  <a href={`mailto:${u.email}`} className="hover:underline">
                    {u.email}
                  </a>
                </Td>
                <Td className="whitespace-nowrap">
                  {u.phone || "—"}
                  {wa && (
                    <a href={wa} target="_blank" rel="noreferrer" className="ml-2 text-xs text-emerald-700 hover:underline">
                      WhatsApp
                    </a>
                  )}
                </Td>
                <Td className="text-xs text-navy/60">{dateOnly(u.created_at)}</Td>
              </tr>
            );
          })}
        </Table>
      )}
    </Card>
  );
}
