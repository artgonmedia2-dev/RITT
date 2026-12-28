"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { errorMessage } from "@/lib/admin/api";
import { CHANNEL, CONDITION, dateTime, entries, GENDER, GRADE, PRICE_MODE, PRODUCT_STATUS, qtyUnit, SALE_UNIT, UNIVERSE, unitName } from "@/lib/admin/format";
import type { Attribute, Channel, Condition, Gender, Grade, I18n, L3, LotKind, PriceMode, Product, ProductInput, ProductStatus, SaleUnit, Universe } from "@/lib/admin/types";
import { COUNTRIES, countryName } from "@/lib/countries";
import { useApi } from "./AuthProvider";
import { categoryOptions, CategoryPicker, cleanL3, nameOf, useCategories, useCollections } from "./catalog";
import { useConfirm } from "./Confirm";
import { useResource } from "./hooks";
import { cleanI18n, I18nEditor, LangTabs } from "./i18n";
import { ImagesEditor } from "./media";
import { useToast } from "./Toast";
import { Badge, Button, Card, Checkbox, Field, FormGrid, Loading, Notice, NumberInput, Select, TextArea, TextInput } from "./ui";

interface VariantRow {
  key: number;
  id?: number;
  size: string;
  color: string;
  model: string;
  sku: string;
  quantity: string;
}

interface FormState {
  sku: string;
  slug: string;
  universe: Universe;
  category_id: string;
  category_ids: number[];
  collection_ids: number[];
  gender: Gender;
  condition: Condition;
  grade: Grade | "";
  brand: string;
  colors: string[];
  sizes: string;
  origin: string;
  composition: string;
  defects: string;
  sale_unit: SaleUnit;
  channels: Channel[];
  price_mode: PriceMode;
  price: string;
  promo_price: string;
  wholesale_price: string;
  wholesale_moq: string;
  export_price: string;
  quantity: string;
  moq: string;
  qty_step: string;
  low_stock: string;
  unique_piece: boolean;
  weight_kg: string;
  lot_kind: LotKind;
  lot_pieces: string;
  lot_composition: L3;
  variants: VariantRow[];
  status: ProductStatus;
  featured: boolean;
  images: string[];
  videos: string;
  i18n: I18n<"name" | "description">;
  seo: I18n<"title" | "description">;
  tajer_id: string;
}

const EMPTY: FormState = {
  sku: "",
  slug: "",
  universe: "luxbal",
  category_id: "",
  category_ids: [],
  collection_ids: [],
  gender: "unisexe",
  condition: "used",
  grade: "",
  brand: "",
  colors: [],
  sizes: "",
  origin: "",
  composition: "",
  defects: "",
  sale_unit: "piece",
  channels: ["retail"],
  price_mode: "public",
  price: "",
  promo_price: "",
  wholesale_price: "",
  wholesale_moq: "1",
  export_price: "",
  quantity: "1",
  moq: "1",
  qty_step: "1",
  low_stock: "3",
  unique_piece: true,
  weight_kg: "0.5",
  lot_kind: "category",
  lot_pieces: "",
  lot_composition: {},
  variants: [],
  status: "available",
  featured: false,
  images: [],
  videos: "",
  i18n: {},
  seo: {},
  tajer_id: "",
};

let nextKey = 1;

