"use client";

import CrudPanel from "./CrudPanel";
import { cleanI18n, I18nEditor, pickText } from "./i18n";
import { ImageInput } from "./media";
import { useResource } from "./hooks";
import { Badge, Button, Card, Checkbox, Empty, ErrorBox, FormGrid, Loading, NumberInput, Table, Td, TextInput } from "./ui";
import { dateOnly, dateTime } from "@/lib/admin/format";
import type { Banner, ContentPage, Faq, I18n, NewsletterSub, Post } from "@/lib/admin/types";

const int = (s: string) => Number.parseInt(s || "0", 10) || 0;
const hasFr = (v: I18n<string>, key: string) => !!(v.fr?.[key] ?? "").trim();

/* ------------------------------------------------------------------ */
/* Pages                                                               */
/* ------------------------------------------------------------------ */

interface PageDraft {
  slug: string;
  i18n: I18n<"title" | "body" | "seo_title" | "seo_description">;
}

export function PagesSection() {
  return (
    <CrudPanel<ContentPage, PageDraft>
      path="/api/admin/pages"
      newLabel="Nouvelle page"
      wide
      intro="Pages éditoriales du site (à propos, CGV, livraison…). Le slug sert d'adresse : /fr/page/<slug> selon le site."
      keyOf={(p) => p.slug}
      describe={(p) => pickText(p.i18n, "title") || p.slug}
      columns={[
        { head: "Titre", cell: (p) => <span className="font-medium">{pickText(p.i18n, "title") || "—"}</span> },
        { head: "Slug", cell: (p) => <span className="font-mono text-xs">{p.slug}</span> },
        { head: "Langues", cell: (p) => <LangDots value={p.i18n} field="title" /> },
        { head: "Mise à jour", cell: (p) => <span className="text-xs text-navy/60">{dateTime(p.updated_at)}</span> },
      ]}
      empty={() => ({ slug: "", i18n: {} })}
      toDraft={(p) => ({ slug: p.slug, i18n: p.i18n ?? {} })}
      toBody={(d) => {
        if (d.slug.trim().length < 2) return "Le slug est obligatoire.";
        if (!hasFr(d.i18n, "title")) return "Le titre français est obligatoire.";
        return { slug: d.slug.trim(), i18n: cleanI18n(d.i18n) };
      }}
      form={(d, set) => (
        <>
          <TextInput label="Slug *" value={d.slug} onChange={(v) => set({ ...d, slug: v })} hint="Ex. : a-propos, cgv, livraison" />
          <I18nEditor
            value={d.i18n}
            onChange={(v) => set({ ...d, i18n: v })}
            fields={[
              { key: "title", label: "Titre" },
              { key: "body", label: "Contenu", multiline: true, rows: 12, hint: "Texte simple ; une ligne vide sépare les paragraphes." },
              { key: "seo_title", label: "Titre SEO", max: 70 },
              { key: "seo_description", label: "Méta-description", multiline: true, rows: 2, max: 160 },
            ]}
          />
        </>
      )}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Bannières                                                           */
/* ------------------------------------------------------------------ */

interface BannerDraft {
  placement: string;
  i18n: I18n<"title" | "subtitle" | "cta">;
  link: string;
  image: string;
  active: boolean;
  position: string;
}

export function BannersSection() {
  return (
    <CrudPanel<Banner, BannerDraft>
      path="/api/admin/banners"
      newLabel="Nouvelle bannière"
      wide
      intro="Bannières affichées sur le site (emplacement « home » = page d'accueil)."
      keyOf={(b) => b.id}
      describe={(b) => pickText(b.i18n, "title") || `Bannière #${b.id}`}
      columns={[
        {
          head: "",
          cell: (b) =>
            b.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={b.image} alt="" className="h-10 w-16 rounded bg-cream object-cover" />
            ) : (
              <div className="h-10 w-16 rounded bg-cream" />
            ),
        },
        { head: "Titre", cell: (b) => <span className="font-medium">{pickText(b.i18n, "title") || "—"}</span> },
        { head: "Emplacement", cell: (b) => <span className="font-mono text-xs">{b.placement}</span> },
        { head: "Lien", cell: (b) => <span className="text-xs text-navy/60">{b.link || "—"}</span> },
        { head: "Pos.", cell: (b) => b.position },
        { head: "État", cell: (b) => (b.active ? <Badge tone="green">Active</Badge> : <Badge>Inactive</Badge>) },
      ]}
      empty={(rows) => ({ placement: "home", i18n: {}, link: "", image: "", active: true, position: String(rows.length) })}
      toDraft={(b) => ({ placement: b.placement, i18n: b.i18n ?? {}, link: b.link, image: b.image, active: b.active, position: String(b.position) })}
      toBody={(d) => ({
        placement: d.placement.trim() || "home",
        i18n: cleanI18n(d.i18n),
        link: d.link.trim(),
        image: d.image.trim(),
        active: d.active,
        position: int(d.position),
      })}
      form={(d, set) => (
        <>
          <FormGrid cols={3}>
            <TextInput label="Emplacement" value={d.placement} onChange={(v) => set({ ...d, placement: v })} maxLength={40} hint="home, boutique, ofeir…" />
            <TextInput label="Lien" value={d.link} onChange={(v) => set({ ...d, link: v })} maxLength={300} hint="Ex. : /nouveautes" />
            <NumberInput label="Position" value={d.position} onChange={(v) => set({ ...d, position: v })} step={1} />
          </FormGrid>
          <ImageInput label="Image" value={d.image} onChange={(v) => set({ ...d, image: v })} />
          <Checkbox label="Active" checked={d.active} onChange={(v) => set({ ...d, active: v })} />
          <I18nEditor
            value={d.i18n}
            onChange={(v) => set({ ...d, i18n: v })}
            fields={[
              { key: "title", label: "Titre" },
              { key: "subtitle", label: "Sous-titre" },
              { key: "cta", label: "Bouton (CTA)" },
            ]}
          />
        </>
      )}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Journal                                                             */
/* ------------------------------------------------------------------ */

interface PostDraft {
  slug: string;
  i18n: I18n<"title" | "excerpt" | "body">;
  cover: string;
  tags: string;
  published: boolean;
  published_at: string; // valeur datetime-local
}

/** ISO → valeur pour <input type="datetime-local"> (heure locale). */
function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const off = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - off).toISOString().slice(0, 16);
}

export function PostsSection() {
  return (
    <CrudPanel<Post, PostDraft>
      path="/api/admin/posts"
      newLabel="Nouvel article"
      wide
      intro="Articles du journal (conseils, nouveautés, guides gros & export)."
      keyOf={(p) => p.id}
      describe={(p) => pickText(p.i18n, "title") || p.slug}
      columns={[
        {
          head: "",
          cell: (p) =>
            p.cover ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.cover} alt="" className="h-10 w-14 rounded bg-cream object-cover" />
            ) : (
              <div className="h-10 w-14 rounded bg-cream" />
            ),
        },
        {
          head: "Titre",
          cell: (p) => (
            <div>
              <p className="font-medium">{pickText(p.i18n, "title") || "—"}</p>
              <p className="font-mono text-[11px] text-navy/50">{p.slug}</p>
            </div>
          ),
        },
        { head: "Tags", cell: (p) => <span className="text-xs text-navy/60">{(p.tags ?? []).join(", ") || "—"}</span> },
        { head: "Langues", cell: (p) => <LangDots value={p.i18n} field="title" /> },
        {
          head: "Publication",
          cell: (p) =>
            p.published ? (
              <span className="flex flex-col gap-0.5">
                <Badge tone="green">Publié</Badge>
                <span className="text-[11px] text-navy/50">{dateOnly(p.published_at)}</span>
              </span>
            ) : (
              <Badge>Brouillon</Badge>
            ),
        },
      ]}
      empty={() => ({ slug: "", i18n: {}, cover: "", tags: "", published: false, published_at: "" })}
      toDraft={(p) => ({
        slug: p.slug,
        i18n: p.i18n ?? {},
        cover: p.cover ?? "",
        tags: (p.tags ?? []).join(", "),
        published: p.published,
        published_at: toLocalInput(p.published_at),
      })}
      toBody={(d) => {
        if (!hasFr(d.i18n, "title")) return "Le titre français est obligatoire.";
        const slug = d.slug.trim() || (d.i18n.fr?.title ?? "");
        if (slug.trim().length < 2) return "Le slug est obligatoire.";
        let published_at: string | null = null;
        if (d.published_at) {
          const t = new Date(d.published_at);
          if (Number.isNaN(t.getTime())) return "Date de publication invalide.";
          published_at = t.toISOString();
        } else if (d.published) published_at = new Date().toISOString();
        return {
          slug,
          i18n: cleanI18n(d.i18n),
          cover: d.cover.trim(),
          tags: d.tags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean)
            .slice(0, 20),
          published: d.published,
          published_at,
        };
      }}
      form={(d, set) => (
        <>
          <FormGrid>
            <TextInput label="Slug" value={d.slug} onChange={(v) => set({ ...d, slug: v })} hint="Généré depuis le titre FR si vide." />
            <TextInput label="Tags" value={d.tags} onChange={(v) => set({ ...d, tags: v })} hint="Séparés par des virgules" />
          </FormGrid>
          <ImageInput label="Image de couverture" value={d.cover} onChange={(v) => set({ ...d, cover: v })} />
          <div className="flex flex-wrap items-end gap-4">
            <Checkbox label="Publié" checked={d.published} onChange={(v) => set({ ...d, published: v })} />
            <TextInput
              type="datetime-local"
              label="Date de publication"
              value={d.published_at}
              onChange={(v) => set({ ...d, published_at: v })}
              hint="Vide = maintenant lors de la publication."
            />
          </div>
          <I18nEditor
            value={d.i18n}
            onChange={(v) => set({ ...d, i18n: v })}
            fields={[
              { key: "title", label: "Titre" },
              { key: "excerpt", label: "Chapô / extrait", multiline: true, rows: 3 },
              { key: "body", label: "Contenu", multiline: true, rows: 14, hint: "Texte simple ; une ligne vide sépare les paragraphes." },
            ]}
          />
        </>
      )}
    />
  );
}

