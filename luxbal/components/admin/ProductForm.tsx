"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { errorMessage } from "@/lib/admin/api";
import { CONDITION, entries, GENDER, GRADE, PRODUCT_STATUS, UNIVERSE, dateTime } from "@/lib/admin/format";
import type { Category, Condition, Gender, Grade, I18n, Product, ProductInput, ProductStatus, Universe } from "@/lib/admin/types";
import { useApi } from "./AuthProvider";
import { useConfirm } from "./Confirm";
import { useResource } from "./hooks";
import { cleanI18n, I18nEditor } from "./i18n";
import { ImagesEditor } from "./media";
import { useToast } from "./Toast";
import { Badge, Button, Card, Checkbox, FormGrid, NumberInput, Select, TextArea, TextInput } from "./ui";

interface FormState {
  sku: string;
  slug: string;
  universe: Universe;
  category_id: string;
  gender: Gender;
  condition: Condition;
  grade: Grade | "";
  brand: string;
  color: string;
  sizes: string;
  composition: string;
  defects: string;
  price: string;
  promo_price: string;
  wholesale_price: string;
  quantity: string;
  unique_piece: boolean;
  weight_kg: string;
  status: ProductStatus;
  featured: boolean;
  images: string[];
  i18n: I18n<"name" | "description">;
  seo: I18n<"title" | "description">;
  tajer_id: string;
}

const EMPTY: FormState = {
  sku: "",
  slug: "",
  universe: "luxbal",
  category_id: "",
  gender: "unisexe",
  condition: "used",
  grade: "",
  brand: "",
  color: "",
  sizes: "",
  composition: "",
  defects: "",
  price: "",
  promo_price: "",
  wholesale_price: "",
  quantity: "1",
  unique_piece: true,
  weight_kg: "0.5",
  status: "available",
  featured: false,
  images: [],
  i18n: {},
  seo: {},
  tajer_id: "",
};

function fromProduct(p: Product): FormState {
  const s = (n: number | null | undefined) => (n == null ? "" : String(n));
  return {
    sku: p.sku,
    slug: p.slug,
    universe: p.universe,
    category_id: p.category_id == null ? "" : String(p.category_id),
    gender: p.gender,
    condition: p.condition,
    grade: p.grade ?? "",
    brand: p.brand,
    color: p.color,
    sizes: (p.sizes ?? []).join(", "),
    composition: p.composition,
    defects: p.defects,
    price: s(p.price),
    promo_price: s(p.promo_price),
    wholesale_price: s(p.wholesale_price),
    quantity: s(p.quantity),
    unique_piece: p.unique_piece,
    weight_kg: s(p.weight_kg),
    status: p.status,
    featured: p.featured,
    images: p.images ?? [],
    i18n: p.i18n ?? {},
    seo: p.seo ?? {},
    tajer_id: p.tajer_id ?? "",
  };
}

const toNum = (s: string) => {
  const n = Number(s.replace(",", ".").replace(/\s/g, ""));
  return Number.isFinite(n) ? n : NaN;
};

