"use client";

import { RequireArea } from "@/components/admin/AdminShell";
import { useApi } from "@/components/admin/AuthProvider";
import { cleanL3, fromTexts, L3Fields, nameOf, TEXT_FIELDS, type Texts, toTexts } from "@/components/admin/catalog";
import CrudPanel from "@/components/admin/CrudPanel";
import { I18nEditor } from "@/components/admin/i18n";
import { ImageInput } from "@/components/admin/media";
import { useToast } from "@/components/admin/Toast";
import { Badge, Button, Checkbox, FormGrid, PageHeader, Select, TextInput } from "@/components/admin/ui";
import { errorMessage } from "@/lib/admin/api";
import type { Collection, L3 } from "@/lib/admin/types";

interface Draft {
  slug: string;
  kind: "season" | "custom";
  name: L3;
  texts: Texts;
  image: string;
  active: boolean;
  in_menu: boolean;
  featured: boolean;
  auto_feature: boolean;
  period_start: string;
  period_end: string;
}

const PATH = "/api/admin/collections";
const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
/** « 11-01 » → « 1 novembre » */
const dayLabel = (d: string) => (d ? `${Number(d.slice(3))} ${MONTHS[Number(d.slice(0, 2)) - 1]}` : "…");

export default function CollectionsPage() {
  return (
    <RequireArea area="catalog">
      <PageHeader title="Collections & saisons" subtitle="Été, Hiver, Mi-saison, Toute saison… et vos sélections spéciales" />
      <Panel />
    </RequireArea>
  );
}