/* ------------------------------------------------------------------ */
/* FAQ                                                                 */
/* ------------------------------------------------------------------ */

interface FaqDraft {
  topic: string;
  i18n: I18n<"q" | "a">;
  position: string;
  active: boolean;
}

export function FaqSection() {
  return (
    <CrudPanel<Faq, FaqDraft>
      path="/api/admin/faqs"
      newLabel="Nouvelle question"
      wide
      intro="Questions fréquentes, regroupées par thème (commande, livraison, gros…)."
      keyOf={(f) => f.id}
      describe={(f) => pickText(f.i18n, "q") || `Question #${f.id}`}
      columns={[
        { head: "Thème", cell: (f) => <Badge tone="gold">{f.topic}</Badge> },
        { head: "Question", cell: (f) => <span className="font-medium">{pickText(f.i18n, "q") || "—"}</span> },
        { head: "Langues", cell: (f) => <LangDots value={f.i18n} field="q" /> },
        { head: "Pos.", cell: (f) => f.position },
        { head: "État", cell: (f) => (f.active ? <Badge tone="green">Active</Badge> : <Badge>Masquée</Badge>) },
      ]}
      empty={(rows) => ({ topic: "general", i18n: {}, position: String(rows.length), active: true })}
      toDraft={(f) => ({ topic: f.topic, i18n: f.i18n ?? {}, position: String(f.position), active: f.active })}
      toBody={(d) => {
        if (!hasFr(d.i18n, "q")) return "La question en français est obligatoire.";
        return { topic: d.topic.trim() || "general", i18n: cleanI18n(d.i18n), position: int(d.position), active: d.active };
      }}
      form={(d, set) => (
        <>
          <FormGrid cols={3}>
            <TextInput label="Thème" value={d.topic} onChange={(v) => set({ ...d, topic: v })} maxLength={40} hint="commande, livraison, gros, general…" />
            <NumberInput label="Position" value={d.position} onChange={(v) => set({ ...d, position: v })} step={1} />
            <div className="flex items-end pb-2">
              <Checkbox label="Active" checked={d.active} onChange={(v) => set({ ...d, active: v })} />
            </div>
          </FormGrid>
          <I18nEditor
            value={d.i18n}
            onChange={(v) => set({ ...d, i18n: v })}
            fields={[
              { key: "q", label: "Question" },
              { key: "a", label: "Réponse", multiline: true, rows: 6 },
            ]}
          />
        </>
      )}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Newsletter                                                          */
/* ------------------------------------------------------------------ */

function csvCell(s: string) {
  return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function exportNewsletterCsv(rows: NewsletterSub[]) {
  const lines = ["email,langue,date_inscription", ...rows.map((r) => [r.email, r.lang, r.created_at].map((v) => csvCell(String(v ?? ""))).join(","))];
  const blob = new Blob([`\uFEFF${lines.join("\n")}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `newsletter-luxbal-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function NewsletterSection() {
  const { data, error, loading, reload } = useResource<NewsletterSub[]>("/api/admin/newsletter");
  return (
    <Card
      title={`Abonnés newsletter${data ? ` (${data.length})` : ""}`}
      padded={false}
      actions={
        <Button size="sm" variant="secondary" disabled={!data?.length} onClick={() => data && exportNewsletterCsv(data)}>
          Exporter en CSV
        </Button>
      }
    >
      {error && (
        <div className="p-3">
          <ErrorBox message={error} onRetry={reload} />
        </div>
      )}
      {loading && !data ? (
        <Loading />
      ) : !data?.length ? (
        <Empty>Aucun abonné pour le moment.</Empty>
      ) : (
        <Table head={["E-mail", "Langue", "Inscription"]}>
          {data.map((s) => (
            <tr key={s.email}>
              <Td>{s.email}</Td>
              <Td className="uppercase">{s.lang}</Td>
              <Td className="text-xs text-navy/60">{dateTime(s.created_at)}</Td>
            </tr>
          ))}
        </Table>
      )}
    </Card>
  );
}

/* ------------------------------------------------------------------ */

function LangDots<K extends string>({ value, field }: { value: I18n<K> | undefined; field: K }) {
  return (
    <span className="flex gap-1">
      {(["fr", "en", "ar"] as const).map((l) => {
        const ok = !!(value?.[l]?.[field] ?? "").trim();
        return (
          <span key={l} className={`rounded px-1 text-[10px] font-semibold ${ok ? "bg-emerald-50 text-emerald-800" : "bg-navy/5 text-navy/30 line-through"}`}>
            {l.toUpperCase()}
          </span>
        );
      })}
    </span>
  );
}
