"use client";

import { useMemo, useState } from "react";
import { RequireArea } from "@/components/admin/AdminShell";
import { useApi } from "@/components/admin/AuthProvider";
import { useConfirm } from "@/components/admin/Confirm";
import { useResource } from "@/components/admin/hooks";
import { useToast } from "@/components/admin/Toast";
import { Button, Card, Empty, ErrorBox, FormGrid, Loading, Modal, NumberInput, PageHeader, Select, Table, Td, TextInput } from "@/components/admin/ui";
import { errorMessage } from "@/lib/admin/api";
import { entries, UNIVERSE } from "@/lib/admin/format";
import type { Category, Universe } from "@/lib/admin/types";

interface Draft {
  id?: number;
  slug: string;
  parent_id: string;
  universe: Universe;
  fr: string;
  en: string;
  ar: string;
  position: string;
}

const blank = (n: number): Draft => ({ slug: "", parent_id: "", universe: "luxbal", fr: "", en: "", ar: "", position: String(n) });

export default function CategoriesPage() {
  return (
    <RequireArea area="catalog">
      <Categories />
    </RequireArea>
  );
}

function Categories() {
  const api = useApi();
  const toast = useToast();
  const confirm = useConfirm();
  const { data, error, loading, reload } = useResource<Category[]>("/api/admin/categories");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const byId = useMemo(() => new Map((data ?? []).map((c) => [c.id, c])), [data]);

  /** Tri hiérarchique : parents puis enfants. */
  const rows = useMemo(() => {
    const list = data ?? [];
    const out: { c: Category; depth: number }[] = [];
    const walk = (parent: number | null, depth: number) => {
      for (const c of list.filter((x) => x.parent_id === parent)) {
        out.push({ c, depth });
        if (depth < 5) walk(c.id, depth + 1);
      }
    };
    walk(null, 0);
    // catégories dont le parent est introuvable
    for (const c of list) if (!out.some((o) => o.c.id === c.id)) out.push({ c, depth: 0 });
    return out;
  }, [data]);

  const edit = (c: Category) =>
    setDraft({
      id: c.id,
      slug: c.slug,
      parent_id: c.parent_id == null ? "" : String(c.parent_id),
      universe: c.universe,
      fr: c.name.fr ?? "",
      en: c.name.en ?? "",
      ar: c.name.ar ?? "",
      position: String(c.position),
    });

  const save = async () => {
    if (!draft) return;
    setFormError(null);
    if (draft.slug.trim().length < 2) return setFormError("Le slug est obligatoire (2 caractères minimum).");
    if (!draft.fr.trim()) return setFormError("Le nom français est obligatoire.");
    const name: Record<string, string> = {};
    for (const l of ["fr", "en", "ar"] as const) if (draft[l].trim()) name[l] = draft[l].trim();
    const body = {
      slug: draft.slug.trim(),
      parent_id: draft.parent_id ? Number(draft.parent_id) : null,
      universe: draft.universe,
      name,
      position: Number.parseInt(draft.position || "0", 10) || 0,
    };
    setSaving(true);
    try {
      if (draft.id) await api.patch(`/api/admin/categories/${draft.id}`, body);
      else await api.post("/api/admin/categories", body);
      toast.success(draft.id ? "Catégorie mise à jour." : "Catégorie créée.");
      setDraft(null);
      reload();
    } catch (e) {
      setFormError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (c: Category) => {
    const ok = await confirm({
      title: "Supprimer la catégorie",
      message: (
        <>
          Supprimer <strong>{c.name.fr || c.slug}</strong> ? Les produits et sous-catégories rattachés ne seront pas supprimés mais n&apos;auront plus de
          catégorie / parent.
        </>
      ),
      confirmLabel: "Supprimer",
    });
    if (!ok) return;
    try {
      await api.del(`/api/admin/categories/${c.id}`);
      toast.success("Catégorie supprimée.");
      reload();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const parentOptions = (data ?? [])
    .filter((c) => c.id !== draft?.id && c.universe === draft?.universe)
    .map((c) => ({ value: String(c.id), label: c.name.fr || c.slug }));

  return (
    <>
      <PageHeader
        title="Catégories"
        subtitle="Arborescence du catalogue (le slug apparaît dans les URL du site)"
        actions={
          <Button variant="gold" onClick={() => setDraft(blank(data?.length ?? 0))}>
            + Nouvelle catégorie
          </Button>
        }
      />
      {error && <ErrorBox message={error} onRetry={reload} />}
      <Card padded={false}>
        {loading && !data ? (
          <Loading />
        ) : rows.length === 0 ? (
          <Empty>Aucune catégorie.</Empty>
        ) : (
          <Table head={["Nom (FR)", "EN", "AR", "Slug", "Univers", "Parent", "Pos.", ""]}>
            {rows.map(({ c, depth }) => (
              <tr key={c.id} className="hover:bg-cream/50">
                <Td>
                  <span style={{ paddingLeft: depth * 18 }} className="font-medium">
                    {depth > 0 && <span className="text-navy/30">└ </span>}
                    {c.name.fr || "—"}
                  </span>
                </Td>
                <Td className="text-navy/70">{c.name.en || "—"}</Td>
                <Td className="text-navy/70">
                  <span dir="rtl">{c.name.ar || "—"}</span>
                </Td>
                <Td className="font-mono text-xs">{c.slug}</Td>
                <Td className="text-xs">{UNIVERSE[c.universe] ?? c.universe}</Td>
                <Td className="text-xs text-navy/60">{c.parent_id ? byId.get(c.parent_id)?.name.fr ?? `#${c.parent_id}` : "—"}</Td>
                <Td className="tabular-nums">{c.position}</Td>
                <Td className="whitespace-nowrap text-right">
                  <Button size="sm" variant="secondary" onClick={() => edit(c)}>
                    Modifier
                  </Button>{" "}
                  <Button size="sm" variant="ghost" className="text-red-700" onClick={() => remove(c)}>
                    Supprimer
                  </Button>
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      <Modal
        open={!!draft}
        title={draft?.id ? "Modifier la catégorie" : "Nouvelle catégorie"}
        onClose={() => setDraft(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDraft(null)}>
              Annuler
            </Button>
            <Button onClick={save} loading={saving}>
              Enregistrer
            </Button>
          </>
        }
      >
        {draft && (
          <div className="space-y-4">
            {formError && <ErrorBox message={formError} />}
            <FormGrid>
              <TextInput label="Nom FR *" value={draft.fr} onChange={(v) => setDraft({ ...draft, fr: v })} />
              <TextInput label="Nom EN" value={draft.en} onChange={(v) => setDraft({ ...draft, en: v })} />
              <TextInput label="Nom AR" dir="rtl" value={draft.ar} onChange={(v) => setDraft({ ...draft, ar: v })} />
              <TextInput label="Slug *" value={draft.slug} onChange={(v) => setDraft({ ...draft, slug: v })} hint="Ex. : chemises-homme (normalisé automatiquement)" />
              <Select
                label="Univers"
                value={draft.universe}
                onChange={(v) => setDraft({ ...draft, universe: v as Universe, parent_id: "" })}
                options={entries(UNIVERSE).map(([value, label]) => ({ value, label }))}
              />
              <Select label="Catégorie parente" value={draft.parent_id} onChange={(v) => setDraft({ ...draft, parent_id: v })} placeholder="— Aucune (racine) —" options={parentOptions} />
              <NumberInput label="Position" value={draft.position} onChange={(v) => setDraft({ ...draft, position: v })} step={1} />
            </FormGrid>
          </div>
        )}
      </Modal>
    </>
  );
}