function Panel() {
  const api = useApi();
  const toast = useToast();
  const patch = async (c: Collection, body: Partial<Collection>, reload: () => void) => {
    try {
      await api.patch(`${PATH}/${c.id}`, body);
      toast.success("Collection mise à jour.");
      reload();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <CrudPanel<Collection, Draft>
      path={PATH}
      newLabel="Nouvelle collection"
      wide
      sortable
      intro="Une collection regroupe des produits sans les sortir de leur rayon : la masquer ne retire aucun article du catalogue. La collection « à la une » s'affiche sur la page d'accueil et en tête du menu."
      keyOf={(c) => c.id}
      describe={nameOf}
      removeNote={(c) => `Les ${c.linked_count} produit(s) associé(s) restent dans leurs rayons. Pour la cacher sans la perdre, désactivez-la plutôt.`}
      columns={[
        {
          head: "Collection",
          cell: (c) => (
            <>
              <span className="font-medium">{nameOf(c)}</span>
              <span className="block font-mono text-[11px] text-navy/50">/collections/{c.slug}</span>
            </>
          ),
        },
        { head: "Traductions", cell: (c) => <Translations name={c.name} /> },
        { head: "Produits", cell: (c) => <span className="tabular-nums">{c.linked_count}</span> },
        {
          head: "À la une",
          cell: (c, reload) => (
            <div className="space-y-1">
              {c.featured_now && <Badge tone="gold">★ À la une</Badge>}
              {c.auto_feature ? (
                <span className="block text-[11px] text-navy/55">
                  Automatique : du {dayLabel(c.period_start)} au {dayLabel(c.period_end)}
                </span>
              ) : (
                <Button size="sm" variant="ghost" onClick={() => patch(c, { featured: !c.featured }, reload)}>
                  {c.featured ? "Retirer" : "Mettre à la une"}
                </Button>
              )}
            </div>
          ),
        },
        {
          head: "État",
          cell: (c, reload) => (
            <button type="button" onClick={() => patch(c, { active: !c.active }, reload)} title={c.active ? "Cliquer pour désactiver" : "Cliquer pour activer"}>
              <Badge tone={c.active ? "green" : "neutral"}>{c.active ? (c.in_menu ? "Active" : "Active, hors menu") : "Désactivée"}</Badge>
            </button>
          ),
        },
      ]}
      empty={() => ({ slug: "", kind: "custom", name: {}, texts: {}, image: "", active: true, in_menu: true, featured: false, auto_feature: false, period_start: "", period_end: "" })}
      toDraft={(c) => ({
        slug: c.slug,
        kind: c.kind,
        name: c.name,
        texts: toTexts(c.description, c.seo),
        image: c.image,
        active: c.active,
        in_menu: c.in_menu,
        featured: c.featured,
        auto_feature: c.auto_feature,
        period_start: c.period_start,
        period_end: c.period_end,
      })}
      toBody={(d, existing) => {
        if (!d.name.fr?.trim()) return "Le nom en français est obligatoire.";
        if (d.auto_feature && (!d.period_start || !d.period_end)) return "Indiquez le début et la fin de la période de mise en avant.";
        const { slug, texts, name, ...rest } = d;
        return { ...rest, name: cleanL3(name), ...fromTexts(texts), ...(slug.trim() && slug.trim() !== existing?.slug ? { slug: slug.trim() } : {}) };
      }}
      form={(d, set, existing) => (
        <>
          <L3Fields label="Nom" value={d.name} onChange={(name) => set({ ...d, name })} />
          <FormGrid>
            <Select
              label="Type"
              value={d.kind}
              onChange={(v) => set({ ...d, kind: v as Draft["kind"] })}
              options={[
                { value: "season", label: "Saison (proposée dans le filtre « Saison »)" },
                { value: "custom", label: "Sélection spéciale" },
              ]}
            />
            <TextInput
              label="Adresse de la page"
              value={d.slug}
              onChange={(slug) => set({ ...d, slug })}
              placeholder="créée à partir du nom"
              hint={existing ? "Si vous la changez, l'ancienne adresse redirige vers la nouvelle." : undefined}
            />
          </FormGrid>
          <div className="grid gap-2 rounded-md border border-navy/10 bg-cream/40 p-3 sm:grid-cols-2">
            <Checkbox label="Active" hint="Décochée : la page et le filtre disparaissent du site." checked={d.active} onChange={(active) => set({ ...d, active })} />
            <Checkbox label="Dans le menu" checked={d.in_menu} onChange={(in_menu) => set({ ...d, in_menu })} />
            <Checkbox label="À la une" hint="Page d'accueil et tête du menu." checked={d.featured} disabled={d.auto_feature} onChange={(featured) => set({ ...d, featured })} />
            <Checkbox label="À la une automatiquement, selon la période" checked={d.auto_feature} onChange={(auto_feature) => set({ ...d, auto_feature })} />
            {d.auto_feature && (
              <>
                <DayInput label="Du" value={d.period_start} onChange={(period_start) => set({ ...d, period_start })} />
                <DayInput label="Au" value={d.period_end} onChange={(period_end) => set({ ...d, period_end })} />
              </>
            )}
          </div>
          <ImageInput label="Image" value={d.image} onChange={(image) => set({ ...d, image })} hint="Affichée en haut de la page et sur l'accueil." />
          <I18nEditor value={d.texts} onChange={(texts) => set({ ...d, texts })} fields={TEXT_FIELDS} />
        </>
      )}
    />
  );
}

/** Pastilles FR / EN / AR : repère d'un coup d'œil les traductions manquantes. */
function Translations({ name }: { name: L3 }) {
  return (
    <span className="inline-flex gap-1">
      {(["fr", "en", "ar"] as const).map((l) => (
        <Badge key={l} tone={name[l]?.trim() ? "green" : "red"}>
          {l.toUpperCase()}
        </Badge>
      ))}
    </span>
  );
}

/** Jour et mois, valables chaque année (format MM-JJ). */
function DayInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [m, d] = value ? value.split("-") : ["", ""];
  const max = m ? new Date(2024, Number(m), 0).getDate() : 31;
  const pad = (n: number) => String(n).padStart(2, "0");
  const set = (month: string, day: string) => onChange(month && day ? `${month}-${pad(Math.min(Number(day), new Date(2024, Number(month), 0).getDate()))}` : month ? `${month}-01` : "");
  return (
    <div className="flex items-end gap-2">
      <Select label={label} value={d} onChange={(v) => set(m || "01", v)} placeholder="jour" options={Array.from({ length: max }, (_, i) => ({ value: pad(i + 1), label: String(i + 1) }))} className="w-24" />
      <Select value={m} onChange={(v) => set(v, d || "01")} placeholder="mois" options={MONTHS.map((l, i) => ({ value: pad(i + 1), label: l }))} aria-label={`${label} : mois`} />
    </div>
  );
}
