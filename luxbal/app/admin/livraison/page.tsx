"use client";

import { RequireArea } from "@/components/admin/AdminShell";
import CrudPanel from "@/components/admin/CrudPanel";
import { Badge, Checkbox, FormGrid, Notice, NumberInput, PageHeader, TextInput } from "@/components/admin/ui";
import { dateTime, money } from "@/lib/admin/format";
import type { Currency, ShippingZone } from "@/lib/admin/types";

export default function ShippingPage() {
  return (
    <RequireArea area="orders">
      <PageHeader title="Livraison & devises" subtitle="Zones et tarifs d'expédition, devises d'affichage" />
      <div className="space-y-10">
        <section>
          <h2 className="mb-3 font-display text-xl text-navy">Zones de livraison</h2>
          <ZonesPanel />
        </section>
        <section>
          <h2 className="mb-3 font-display text-xl text-navy">Devises</h2>
          <CurrenciesPanel />
        </section>
      </div>
    </RequireArea>
  );
}

/* ------------------------------------------------------------------ */

const parseCodes = (s: string) =>
  s
    .split(/[\s,;]+/)
    .map((c) => c.trim().toUpperCase())
    .filter(Boolean);

const parseNum = (s: string) => Number(s.replace(",", ".").replace(/\s/g, ""));

interface ZoneDraft {
  name: string;
  countries: string;
  base_rate: string;
  per_kg: string;
  free_over: string;
  carrier: string;
  delay: string;
  to_confirm: boolean;
  active: boolean;
  position: string;
}

function ZonesPanel() {
  return (
    <CrudPanel<ShippingZone, ZoneDraft>
      path="/api/admin/shipping-zones"
      newLabel="Nouvelle zone"
      wide
      intro={
        <>
          Frais = forfait de base + prix au kg × poids du panier, gratuits au-delà du seuil. Le code pays <span className="font-mono">*</span> désigne le reste du monde.
          Avec « à confirmer », le client voit que les frais lui seront confirmés après commande.
        </>
      }
      keyOf={(z) => z.id}
      describe={(z) => z.name}
      columns={[
        { head: "Zone", cell: (z) => <span className="font-medium">{z.name}</span> },
        {
          head: "Pays",
          cell: (z) => (
            <span className="block max-w-[220px] truncate font-mono text-xs" title={z.countries.join(", ")}>
              {z.countries.includes("*") ? "Reste du monde (*)" : z.countries.join(", ") || "—"}
            </span>
          ),
        },
        { head: "Base", cell: (z) => <span className="whitespace-nowrap tabular-nums">{money(z.base_rate)}</span> },
        { head: "/ kg", cell: (z) => <span className="whitespace-nowrap tabular-nums">{money(z.per_kg)}</span> },
        { head: "Gratuit dès", cell: (z) => <span className="whitespace-nowrap tabular-nums">{z.free_over == null ? "—" : money(z.free_over)}</span> },
        {
          head: "Transport",
          cell: (z) => (
            <span className="text-xs">
              {z.carrier || "—"}
              {z.delay && <span className="block text-navy/50">{z.delay}</span>}
            </span>
          ),
        },
        {
          head: "État",
          cell: (z) => (
            <span className="flex flex-col items-start gap-1">
              {z.active ? <Badge tone="green">Active</Badge> : <Badge>Inactive</Badge>}
              {z.to_confirm && <Badge tone="amber">À confirmer</Badge>}
            </span>
          ),
        },
      ]}
      empty={(rows) => ({
        name: "",
        countries: "",
        base_rate: "0",
        per_kg: "0",
        free_over: "",
        carrier: "",
        delay: "",
        to_confirm: false,
        active: true,
        position: String(rows.length),
      })}
      toDraft={(z) => ({
        name: z.name,
        countries: z.countries.join(", "),
        base_rate: String(z.base_rate),
        per_kg: String(z.per_kg),
        free_over: z.free_over == null ? "" : String(z.free_over),
        carrier: z.carrier,
        delay: z.delay,
        to_confirm: z.to_confirm,
        active: z.active,
        position: String(z.position),
      })}
      toBody={(d) => {
        if (d.name.trim().length < 2) return "Le nom de la zone est obligatoire.";
        const countries = parseCodes(d.countries);
        const bad = countries.filter((c) => c !== "*" && !/^[A-Z]{2}$/.test(c));
        if (bad.length) return `Codes pays invalides (ISO à 2 lettres attendus) : ${bad.join(", ")}`;
        const base = parseNum(d.base_rate || "0");
        const perKg = parseNum(d.per_kg || "0");
        const free = d.free_over.trim() ? parseNum(d.free_over) : null;
        if ([base, perKg, free ?? 0].some((n) => Number.isNaN(n) || n < 0)) return "Montants invalides.";
        return {
          name: d.name.trim(),
          countries,
          base_rate: base,
          per_kg: perKg,
          free_over: free,
          carrier: d.carrier.trim(),
          delay: d.delay.trim(),
          to_confirm: d.to_confirm,
          active: d.active,
          position: Number.parseInt(d.position || "0", 10) || 0,
        };
      }}
      form={(d, set) => (
        <>
          <FormGrid>
            <TextInput label="Nom *" value={d.name} onChange={(v) => set({ ...d, name: v })} maxLength={80} />
            <TextInput
              label="Pays (codes ISO)"
              value={d.countries}
              onChange={(v) => set({ ...d, countries: v })}
              hint="Ex. : FR, BE, ES — « * » pour le reste du monde"
              className="font-mono"
            />
          </FormGrid>
          <FormGrid cols={3}>
            <NumberInput label="Forfait de base (MAD)" value={d.base_rate} onChange={(v) => set({ ...d, base_rate: v })} min={0} />
            <NumberInput label="Prix par kg (MAD)" value={d.per_kg} onChange={(v) => set({ ...d, per_kg: v })} min={0} />
            <NumberInput label="Gratuit à partir de (MAD)" value={d.free_over} onChange={(v) => set({ ...d, free_over: v })} min={0} hint="Vide = jamais gratuit" />
            <TextInput label="Transporteur" value={d.carrier} onChange={(v) => set({ ...d, carrier: v })} maxLength={80} />
            <TextInput label="Délai" value={d.delay} onChange={(v) => set({ ...d, delay: v })} maxLength={80} hint="Ex. : 24 – 72 h" />
            <NumberInput label="Position" value={d.position} onChange={(v) => set({ ...d, position: v })} step={1} />
          </FormGrid>
          <div className="flex flex-wrap gap-6">
            <Checkbox label="Frais à confirmer" hint="Le montant est validé manuellement après commande." checked={d.to_confirm} onChange={(v) => set({ ...d, to_confirm: v })} />
            <Checkbox label="Zone active" checked={d.active} onChange={(v) => set({ ...d, active: v })} />
          </div>
        </>
      )}
    />
  );
}