function fromProduct(p: Product): FormState {
  const s = (n: number | null | undefined) => (n == null ? "" : String(n));
  return {
    sku: p.sku,
    slug: p.slug,
    universe: p.universe,
    category_id: s(p.category_id),
    category_ids: p.category_ids ?? [],
    collection_ids: p.collection_ids ?? [],
    gender: p.gender,
    condition: p.condition,
    grade: p.grade ?? "",
    brand: p.brand,
    colors: p.colors ?? [],
    sizes: (p.sizes ?? []).join(", "),
    origin: p.origin,
    composition: p.composition,
    defects: p.defects,
    sale_unit: p.sale_unit,
    channels: p.channels,
    price_mode: p.price_mode,
    price: p.price_mode === "quote" && !p.price ? "" : s(p.price),
    promo_price: s(p.promo_price),
    wholesale_price: s(p.wholesale_price),
    wholesale_moq: s(p.wholesale_moq),
    export_price: s(p.export_price),
    quantity: s(p.quantity),
    moq: s(p.moq),
    qty_step: s(p.qty_step),
    low_stock: s(p.low_stock),
    unique_piece: p.unique_piece,
    weight_kg: s(p.weight_kg),
    lot_kind: p.lot_kind ?? "category",
    lot_pieces: s(p.lot_pieces),
    lot_composition: p.lot_composition ?? {},
    variants: (p.variants ?? []).map((v) => ({ key: nextKey++, id: v.id, size: v.size, color: v.color, model: v.model, sku: v.sku, quantity: String(v.quantity) })),
    status: p.status,
    featured: p.featured,
    images: p.images ?? [],
    videos: (p.videos ?? []).join("\n"),
    i18n: p.i18n ?? {},
    seo: p.seo ?? {},
    tajer_id: p.tajer_id ?? "",
  };
}

const toNum = (s: string) => {
  const n = Number(s.replace(",", ".").replace(/\s/g, ""));
  return Number.isFinite(n) ? n : NaN;
};
const uniq = <T,>(list: T[]) => [...new Set(list)];

