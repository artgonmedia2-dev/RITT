"use client";

import { useMemo, useState } from "react";
import { RequireArea } from "@/components/admin/AdminShell";
import { useApi } from "@/components/admin/AuthProvider";
import { categoryOptions, cleanL3, fromTexts, L3Fields, moved, MoveButtons, nameOf, TEXT_FIELDS, type Texts, toTexts, useCategories } from "@/components/admin/catalog";
import { I18nEditor } from "@/components/admin/i18n";
import { ImageInput } from "@/components/admin/media";
import { useToast } from "@/components/admin/Toast";
import { Badge, Button, Card, Checkbox, Empty, ErrorBox, FormGrid, Loading, Modal, Notice, NumberInput, PageHeader, Select, Table, Td, TextInput } from "@/components/admin/ui";
import { ApiError, errorMessage } from "@/lib/admin/api";
import { CHANNEL, CONDITION, entries, FILTER, GENDER, SALE_UNIT, UNIVERSE } from "@/lib/admin/format";
import type { Category, CategoryRule, Channel, Condition, FilterKey, Gender, L3, LotKind, SaleUnit, Universe } from "@/lib/admin/types";

const PATH = "/api/admin/categories";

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
  const { data, error, loading, reload } = useCategories();
  const [open, setOpen] = useState<Set<number>>(new Set());
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<{ cat?: Category; parent?: Category } | null>(null);
  const [removing, setRemoving] = useState<Category | null>(null);

  const cats = useMemo(() => data ?? [], [data]);
  const needle = q.trim().toLowerCase();
  const rows = useMemo(() => {
    if (needle) return cats.filter((c) => [c.name.fr, c.name.en, c.name.ar, c.path].some((x) => x?.toLowerCase().includes(needle)));
    const byId = new Map(cats.map((c) => [c.id, c]));
    // Une ligne est affichée si tous ses parents sont dépliés
    return cats.filter((c) => {
      for (let p = c.parent_id; p != null; p = byId.get(p)?.parent_id ?? null) if (!open.has(p)) return false;
      return true;
    });
  }, [cats, needle, open]);

  const act = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    try {
      await fn();
      if (ok) toast.success(ok);
      reload();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const patch = (c: Category, body: Partial<Category>, ok: string) => act(() => api.patch(`${PATH}/${c.id}`, body), ok);
  const siblings = (c: Category) => cats.filter((x) => x.parent_id === c.parent_id).map((x) => x.id);
  const move = (c: Category, d: -1 | 1) => {
    const ids = moved(siblings(c), c.id, d);
    if (ids) void act(() => api.post(`${PATH}/reorder`, { ids }));
  };
  const toggle = (id: number) =>
    setOpen((s) => {
      const n = new Set(s);
      if (!n.delete(id)) n.add(id);
      return n;
    });
  const parents = cats.filter((c) => c.children_count);
  const allOpen = parents.length > 0 && parents.every((c) => open.has(c.id));

  return (
    <>
      <PageHeader
        title="Catégories"
        subtitle="Le menu du site suit exactement cette liste : ordre, noms et traductions"
        actions={
          <Button variant="gold" onClick={() => setEditing({})}>
            + Nouvelle catégorie
          </Button>
        }
      />
      {error && <ErrorBox message={error} onRetry={reload} />}
      <Card padded={false}>
        <div className="flex flex-wrap gap-3 border-b border-navy/10 p-3">
          <div className="min-w-48 flex-1">
            <TextInput type="search" value={q} onChange={setQ} placeholder="Chercher une catégorie…" aria-label="Chercher une catégorie" />
          </div>
          <Button variant="secondary" onClick={() => setOpen(allOpen ? new Set() : new Set(parents.map((c) => c.id)))} disabled={!!needle}>
            {allOpen ? "Tout replier" : "Tout déplier"}
          </Button>
        </div>
        {loading && !data ? (
          <Loading />
        ) : !rows.length ? (
          <Empty>Aucune catégorie.</Empty>
        ) : (
          <Table head={["Ordre", "Catégorie", "Traductions", "Produits", "État", ""]}>
            {rows.map((c) => {
              const sib = siblings(c);
              const missing = (["fr", "en", "ar"] as const).filter((l) => !c.name[l]?.trim());
              const auto = Object.keys(c.rule ?? {}).length > 0;
              return (
                <tr key={c.id} className="hover:bg-cream/50">
                  <Td className="w-16">{!needle && <MoveButtons label={nameOf(c)} first={sib[0] === c.id} last={sib.at(-1) === c.id} onMove={(d) => move(c, d)} disabled={busy} />}</Td>
                  <Td>
                    <div style={{ paddingLeft: needle ? 0 : c.depth * 22 }}>
                      {c.children_count > 0 && !needle ? (
                        <button type="button" onClick={() => toggle(c.id)} aria-expanded={open.has(c.id)} className="text-left font-medium hover:text-gold-deep">
                          <span aria-hidden className="mr-1.5 inline-block w-3 text-navy/50">
                            {open.has(c.id) ? "▾" : "▸"}
                          </span>
                          {nameOf(c)} <span className="text-xs font-normal text-navy/50">({c.children_count})</span>
                        </button>
                      ) : (
                        <span className={c.depth ? "pl-[18px]" : "pl-[18px] font-medium"}>{nameOf(c)}</span>
                      )}
                      <span className="block pl-[18px] font-mono text-[11px] text-navy/50">/{c.path}</span>
                    </div>
                  </Td>
                  <Td>
                    {missing.length ? <Badge tone="red">Manque {missing.join(", ").toUpperCase()}</Badge> : <Badge tone="green">Complètes</Badge>}
                  </Td>
                  <Td className="whitespace-nowrap">
                    <span className="tabular-nums">{c.link ? "—" : c.product_count}</span>
                    {auto && (
                      <span className="ml-2" title="Des produits y entrent automatiquement, selon une règle">
                        <Badge tone="blue">Auto</Badge>
                      </span>
                    )}
                  </Td>
                  <Td>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => patch(c, { active: !c.active }, c.active ? "Catégorie désactivée." : "Catégorie activée.")}
                      title={c.active ? "Cliquer pour désactiver" : "Cliquer pour activer"}
                    >
                      {!c.active ? <Badge>Désactivée</Badge> : !c.visible ? <Badge tone="amber">Parent désactivé</Badge> : c.in_menu ? <Badge tone="green">Active</Badge> : <Badge tone="blue">Active, hors menu</Badge>}
                    </button>
                  </Td>
                  <Td className="whitespace-nowrap text-right">
                    <Button size="sm" variant="ghost" onClick={() => setEditing({ parent: c })}>
                      + Sous-catégorie
                    </Button>{" "}
                    <Button size="sm" variant="secondary" onClick={() => setEditing({ cat: c })}>
                      Modifier
                    </Button>{" "}
                    <Button size="sm" variant="ghost" className="text-red-700" onClick={() => setRemoving(c)}>
                      Supprimer
                    </Button>
                  </Td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>

      {editing && (
        <Editor
          key={editing.cat?.id ?? `new-${editing.parent?.id ?? 0}`}
          cat={editing.cat}
          parent={editing.parent}
          cats={cats}
          onClose={() => setEditing(null)}
          onSaved={(parentId) => {
            setEditing(null);
            if (parentId != null) setOpen((s) => new Set(s).add(parentId));
            reload();
          }}
        />
      )}
      {removing && (
        <Remove
          cat={removing}
          cats={cats}
          onClose={() => setRemoving(null)}
          onDone={() => {
            setRemoving(null);
            reload();
          }}
        />
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Suppression contrôlée                                               */
/* ------------------------------------------------------------------ */

function Remove({ cat, cats, onClose, onDone }: { cat: Category; cats: Category[]; onClose: () => void; onDone: () => void }) {
  const api = useApi();
  const toast = useToast();
  const [target, setTarget] = useState(cat.parent_id != null ? String(cat.parent_id) : "");
  const [linked, setLinked] = useState(cat.linked_count);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const blocked = cat.children_count > 0;

  const remove = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.del(`${PATH}/${cat.id}${linked && target ? `?move_to=${target}` : ""}`);
      toast.success(linked ? "Catégorie supprimée, produits déplacés." : "Catégorie supprimée.");
      onDone();
    } catch (e) {
      // Un produit a pu être ajouté entre-temps : le contrôle final est fait par l'API
      const n = e instanceof ApiError ? (e.details as { products?: number } | undefined)?.products : undefined;
      if (n) setLinked(n);
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      title={`Supprimer « ${nameOf(cat)} »`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          {!blocked && (
            <Button variant="danger" onClick={remove} loading={busy} disabled={linked > 0 && !target}>
              {linked > 0 ? "Déplacer et supprimer" : "Supprimer"}
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-4 text-sm">
        {error && <ErrorBox message={error} />}
        {blocked ? (
          <Notice tone="warning">
            Cette catégorie contient {cat.children_count} sous-catégorie(s). Déplacez-les ou supprimez-les d&apos;abord. Pour la cacher tout de suite, désactivez-la : ses sous-catégories disparaîtront aussi du site.
          </Notice>
        ) : linked > 0 ? (
          <>
            <p>
              <strong>{linked} produit(s)</strong> sont rangés ici. Aucun ne sera supprimé : choisissez leur nouveau rayon.
            </p>
            <Select label="Déplacer les produits vers" value={target} onChange={setTarget} placeholder="— Choisir —" options={categoryOptions(cats, (c) => c.id !== cat.id && !c.link)} />
          </>
        ) : (
          <p>Aucun produit n&apos;est rangé dans cette catégorie. Elle sera supprimée définitivement.</p>
        )}
        {!blocked && <p className="text-navy/60">L&apos;ancienne adresse redirigera automatiquement les visiteurs et Google.</p>}
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Création et modification                                            */
/* ------------------------------------------------------------------ */

interface Draft {
  name: L3;
  slug: string;
  parent_id: string;
  universe: Universe;
  active: boolean;
  in_menu: boolean;
  texts: Texts;
  image: string;
  filters: FilterKey[] | null;
  rule: CategoryRule;
  link: string;
}

const ALL_FILTERS = Object.keys(FILTER) as FilterKey[];

function Editor({ cat, parent, cats, onClose, onSaved }: { cat?: Category; parent?: Category; cats: Category[]; onClose: () => void; onSaved: (parentId: number | null) => void }) {
  const api = useApi();
  const toast = useToast();
  const [d, setD] = useState<Draft>(() =>
    cat
      ? {
          name: cat.name,
          slug: cat.slug,
          parent_id: cat.parent_id == null ? "" : String(cat.parent_id),
          universe: cat.universe,
          active: cat.active,
          in_menu: cat.in_menu,
          texts: toTexts(cat.description, cat.seo),
          image: cat.image,
          filters: cat.filters,
          rule: cat.rule ?? {},
          link: cat.link,
        }
      : { name: {}, slug: "", parent_id: parent ? String(parent.id) : "", universe: parent?.universe ?? "luxbal", active: true, in_menu: true, texts: {}, image: "", filters: null, rule: {}, link: "" },
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (p: Partial<Draft>) => setD((s) => ({ ...s, ...p }));

  const save = async () => {
    if (!d.name.fr?.trim()) return setError("Le nom en français est obligatoire.");
    const parentId = d.parent_id ? Number(d.parent_id) : null;
    const slug = d.slug.trim();
    const body = {
      name: cleanL3(d.name),
      parent_id: parentId,
      universe: d.universe,
      active: d.active,
      in_menu: d.in_menu,
      image: d.image,
      filters: d.filters,
      rule: cleanRule(d.rule),
      link: d.link.trim(),
      ...fromTexts(d.texts),
      ...(slug && slug !== cat?.slug ? { slug } : {}),
    };
    setSaving(true);
    setError(null);
    try {
      if (cat) await api.patch(`${PATH}/${cat.id}`, body);
      else await api.post(PATH, body);
      toast.success(cat ? "Catégorie enregistrée." : "Catégorie créée : elle est déjà dans le menu du site.");
      onSaved(parentId);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const inside = (c: Category) => !!cat && (c.id === cat.id || c.path.startsWith(`${cat.path}/`));

  return (
    <Modal
      open
      wide
      title={cat ? `Modifier « ${nameOf(cat)} »` : parent ? `Nouvelle sous-catégorie de « ${nameOf(parent)} »` : "Nouvelle catégorie"}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button onClick={save} loading={saving}>
            Enregistrer
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {error && <ErrorBox message={error} />}
        <L3Fields label="Nom" value={d.name} onChange={(name) => set({ name })} />
        <FormGrid>
          <Select label="Placée dans" value={d.parent_id} onChange={(parent_id) => set({ parent_id })} placeholder="— Menu principal —" options={categoryOptions(cats, (c) => !inside(c))} />
          <TextInput
            label="Adresse de la page"
            value={d.slug}
            onChange={(slug) => set({ slug })}
            placeholder="créée à partir du nom"
            hint={cat ? "Si elle change, l'ancienne adresse redirige automatiquement vers la nouvelle." : "Facultatif."}
          />
        </FormGrid>
        <div className="grid gap-2 rounded-md border border-navy/10 bg-cream/40 p-3 sm:grid-cols-2">
          <Checkbox label="Active" hint="Décochée : la page disparaît du site, les produits restent dans leurs autres rayons." checked={d.active} onChange={(active) => set({ active })} />
          <Checkbox label="Visible dans le menu" checked={d.in_menu} onChange={(in_menu) => set({ in_menu })} />
        </div>
        <I18nEditor value={d.texts} onChange={(texts) => set({ texts })} fields={TEXT_FIELDS} />
        <ImageInput label="Image" value={d.image} onChange={(image) => set({ image })} />

        <Section title="Filtres proposés sur la page" open={d.filters !== null}>
          <Checkbox
            label="Choisir les filtres de cette catégorie"
            hint="Décoché : mêmes filtres que la catégorie parente. Un filtre sans aucune valeur disponible n'est jamais affiché."
            checked={d.filters !== null}
            onChange={(v) => set({ filters: v ? [...ALL_FILTERS] : null })}
          />
          {d.filters && (
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              {ALL_FILTERS.map((k) => (
                <Checkbox key={k} label={FILTER[k]} checked={d.filters!.includes(k)} onChange={(v) => set({ filters: ALL_FILTERS.filter((x) => (x === k ? v : d.filters!.includes(x))) })} />
              ))}
            </div>
          )}
        </Section>

        <Section title="Réglages avancés" open={!!d.link || Object.keys(d.rule).length > 0 || d.universe === "ofeir"}>
          <div className="space-y-4">
            <p className="text-xs text-navy/60">
              Les produits que vous rangez ici apparaissent toujours. Avec une règle, les produits qui remplissent <strong>toutes</strong> les conditions ci-dessous y entrent aussi automatiquement.
            </p>
            <RuleEditor value={d.rule} onChange={(rule) => set({ rule })} cats={cats} />
            <FormGrid>
              <Select label="Univers" value={d.universe} onChange={(v) => set({ universe: v as Universe })} options={entries(UNIVERSE).map(([value, label]) => ({ value, label }))} />
              <TextInput label="Lien vers une autre page du site" value={d.link} onChange={(link) => set({ link })} placeholder="/vente-en-gros" hint="Facultatif : l'entrée du menu ouvre cette page au lieu d'un rayon." />
            </FormGrid>
          </div>
        </Section>
      </div>
    </Modal>
  );
}

function Section({ title, open: initial = false, children }: { title: string; open?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(initial);
  return (
    <details className="rounded-md border border-navy/15 bg-white" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="cursor-pointer px-4 py-3 text-sm font-medium">{title}</summary>
      <div className="border-t border-navy/10 px-4 py-4">{children}</div>
    </details>
  );
}

function cleanRule(r: CategoryRule): CategoryRule {
  return Object.fromEntries(Object.entries(r).filter(([, v]) => v !== undefined && v !== false && v !== "" && !(Array.isArray(v) && !v.length) && !Number.isNaN(v))) as CategoryRule;
}

function RuleEditor({ value: r, onChange, cats }: { value: CategoryRule; onChange: (r: CategoryRule) => void; cats: Category[] }) {
  const set = (p: Partial<CategoryRule>) => onChange(cleanRule({ ...r, ...p }));
  const one = <T extends string>(v: string) => (v ? [v as T] : undefined);
  const count = (v: string) => (v.trim() ? Math.max(1, Math.round(Number(v))) : undefined);
  const opts = <K extends string>(o: Record<K, string>) => entries(o).map(([value, label]) => ({ value, label }));
  return (
    <>
      <FormGrid cols={3}>
        {/* Une règle à plusieurs valeurs (posée par le site) est conservée tant qu'on ne la change pas */}
        <Select label="Genre" value={r.gender?.length === 1 ? r.gender[0] : ""} onChange={(v) => set({ gender: one<Gender>(v) })} placeholder={(r.gender?.length ?? 0) > 1 ? r.gender!.map((g) => GENDER[g]).join(" + ") : "Indifférent"} options={opts(GENDER)} />
        <Select label="État" value={r.condition?.[0] ?? ""} onChange={(v) => set({ condition: one<Condition>(v) })} placeholder="Indifférent" options={opts(CONDITION)} />
        <Select label="Type de vente" value={r.sale_unit?.[0] ?? ""} onChange={(v) => set({ sale_unit: one<SaleUnit>(v) })} placeholder="Indifférent" options={opts(SALE_UNIT)} />
        <Select label="Offre destinée à" value={r.channel ?? ""} onChange={(v) => set({ channel: (v || undefined) as Channel | undefined })} placeholder="Indifférent" options={opts(CHANNEL)} />
        <Select
          label="Contenu du lot"
          value={r.lot_kind ?? ""}
          onChange={(v) => set({ lot_kind: (v || undefined) as LotKind | undefined })}
          placeholder="Indifférent"
          options={[
            { value: "category", label: "Lot d'une seule catégorie" },
            { value: "mixed", label: "Lot mixte" },
          ]}
        />
        <Select label="Marque maison" value={r.universe ?? ""} onChange={(v) => set({ universe: (v || undefined) as Universe | undefined })} placeholder="Indifférent" options={opts(UNIVERSE)} />
        <NumberInput label="Ajoutés depuis moins de (jours)" value={r.new_days ?? ""} onChange={(v) => set({ new_days: count(v) })} min={1} max={730} step={1} />
        <NumberInput label="Seulement les derniers arrivés" value={r.latest ?? ""} onChange={(v) => set({ latest: count(v) })} min={1} max={500} step={1} hint="Nombre d'articles" />
        <Select
          label="Également présent dans"
          value={r.categories?.length === 1 ? r.categories[0] : ""}
          onChange={(v) => set({ categories: one(v) })}
          placeholder={(r.categories?.length ?? 0) > 1 ? r.categories!.join(" ou ") : "Indifférent"}
          options={categoryOptions(cats, (c) => !c.link, (c) => c.path)}
        />
      </FormGrid>
      <div className="grid gap-2 sm:grid-cols-2">
        <Checkbox label="Seulement les produits en promotion" checked={!!r.promo} onChange={(promo) => set({ promo })} />
        <Checkbox label="Seulement les produits d'une collection active" checked={!!r.in_collection} onChange={(in_collection) => set({ in_collection })} />
      </div>
    </>
  );
}