/* ------------------------------------------------------------------ */

interface CurrencyDraft {
  code: string;
  symbol: string;
  rate: string;
  countries: string;
  active: boolean;
  position: string;
}

function CurrenciesPanel() {
  return (
    <div className="space-y-3">
      <Notice>
        Les taux sont <strong>indicatifs</strong> : ils servent uniquement à afficher une conversion approximative au client. Les commandes et paiements restent
        en <strong>MAD</strong>. Taux = nombre d&apos;unités de la devise pour 1 MAD (ex. EUR ≈ 0,092).
      </Notice>
      <CrudPanel<Currency, CurrencyDraft>
        path="/api/admin/currencies"
        newLabel="Nouvelle devise"
        keyOf={(c) => c.code}
        describe={(c) => c.code}
        columns={[
          { head: "Code", cell: (c) => <span className="font-mono font-semibold">{c.code}</span> },
          { head: "Symbole", cell: (c) => c.symbol },
          { head: "Taux (1 MAD =)", cell: (c) => <span className="tabular-nums">{c.rate}</span> },
          { head: "Exemple", cell: (c) => <span className="whitespace-nowrap text-xs text-navy/60">1 000 MAD ≈ {(1000 * c.rate).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} {c.symbol}</span> },
          { head: "Pays", cell: (c) => <span className="block max-w-[200px] truncate font-mono text-xs">{c.countries.join(", ") || "—"}</span> },
          { head: "État", cell: (c) => (c.active ? <Badge tone="green">Active</Badge> : <Badge>Inactive</Badge>) },
          { head: "Mise à jour", cell: (c) => <span className="text-xs text-navy/50">{dateTime(c.updated_at)}</span> },
        ]}
        empty={(rows) => ({ code: "", symbol: "", rate: "", countries: "", active: true, position: String(rows.length) })}
        toDraft={(c) => ({ code: c.code, symbol: c.symbol, rate: String(c.rate), countries: c.countries.join(", "), active: c.active, position: String(c.position) })}
        toBody={(d) => {
          const code = d.code.trim().toUpperCase();
          if (!/^[A-Z]{3}$/.test(code)) return "Le code devise doit comporter 3 lettres (ISO 4217).";
          if (!d.symbol.trim()) return "Le symbole est obligatoire.";
          const rate = parseNum(d.rate);
          if (!(rate > 0)) return "Le taux doit être un nombre positif.";
          const countries = parseCodes(d.countries);
          const bad = countries.filter((c) => !/^[A-Z]{2}$/.test(c));
          if (bad.length) return `Codes pays invalides : ${bad.join(", ")}`;
          return { code, symbol: d.symbol.trim(), rate, countries, active: d.active, position: Number.parseInt(d.position || "0", 10) || 0 };
        }}
        form={(d, set) => (
          <>
            <FormGrid cols={3}>
              <TextInput label="Code *" value={d.code} onChange={(v) => set({ ...d, code: v.toUpperCase() })} maxLength={3} className="font-mono" />
              <TextInput label="Symbole *" value={d.symbol} onChange={(v) => set({ ...d, symbol: v })} maxLength={6} />
              <NumberInput label="Taux (1 MAD = …)" value={d.rate} onChange={(v) => set({ ...d, rate: v })} min={0} />
            </FormGrid>
            <TextInput
              label="Pays associés (codes ISO)"
              value={d.countries}
              onChange={(v) => set({ ...d, countries: v })}
              hint="Devise proposée automatiquement aux visiteurs de ces pays"
              className="font-mono"
            />
            <FormGrid>
              <NumberInput label="Position" value={d.position} onChange={(v) => set({ ...d, position: v })} step={1} />
              <div className="flex items-end pb-2">
                <Checkbox label="Active" checked={d.active} onChange={(v) => set({ ...d, active: v })} />
              </div>
            </FormGrid>
          </>
        )}
      />
    </div>
  );
}