function validate(f: FormState): { payload?: ProductInput; errors: string[] } {
  const errors: string[] = [];
  if (f.sku.trim().length < 2) errors.push("Le SKU est obligatoire (2 caractères minimum).");
  if (!(f.i18n.fr?.name ?? "").trim()) errors.push("Le nom en français est obligatoire.");
  const price = toNum(f.price);
  if (!f.price.trim() || Number.isNaN(price) || price < 0) errors.push("Prix invalide.");
  const opt = (s: string, label: string) => {
    if (!s.trim()) return null;
    const n = toNum(s);
    if (Number.isNaN(n) || n < 0) errors.push(`${label} invalide.`);
    return n;
  };
  const promo = opt(f.promo_price, "Prix promo");
  const wholesale = opt(f.wholesale_price, "Prix de gros");
  if (promo != null && !Number.isNaN(price) && promo >= price) errors.push("Le prix promo doit être inférieur au prix.");
  const quantity = Number.parseInt(f.quantity || "0", 10);
  if (Number.isNaN(quantity) || quantity < 0) errors.push("Quantité invalide.");
  const weight = toNum(f.weight_kg || "0");
  if (Number.isNaN(weight) || weight < 0) errors.push("Poids invalide.");
  const sizes = f.sizes
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  for (const l of ["fr", "en", "ar"] as const) {
    if ((f.seo[l]?.title ?? "").length > 70) errors.push(`Titre SEO ${l.toUpperCase()} : 70 caractères maximum.`);
    if ((f.seo[l]?.description ?? "").length > 170) errors.push(`Description SEO ${l.toUpperCase()} : 170 caractères maximum.`);
  }
  if (errors.length) return { errors };
  return {
    errors,
    payload: {
      sku: f.sku.trim(),
      ...(f.slug.trim() ? { slug: f.slug.trim() } : {}),
      universe: f.universe,
      category_id: f.category_id ? Number(f.category_id) : null,
      gender: f.gender,
      condition: f.condition,
      grade: f.condition === "used" && f.grade ? f.grade : null,
      brand: f.brand.trim(),
      color: f.color.trim(),
      sizes,
      composition: f.composition,
      defects: f.defects,
      price,
      promo_price: promo,
      wholesale_price: wholesale,
      quantity: f.unique_piece ? Math.min(quantity, 1) : quantity,
      unique_piece: f.unique_piece,
      weight_kg: weight,
      status: f.status,
      featured: f.featured,
      images: f.images,
      i18n: cleanI18n(f.i18n),
      seo: cleanI18n(f.seo),
      tajer_id: f.tajer_id.trim() || null,
    },
  };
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
  const cats = useResource<Category[]>("/api/admin/categories");

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((s) => ({ ...s, [k]: v }));

  const catOptions = useMemo(() => {
    const list = (cats.data ?? []).filter((c) => c.universe === f.universe || String(c.id) === f.category_id);
    const byId = new Map((cats.data ?? []).map((c) => [c.id, c]));
    return list.map((c) => {
      const parent = c.parent_id ? byId.get(c.parent_id) : undefined;
      const name = c.name.fr || c.slug;
      return { value: String(c.id), label: parent ? `${parent.name.fr || parent.slug} › ${name}` : name };
    });
  }, [cats.data, f.universe, f.category_id]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { payload, errors: errs } = validate(f);
    setErrors(errs);
    if (!payload) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setSaving(true);
    try {
      if (product) {
        // ne pas régénérer le slug s'il n'a pas changé
        const body: Partial<ProductInput> = { ...payload };
        if (body.slug === product.slug) delete body.slug;
        const saved = await api.patch<Product>(`/api/admin/products/${product.id}`, body);
        setF(fromProduct(saved));
        toast.success("Produit enregistré.");
        onSaved?.(saved);
      } else {
        const saved = await api.post<Product>("/api/admin/products", payload);
        toast.success("Produit créé.");
        router.push(`/admin/produits/${saved.id}`);
      }
    } catch (err) {
      setErrors([errorMessage(err)]);
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const archive = async () => {
    if (!product) return;
    const ok = await confirm({
      title: "Archiver le produit",
      message: (
        <>
          Le produit <strong>{product.name}</strong> sera retiré du site (statut « archivé »). L&apos;historique des commandes est conservé. Vous pourrez le
          remettre en vente en changeant son statut.
        </>
      ),
      confirmLabel: "Archiver",
    });
    if (!ok) return;
    setArchiving(true);
    try {
      await api.del(`/api/admin/products/${product.id}`);
      toast.success("Produit archivé.");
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
        <div className="space-y-6">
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

          <Card title="Photos">
            <ImagesEditor value={f.images} onChange={(v) => set("images", v)} />
          </Card>

          <Card title="Caractéristiques">
            <FormGrid cols={3}>
              <TextInput label="Marque" value={f.brand} onChange={(v) => set("brand", v)} maxLength={80} />
              <TextInput label="Couleur" value={f.color} onChange={(v) => set("color", v)} maxLength={40} />
              <TextInput label="Tailles" hint="Séparées par des virgules : S, M, L" value={f.sizes} onChange={(v) => set("sizes", v)} />
              <Select label="Genre" value={f.gender} onChange={(v) => set("gender", v as Gender)} options={entries(GENDER).map(([value, label]) => ({ value, label }))} />
              <Select
                label="État"
                value={f.condition}
                onChange={(v) => set("condition", v as Condition)}
                options={entries(CONDITION).map(([value, label]) => ({ value, label }))}
              />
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
              <TextArea label="Composition" value={f.composition} onChange={(v) => set("composition", v)} rows={3} counter={300} />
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
              <Select label="Statut" value={f.status} onChange={(v) => set("status", v as ProductStatus)} options={entries(PRODUCT_STATUS).map(([value, l]) => ({ value, label: l.label }))} />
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
                  {product ? "Enregistrer" : "Créer le produit"}
                </Button>
                {product && f.status !== "archived" && (
                  <Button variant="secondary" onClick={archive} loading={archiving}>
                    Archiver
                  </Button>
                )}
              </div>
            </div>
          </Card>

          <Card title="Identification">
            <div className="space-y-4">
              <TextInput label="SKU *" value={f.sku} onChange={(v) => set("sku", v.toUpperCase())} maxLength={40} required className="font-mono" />
              <TextInput label="Slug (URL)" value={f.slug} onChange={(v) => set("slug", v)} hint="Généré automatiquement à partir du nom si vide." maxLength={120} />
              <Select label="Univers" value={f.universe} onChange={(v) => set("universe", v as Universe)} options={entries(UNIVERSE).map(([value, label]) => ({ value, label }))} />
              <Select label="Catégorie" value={f.category_id} onChange={(v) => set("category_id", v)} placeholder={cats.loading ? "Chargement…" : "— Aucune —"} options={catOptions} />
              <TextInput label="Identifiant TAJER" value={f.tajer_id} onChange={(v) => set("tajer_id", v)} maxLength={80} hint="Optionnel : sinon la synchronisation utilise le SKU." />
            </div>
          </Card>

          <Card title="Prix & stock">
            <div className="space-y-4">
              <NumberInput label="Prix (MAD) *" value={f.price} onChange={(v) => set("price", v)} min={0} required />
              <NumberInput label="Prix promo (MAD)" value={f.promo_price} onChange={(v) => set("promo_price", v)} min={0} hint="Vide = pas de promotion." />
              <NumberInput label="Prix de gros (MAD)" value={f.wholesale_price} onChange={(v) => set("wholesale_price", v)} min={0} />
              <Checkbox
                label="Pièce unique"
                hint="Réservée dès la commande, vendue au paiement."
                checked={f.unique_piece}
                onChange={(v) => setF((s) => ({ ...s, unique_piece: v, quantity: v ? "1" : s.quantity }))}
              />
              <NumberInput label="Quantité" value={f.quantity} onChange={(v) => set("quantity", v)} min={0} step={1} disabled={f.unique_piece} />
              <NumberInput label="Poids (kg)" value={f.weight_kg} onChange={(v) => set("weight_kg", v)} min={0} hint="Utilisé pour le calcul des frais de livraison." />
              {f.promo_price && f.price && toNum(f.promo_price) < toNum(f.price) && (
                <Badge tone="red">-{Math.round((1 - toNum(f.promo_price) / toNum(f.price)) * 100)} %</Badge>
              )}
            </div>
          </Card>
        </div>
      </div>
    </form>
  );
}