function validate(f: FormState): { payload?: ProductInput; errors: string[] } {
  const errors: string[] = [];
  const kg = f.sale_unit === "kg";
  const lot = f.sale_unit === "lot";
  /** Nombre ≥ min ; entier obligatoire sauf au kilo. */
  const read = (s: string, label: string, o: { min?: number; whole?: boolean; empty?: number } = {}) => {
    if (!s.trim() && o.empty !== undefined) return o.empty;
    const n = toNum(s);
    if (!s.trim() || Number.isNaN(n) || n < (o.min ?? 0)) errors.push(`${label} : nombre invalide.`);
    else if (o.whole && !Number.isInteger(n)) errors.push(`${label} : nombre entier attendu.`);
    return n;
  };
  const opt = (s: string, label: string, whole = false) => (s.trim() ? read(s, label, { whole }) : null);

  if (f.sku.trim().length < 2) errors.push("La référence (SKU) est obligatoire, 2 caractères minimum.");
  if (!(f.i18n.fr?.name ?? "").trim()) errors.push("Le nom en français est obligatoire.");
  if (!f.channels.length) errors.push("Choisissez au moins un public : boutique, professionnels ou export.");

  const quote = f.price_mode === "quote";
  const price = quote ? read(f.price, "Prix de référence", { empty: 0 }) : read(f.price, "Prix");
  if (!quote && price === 0) errors.push("Indiquez un prix, ou choisissez « Sur devis ».");
  const promo = f.price_mode === "public" ? opt(f.promo_price, "Prix promo") : null;
  if (promo != null && promo >= price) errors.push("Le prix promo doit être inférieur au prix.");
  const wholesale = opt(f.wholesale_price, "Prix professionnel");
  const exportPrice = opt(f.export_price, "Prix export");
  const whole = !kg;
  const quantity = f.variants.length ? 0 : read(f.quantity, "Stock", { whole });
  const moq = read(f.moq, "Commande minimale", { min: 0.001, whole });
  const step = read(f.qty_step, "Pas de commande", { min: 0.001, whole });
  const wholesaleMoq = read(f.wholesale_moq, "Quantité minimale professionnelle", { min: 0.001, whole, empty: 1 });
  const low = read(f.low_stock, "Alerte de stock", { empty: 0 });
  const weight = kg ? 1 : read(f.weight_kg, "Poids", { empty: 0 });
  const pieces = lot ? opt(f.lot_pieces, "Nombre de pièces du lot", true) : null;
  if (pieces === 0) errors.push("Nombre de pièces du lot : 1 minimum.");

  const variants = f.variants.map((v, i) => ({
    ...(v.id ? { id: v.id } : {}),
    size: v.size.trim(),
    color: v.color.trim(),
    model: v.model.trim(),
    sku: v.sku.trim(),
    quantity: read(v.quantity, `Variante ${i + 1}, stock`, { whole, empty: 0 }),
  }));
  if (variants.some((v) => !v.size && !v.color && !v.model)) errors.push("Chaque variante doit avoir une taille, une couleur ou un modèle.");
  if (new Set(variants.map((v) => `${v.size}|${v.color}|${v.model}`.toLowerCase())).size < variants.length) errors.push("Deux variantes sont identiques.");

  const videos = f.videos.split(/\s+/).filter(Boolean);
  if (videos.some((u) => !u.startsWith("https://"))) errors.push("Vidéos : chaque adresse doit commencer par https://.");
  if (videos.length > 5) errors.push("Vidéos : 5 maximum.");
  for (const l of ["fr", "en", "ar"] as const) {
    if ((f.seo[l]?.title ?? "").length > 70) errors.push(`Titre SEO ${l.toUpperCase()} : 70 caractères maximum.`);
    if ((f.seo[l]?.description ?? "").length > 160) errors.push(`Description SEO ${l.toUpperCase()} : 160 caractères maximum.`);
  }
  if (errors.length) return { errors };

  const unique = f.sale_unit === "piece" && !variants.length && f.unique_piece;
  return {
    errors,
    payload: {
      sku: f.sku.trim(),
      ...(f.slug.trim() ? { slug: f.slug.trim() } : {}),
      universe: f.universe,
      category_id: f.category_id ? Number(f.category_id) : null,
      category_ids: f.category_ids.filter((id) => String(id) !== f.category_id),
      collection_ids: f.collection_ids,
      gender: f.gender,
      condition: f.condition,
      grade: f.condition === "used" && f.grade ? f.grade : null,
      brand: f.brand.trim(),
      colors: variants.length ? uniq([...f.colors, ...variants.map((v) => v.color).filter(Boolean)]) : f.colors,
      sizes: variants.length ? uniq(variants.map((v) => v.size).filter(Boolean)) : f.sizes.split(",").map((x) => x.trim()).filter(Boolean),
      origin: f.origin,
      composition: f.composition,
      defects: f.defects,
      sale_unit: f.sale_unit,
      channels: f.channels,
      price_mode: f.price_mode,
      price,
      promo_price: promo,
      wholesale_price: wholesale,
      wholesale_moq: wholesaleMoq,
      export_price: exportPrice,
      quantity: variants.length ? variants.reduce((n, v) => n + v.quantity, 0) : unique ? Math.min(quantity, 1) : quantity,
      moq: unique ? 1 : moq,
      qty_step: unique ? 1 : step,
      low_stock: low,
      unique_piece: unique,
      weight_kg: weight,
      lot_kind: lot ? f.lot_kind : null,
      lot_pieces: pieces,
      lot_composition: lot ? cleanL3(f.lot_composition) : {},
      variants,
      status: f.status,
      featured: f.featured,
      images: f.images,
      videos,
      i18n: cleanI18n(f.i18n),
      seo: cleanI18n(f.seo),
      tajer_id: f.tajer_id.trim() || null,
    },
  };
}

/** Pastilles de couleurs, avec les valeurs déjà connues en suggestion. */
function ColorsInput({ value, onChange, known }: { value: string[]; onChange: (v: string[]) => void; known: Attribute[] }) {
  const id = useId();
  const [text, setText] = useState("");
  const add = () => {
    const v = text.trim();
    if (v) onChange(uniq([...value, known.find((k) => k.value.toLowerCase() === v.toLowerCase())?.value ?? v]));
    setText("");
  };
  return (
    <Field label="Couleurs" htmlFor={id} hint="Entrée pour ajouter. Une nouvelle couleur rejoint la liste « Marques & couleurs ».">
      {value.length > 0 && (
        <span className="flex flex-wrap gap-1.5">
          {value.map((c) => (
            <button key={c} type="button" onClick={() => onChange(value.filter((x) => x !== c))} aria-label={`Retirer ${c}`}>
              <Badge tone="gold">{c} ✕</Badge>
            </button>
          ))}
        </span>
      )}
      <input
        id={id}
        list={`${id}-l`}
        value={text}
        maxLength={40}
        onChange={(e) => setText(e.target.value)}
        onBlur={add}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          add();
        }}
        className="w-full rounded-md border border-navy/20 bg-white px-3 py-2 text-sm focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/30"
      />
      <datalist id={`${id}-l`}>
        {known.map((k) => (
          <option key={k.id} value={k.value} />
        ))}
      </datalist>
    </Field>
  );
}

