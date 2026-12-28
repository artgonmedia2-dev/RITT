"use client";

import { useState } from "react";
import { errorMessage } from "@/lib/admin/api";
import { useApi } from "./AuthProvider";
import { moved, MoveButtons } from "./catalog";
import { useConfirm } from "./Confirm";
import { useResource } from "./hooks";
import { useToast } from "./Toast";
import { Button, Card, Empty, ErrorBox, Loading, Modal, Table, Td } from "./ui";

export interface CrudColumn<T> {
  head: string;
  /** `reload` recharge la liste après une action faite depuis la cellule. */
  cell: (row: T, reload: () => void) => React.ReactNode;
  className?: string;
}

export interface CrudPanelProps<T, D> {
  /** Chemin de collection, ex. /api/admin/banners */
  path: string;
  /** Filtre ajouté à la lecture de la liste, ex. ?type=brand */
  query?: string;
  /** Affiche les flèches ↑ ↓ ; l'ordre est envoyé à `${path}/reorder` */
  sortable?: boolean;
  /** Précision ajoutée à la confirmation de suppression */
  removeNote?: (row: T) => React.ReactNode;
  /** Libellé du bouton de création, ex. « Nouvelle bannière » */
  newLabel: string;
  keyOf: (row: T) => string | number;
  columns: CrudColumn<T>[];
  /** Brouillon vide pour la création */
  empty: (rows: T[]) => D;
  /** Brouillon à partir d'une ligne existante */
  toDraft: (row: T) => D;
  /** Corps envoyé à l'API ; renvoyer une chaîne = message d'erreur de validation */
  toBody: (draft: D, existing?: T) => Record<string, unknown> | string;
  /** Formulaire d'édition */
  form: (draft: D, set: (d: D) => void, existing?: T) => React.ReactNode;
  /** Libellé de la ligne pour la confirmation de suppression */
  describe: (row: T) => string;
  readOnly?: boolean;
  wide?: boolean;
  intro?: React.ReactNode;
  emptyText?: string;
}

/** Liste + création / édition en modale + suppression confirmée, pour les CRUD simples de l'API. */
export default function CrudPanel<T, D>(p: CrudPanelProps<T, D>) {
  const api = useApi();
  const toast = useToast();
  const confirm = useConfirm();
  const { data, error, loading, reload } = useResource<T[]>(p.path + (p.query ?? ""));
  const [draft, setDraft] = useState<D | null>(null);
  const [existing, setExisting] = useState<T | undefined>(undefined);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const ids = (data ?? []).map((r) => Number(p.keyOf(r)));

  const move = async (row: T, delta: -1 | 1) => {
    const next = moved(ids, Number(p.keyOf(row)), delta);
    if (!next) return;
    setSaving(true);
    try {
      await api.post(`${p.path}/reorder`, { ids: next });
      reload();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const open = (row?: T) => {
    setFormError(null);
    setExisting(row);
    setDraft(row ? p.toDraft(row) : p.empty(data ?? []));
  };
  const close = () => {
    setDraft(null);
    setExisting(undefined);
  };

  const save = async () => {
    if (!draft) return;
    const body = p.toBody(draft, existing);
    if (typeof body === "string") return setFormError(body);
    setFormError(null);
    setSaving(true);
    try {
      if (existing) await api.patch(`${p.path}/${encodeURIComponent(String(p.keyOf(existing)))}`, body);
      else await api.post(p.path, body);
      toast.success(existing ? "Modifications enregistrées." : "Élément créé.");
      close();
      reload();
    } catch (e) {
      setFormError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (row: T) => {
    const ok = await confirm({ title: "Supprimer", message: <>Supprimer définitivement « {p.describe(row)} » ? {p.removeNote?.(row) ?? "Cette action est irréversible."}</>, confirmLabel: "Supprimer" });
    if (!ok) return;
    try {
      await api.del(`${p.path}/${encodeURIComponent(String(p.keyOf(row)))}`);
      toast.success("Élément supprimé.");
      reload();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <div className="space-y-4">
      {(p.intro || !p.readOnly) && (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-3xl text-sm text-navy/60">{p.intro}</div>
          {!p.readOnly && (
            <Button variant="gold" onClick={() => open()}>
              + {p.newLabel}
            </Button>
          )}
        </div>
      )}
      {error && <ErrorBox message={error} onRetry={reload} />}
      <Card padded={false}>
        {loading && !data ? (
          <Loading />
        ) : !data?.length ? (
          <Empty>{p.emptyText ?? "Aucun élément."}</Empty>
        ) : (
          <Table head={[...(p.sortable ? ["Ordre"] : []), ...p.columns.map((c) => c.head), ""]}>
            {data.map((row, n) => (
              <tr key={p.keyOf(row)} className="hover:bg-cream/50">
                {p.sortable && (
                  <Td className="w-16">
                    <MoveButtons label={p.describe(row)} first={n === 0} last={n === data.length - 1} onMove={(d) => move(row, d)} disabled={saving} />
                  </Td>
                )}
                {p.columns.map((c, i) => (
                  <Td key={i} className={c.className}>
                    {c.cell(row, reload)}
                  </Td>
                ))}
                <Td className="whitespace-nowrap text-right">
                  {!p.readOnly && (
                    <>
                      <Button size="sm" variant="secondary" onClick={() => open(row)}>
                        Modifier
                      </Button>{" "}
                      <Button size="sm" variant="ghost" className="text-red-700" onClick={() => remove(row)}>
                        Supprimer
                      </Button>
                    </>
                  )}
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      <Modal
        open={draft !== null}
        wide={p.wide}
        title={existing ? `Modifier : ${p.describe(existing)}` : p.newLabel}
        onClose={close}
        footer={
          <>
            <Button variant="secondary" onClick={close}>
              Annuler
            </Button>
            <Button onClick={save} loading={saving}>
              Enregistrer
            </Button>
          </>
        }
      >
        {draft !== null && (
          <div className="space-y-4">
            {formError && <ErrorBox message={formError} />}
            {p.form(draft, (d) => setDraft(d), existing)}
          </div>
        )}
      </Modal>
    </div>
  );
}