export default function ProductForm({ product, onSaved }: { product?: Product; onSaved?: (p: Product) => void }) {
  const api = useApi();
  const toast = useToast();
  const confirm = useConfirm();
  const router = useRouter();
  const [f, setF] = useState<FormState>(() => (product ? fromProduct(product) : EMPTY));
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const cats = useCategories();
  const cols = useCollections();
  const attrs = useResource<Attribute[]>("/api/admin/attributes");
  const brands = (attrs.data ?? []).filter((a) => a.type === "brand");
  const colors = (attrs.data ?? []).filter((a) => a.type === "color");

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((s) => ({ ...s, [k]: v }));
  const setVariant = (key: number, p: Partial<VariantRow>) => setF((s) => ({ ...s, variants: s.variants.map((v) => (v.key === key ? { ...v, ...p } : v)) }));
  const toggle = <T,>(list: T[], v: T, on: boolean) => (on ? uniq([...list, v]) : list.filter((x) => x !== v));

  // Un nouveau produit se range souvent d'après l'univers de sa catégorie
  useEffect(() => {
    if (product || !f.category_id) return;
    const c = cats.data?.find((x) => String(x.id) === f.category_id);
    if (c) setF((s) => (s.universe === c.universe ? s : { ...s, universe: c.universe }));
  }, [product, f.category_id, cats.data]);

  const unit = unitName(f.sale_unit);
  const kg = f.sale_unit === "kg";
  const lot = f.sale_unit === "lot";
  const pro = f.channels.includes("wholesale") || f.channels.includes("export");
  const hasVariants = f.variants.length > 0;
  const unique = f.sale_unit === "piece" && !hasVariants && f.unique_piece;
  const total = f.variants.reduce((n, v) => n + (toNum(v.quantity || "0") || 0), 0);

  const changeUnit = (u: SaleUnit) =>
    setF((s) => ({
      ...s,
      sale_unit: u,
      // Au kilo et par lot, l'offre s'adresse d'abord aux professionnels ; la case « Boutique » reste libre
      channels: u === "piece" || product ? s.channels : uniq([...s.channels.filter((c) => c !== "retail"), "wholesale" as Channel]),
      unique_piece: u === "piece" && s.unique_piece,
    }));

  const fail = (list: string[]) => {
    setErrors(list);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { payload, errors: errs } = validate(f);
    if (!payload) return fail(errs);
    setErrors([]);
    setSaving(true);
    try {
      if (product) {
        // ne pas régénérer l'adresse si elle n'a pas changé
        const body: Partial<ProductInput> = { ...payload };
        if (body.slug === product.slug) delete body.slug;
        const saved = await api.patch<Product>(`/api/admin/products/${product.id}`, body);
        setF(fromProduct(saved));
        toast.success("Produit enregistré.");
        onSaved?.(saved);
      } else {
        const saved = await api.post<Product>("/api/admin/products", payload);
        toast.success(saved.status === "draft" ? "Brouillon enregistré." : "Produit publié.");
        router.push(`/admin/produits/${saved.id}`);
      }
    } catch (err) {
      fail([errorMessage(err)]);
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const archive = async () => {
    if (!product) return;
    const ok = await confirm({
      title: "Désactiver le produit",
      message: (
        <>
          Le produit <strong>{product.name}</strong> sera retiré du site. L&apos;historique des commandes est conservé, et vous pourrez le remettre en vente en
          changeant son statut.
        </>
      ),
      confirmLabel: "Désactiver",
    });
    if (!ok) return;
    setArchiving(true);
    try {
      await api.del(`/api/admin/products/${product.id}`);
      toast.success("Produit désactivé.");
      setF((s) => ({ ...s, status: "archived" }));
      onSaved?.({ ...product, status: "archived" });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setArchiving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-6">
      {errors.length > 0 && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900" role="alert">
          <p className="font-semibold">Merci de corriger :</p>
          <ul className="mt-1 list-disc pl-5">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-6">
          <Card title="Textes (FR / EN / AR)">
            <I18nEditor
              value={f.i18n}
              onChange={(v) => set("i18n", v)}
              fields={[
                { key: "name", label: "Nom", max: 160 },
                { key: "description", label: "Description", multiline: true, rows: 6, max: 5000 },
              ]}
            />
          </Card>

          <Card title="Photos et vidéos">
            <ImagesEditor value={f.images} onChange={(v) => set("images", v)} />
            <TextArea
              className="mt-4"
              label="Vidéos (facultatif)"
              value={f.videos}
              onChange={(v) => set("videos", v)}
              rows={2}
              placeholder="https://…"
              hint="Une adresse par ligne : lien YouTube, ou fichier .mp4 en ligne. 5 maximum."
            />
          </Card>

          <Card title="Vente, prix et stock">
            <div className="space-y-5">
              <FormGrid>
                <Select label="Unité de vente" value={f.sale_unit} onChange={(v) => changeUnit(v as SaleUnit)} options={entries(SALE_UNIT).map(([value, label]) => ({ value, label }))} />
                <Select label="Affichage du prix" value={f.price_mode} onChange={(v) => set("price_mode", v as PriceMode)} options={entries(PRICE_MODE).map(([value, label]) => ({ value, label }))} />
              </FormGrid>
              <fieldset>
                <legend className="mb-1 text-xs font-medium text-navy/75">Proposé à</legend>
                <div className="flex flex-wrap gap-x-5 gap-y-2">
                  {entries(CHANNEL).map(([c, label]) => (
                    <Checkbox key={c} label={label} checked={f.channels.includes(c)} onChange={(on) => set("channels", toggle(f.channels, c, on))} />
                  ))}
                </div>
              </fieldset>

              {f.price_mode !== "public" && (
                <Notice>
                  {f.price_mode === "pro"
                    ? "Les visiteurs voient « Prix réservé aux professionnels ». Seuls les comptes professionnels validés voient leur tarif."
                    : "Personne ne voit de prix : le client ajoute le produit à sa demande de devis."}
                </Notice>
              )}

              <FormGrid cols={3}>
                <NumberInput
                  label={`${f.price_mode === "quote" ? "Prix de référence interne" : "Prix"} / ${unit} (MAD)${f.price_mode === "quote" ? "" : " *"}`}
                  value={f.price}
                  onChange={(v) => set("price", v)}
                  min={0}
                  hint={f.price_mode === "quote" ? "Facultatif, jamais affiché." : undefined}
                />
                {f.price_mode === "public" && (
                  <NumberInput
                    label={`Prix promo / ${unit} (MAD)`}
                    value={f.promo_price}
                    onChange={(v) => set("promo_price", v)}
                    min={0}
                    hint={f.promo_price && toNum(f.promo_price) < toNum(f.price) ? `Remise affichée : −${Math.round((1 - toNum(f.promo_price) / toNum(f.price)) * 100)} %` : "Vide = pas de promotion."}
                  />
                )}
                <NumberInput label={`Prix professionnel / ${unit} (MAD)`} value={f.wholesale_price} onChange={(v) => set("wholesale_price", v)} min={0} hint="Visible des comptes validés uniquement." />
                <NumberInput label="Prix professionnel à partir de" value={f.wholesale_moq} onChange={(v) => set("wholesale_moq", v)} min={0} disabled={!f.wholesale_price} hint={`Quantité, en ${unit}`} />
                <NumberInput label={`Prix export / ${unit} (MAD)`} value={f.export_price} onChange={(v) => set("export_price", v)} min={0} hint="Pour les clients d'un groupe « Export »." />
              </FormGrid>

              <div className="border-t border-navy/10 pt-4">
                {f.sale_unit === "piece" && !hasVariants && (
                  <div className="mb-4">
                    <Checkbox
                      label="Pièce unique"
                      hint="Réservée dès la commande, épuisée au paiement."
                      checked={f.unique_piece}
                      onChange={(v) => setF((s) => ({ ...s, unique_piece: v, quantity: v ? "1" : s.quantity }))}
                    />
                  </div>
                )}
                <FormGrid cols={3}>
                  {hasVariants ? (
                    <Field label="Stock">
                      <p className="py-2 text-sm">
                        <strong>{qtyUnit(total, f.sale_unit)}</strong> <span className="text-navy/55">(somme des variantes)</span>
                      </p>
                    </Field>
                  ) : (
                    <NumberInput label={kg ? "Stock (kg)" : lot ? "Stock (nombre de lots)" : "Stock (pièces)"} value={f.quantity} onChange={(v) => set("quantity", v)} min={0} disabled={unique} />
                  )}
                  {!unique && (
                    <>
                      <NumberInput label={`Commande minimale (${unit})`} value={f.moq} onChange={(v) => set("moq", v)} min={0} />
                      <NumberInput label={`Puis par multiples de (${unit})`} value={f.qty_step} onChange={(v) => set("qty_step", v)} min={0} hint={kg ? "Ex. : 5 → 20 kg, 25 kg, 30 kg…" : undefined} />
                      <NumberInput label="Alerte « stock limité » à partir de" value={f.low_stock} onChange={(v) => set("low_stock", v)} min={0} />
                    </>
                  )}
                  {!kg && <NumberInput label={lot ? "Poids d'un lot (kg)" : "Poids d'une pièce (kg)"} value={f.weight_kg} onChange={(v) => set("weight_kg", v)} min={0} hint="Pour les frais de livraison." />}
                </FormGrid>
              </div>

              {lot && (
                <div className="space-y-4 rounded-md border border-gold/40 bg-ivory p-4">
                  <FormGrid>
                    <Select
                      label="Contenu du lot"
                      value={f.lot_kind}
                      onChange={(v) => set("lot_kind", v as LotKind)}
                      options={[
                        { value: "category", label: "Une seule catégorie" },
                        { value: "mixed", label: "Mixte" },
                      ]}
                    />
                    <NumberInput label="Nombre de pièces dans un lot" value={f.lot_pieces} onChange={(v) => set("lot_pieces", v)} min={1} step={1} />
                  </FormGrid>
                  <LangTabs filled={(l) => !!f.lot_composition[l]?.trim()}>
                    {(l) => (
                      <TextArea
                        label={`Composition du lot (${l.toUpperCase()})`}
                        value={f.lot_composition[l] ?? ""}
                        onChange={(v) => set("lot_composition", { ...f.lot_composition, [l]: v })}
                        rows={3}
                        counter={1000}
                        placeholder={l === "fr" ? "Ex. : 60 % chemises, 40 % polos, tailles M à XL" : undefined}
                      />
                    )}
                  </LangTabs>
                </div>
              )}
            </div>
          </Card>

          <Card
            title="Tailles, couleurs et variantes"
            actions={
              <Button size="sm" variant="secondary" onClick={() => setF((s) => ({ ...s, unique_piece: false, variants: [...s.variants, { key: nextKey++, size: "", color: s.colors[0] ?? "", model: "", sku: "", quantity: "1" }] }))}>
                + Variante
              </Button>
            }
          >
            <div className="space-y-4">
              <FormGrid>
                {hasVariants ? (
                  <Field label="Tailles">
                    <p className="py-2 text-sm text-navy/60">Reprises des variantes ci-dessous.</p>
                  </Field>
                ) : (
                  <TextInput label="Tailles" hint="Séparées par des virgules : S, M, L — ou 38, 40, 42" value={f.sizes} onChange={(v) => set("sizes", v)} />
                )}
                <ColorsInput value={f.colors} onChange={(v) => set("colors", v)} known={colors} />
              </FormGrid>
              {hasVariants ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-sm">
                    <thead>
                      <tr className="text-left text-[11px] uppercase tracking-wider text-navy/60">
                        {["Taille", "Couleur", "Modèle", "Référence", kg ? "Stock (kg)" : "Stock", ""].map((h, i) => (
                          <th key={i} className="px-1 pb-1 font-semibold">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {f.variants.map((v, i) => (
                        <tr key={v.key}>
                          <td className="p-1">
                            <TextInput value={v.size} onChange={(x) => setVariant(v.key, { size: x })} maxLength={20} aria-label={`Variante ${i + 1} : taille`} />
                          </td>
                          <td className="p-1">
                            <TextInput value={v.color} onChange={(x) => setVariant(v.key, { color: x })} maxLength={40} list="variant-colors" aria-label={`Variante ${i + 1} : couleur`} />
                          </td>
                          <td className="p-1">
                            <TextInput value={v.model} onChange={(x) => setVariant(v.key, { model: x })} maxLength={60} aria-label={`Variante ${i + 1} : modèle`} />
                          </td>
                          <td className="p-1">
                            <TextInput value={v.sku} onChange={(x) => setVariant(v.key, { sku: x })} maxLength={40} aria-label={`Variante ${i + 1} : référence`} />
                          </td>
                          <td className="w-28 p-1">
                            <NumberInput value={v.quantity} onChange={(x) => setVariant(v.key, { quantity: x })} min={0} aria-label={`Variante ${i + 1} : stock`} />
                          </td>
                          <td className="p-1 text-right">
                            <Button size="sm" variant="ghost" className="text-red-700" onClick={() => set("variants", f.variants.filter((x) => x.key !== v.key))} aria-label={`Retirer la variante ${i + 1}`}>
                              ✕
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <datalist id="variant-colors">
                    {colors.map((c) => (
                      <option key={c.id} value={c.value} />
                    ))}
                  </datalist>
                </div>
              ) : (
                <p className="text-xs text-navy/55">Ajoutez des variantes pour suivre un stock séparé par taille, couleur ou modèle : une seule fiche suffit.</p>
              )}
            </div>
          </Card>

          <Card title="Caractéristiques">
            <FormGrid cols={3}>
              <div>
                <TextInput label="Marque" value={f.brand} onChange={(v) => set("brand", v)} maxLength={80} list="brands" />
                <datalist id="brands">
                  {brands.map((b) => (
                    <option key={b.id} value={b.value} />
                  ))}
                </datalist>
              </div>
              <Select label="Genre" value={f.gender} onChange={(v) => set("gender", v as Gender)} options={entries(GENDER).map(([value, label]) => ({ value, label }))} />
              <Select
                label="Origine"
                value={f.origin}
                onChange={(v) => set("origin", v)}
                placeholder="Non précisée"
                options={uniq([...COUNTRIES, "TR", "CN", "PL", "IE", ...(f.origin ? [f.origin] : [])])
                  .map((c) => ({ value: c, label: countryName(c, "fr") }))
                  .sort((a, b) => a.label.localeCompare(b.label, "fr"))}
              />
              <Select label="État" value={f.condition} onChange={(v) => set("condition", v as Condition)} options={entries(CONDITION).map(([value, label]) => ({ value, label }))} />
              <Select
                label="Grade"
                value={f.condition === "used" ? f.grade : ""}
                disabled={f.condition !== "used"}
                hint={f.condition !== "used" ? "Uniquement pour la seconde main" : undefined}
                onChange={(v) => set("grade", v as Grade | "")}
                placeholder="—"
                options={entries(GRADE).map(([value, label]) => ({ value, label }))}
              />
            </FormGrid>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <TextArea label="Matières" value={f.composition} onChange={(v) => set("composition", v)} rows={3} counter={300} />
              <TextArea label="Défauts éventuels" value={f.defects} onChange={(v) => set("defects", v)} rows={3} counter={1000} hint="Visible par le client : soyez transparent." />
            </div>
          </Card>

          <Card title="Référencement (SEO)">
            <I18nEditor
              value={f.seo}
              onChange={(v) => set("seo", v)}
              fields={[
                { key: "title", label: "Titre SEO", max: 70, hint: "Laisser vide pour utiliser le nom du produit." },
                { key: "description", label: "Méta-description", multiline: true, rows: 3, max: 160, hint: "Idéalement 120 à 160 caractères." },
              ]}
            />
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Publication">
            <div className="space-y-4">
              <Select label="Statut" value={f.status} onChange={(v) => set("status", v as ProductStatus)} options={entries(PRODUCT_STATUS).map(([value, l]) => ({ value, label: l.label }))} hint={f.status === "draft" ? "Un brouillon n'est pas visible sur le site." : undefined} />
              <Checkbox label="Mettre en avant (vedette)" checked={f.featured} onChange={(v) => set("featured", v)} />
              {product && (
                <div className="space-y-1 text-xs text-navy/55">
                  <p>Créé le {dateTime(product.created_at)}</p>
                  <p>Modifié le {dateTime(product.updated_at)}</p>
                  {product.reserved_until && <p className="text-amber-700">Réservé jusqu&apos;au {dateTime(product.reserved_until)}</p>}
                </div>
              )}
              <div className="flex flex-wrap gap-2 pt-2">
                <Button type="submit" variant="primary" loading={saving} className="flex-1">
                  {product ? "Enregistrer" : f.status === "draft" ? "Enregistrer le brouillon" : "Publier le produit"}
                </Button>
                {product && f.status !== "archived" && (
                  <Button variant="secondary" onClick={archive} loading={archiving}>
                    Désactiver
                  </Button>
                )}
              </div>
            </div>
          </Card>

          <Card title="Rangement">
            <div className="space-y-4">
              <Select label="Catégorie principale" value={f.category_id} onChange={(v) => set("category_id", v)} placeholder={cats.loading ? "Chargement…" : "— Aucune —"} options={categoryOptions(cats.data, (c) => !c.link)} />
              <Field label="Aussi visible dans" hint="La même fiche et le même stock apparaissent dans tous ces rayons.">
                {cats.loading && !cats.data ? <Loading /> : <CategoryPicker cats={cats.data} value={f.category_ids} onChange={(v) => set("category_ids", v)} exclude={f.category_id ? Number(f.category_id) : undefined} />}
              </Field>
              <Field label="Saisons et collections">
                <div className="space-y-1.5">
                  {(cols.data ?? []).map((c) => (
                    <Checkbox
                      key={c.id}
                      label={
                        <>
                          {nameOf(c)} {!c.active && <span className="text-navy/50">(désactivée)</span>}
                        </>
                      }
                      checked={f.collection_ids.includes(c.id)}
                      onChange={(on) => set("collection_ids", toggle(f.collection_ids, c.id, on))}
                    />
                  ))}
                </div>
              </Field>
            </div>
          </Card>

          <Card title="Identification">
            <div className="space-y-4">
              <TextInput label="Référence (SKU) *" value={f.sku} onChange={(v) => set("sku", v.toUpperCase())} maxLength={40} required className="font-mono" />
              <TextInput label="Adresse de la page" value={f.slug} onChange={(v) => set("slug", v)} hint="Créée automatiquement à partir du nom si vide." maxLength={120} />
              <Select label="Univers" value={f.universe} onChange={(v) => set("universe", v as Universe)} options={entries(UNIVERSE).map(([value, label]) => ({ value, label }))} />
              <TextInput label="Identifiant TAJER" value={f.tajer_id} onChange={(v) => set("tajer_id", v)} maxLength={80} hint="Facultatif : sinon la synchronisation utilise la référence." />
            </div>
          </Card>

          {pro && (
            <Notice>
              Besoin d&apos;un tarif particulier pour un client, un groupe ou une quantité ? Réglez-le dans <strong>Clients pro &amp; tarifs</strong> (rôle « commandes » ou administrateur).
            </Notice>
          )}
        </div>
      </div>
    </form>
  );
}
