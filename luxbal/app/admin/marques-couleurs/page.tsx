"use client";

import { useState } from "react";
import { RequireArea } from "@/components/admin/AdminShell";
import { cleanL3 } from "@/components/admin/catalog";
import CrudPanel from "@/components/admin/CrudPanel";
import { FormGrid, PageHeader, Tabs, TextInput } from "@/components/admin/ui";
import type { Attribute, L3 } from "@/lib/admin/types";

type Kind = Attribute["type"];
interface Draft {
  value: string;
  name: L3;
  hex: string;
}

export default function AttributesPage() {
  const [kind, setKind] = useState<Kind>("brand");
  return (
    <RequireArea area="catalog">
      <PageHeader title="Marques & couleurs" subtitle="Valeurs proposées dans les fiches produits et dans les filtres du site" />
      <Tabs<Kind>
        value={kind}
        onChange={setKind}
        tabs={[
          { value: "brand", label: "Marques" },
          { value: "color", label: "Couleurs" },
        ]}
      />
      <Panel key={kind} kind={kind} />
    </RequireArea>
  );
}

function Panel({ kind }: { kind: Kind }) {
  const color = kind === "color";
  return (
    <CrudPanel<Attribute, Draft>
      path="/api/admin/attributes"
      query={`?type=${kind}`}
      newLabel={color ? "Nouvelle couleur" : "Nouvelle marque"}
      intro={
        color
          ? "Une couleur renommée ici est renommée sur tous les produits. Ajoutez les traductions pour que le filtre soit correct en anglais et en arabe."
          : "Une marque renommée ici est renommée sur tous les produits : pratique pour corriger une faute de frappe."
      }
      keyOf={(a) => a.id}
      describe={(a) => a.value}
      columns={[
        ...(color
          ? [{ head: "", cell: (a: Attribute) => <span className="inline-block h-6 w-6 rounded-full border border-navy/20" style={{ background: a.hex || "repeating-linear-gradient(45deg,#fff,#fff 4px,#ddd 4px,#ddd 8px)" }} title={a.hex || "Teinte non définie"} />, className: "w-12" }]
          : []),
        { head: color ? "Couleur" : "Marque", cell: (a) => <span className="font-medium">{a.value}</span> },
        ...(color
          ? [
              { head: "Anglais", cell: (a: Attribute) => a.name.en || "—" },
              { head: "Arabe", cell: (a: Attribute) => <span dir="rtl">{a.name.ar || "—"}</span> },
            ]
          : []),
        { head: "Produits", cell: (a) => <span className="tabular-nums">{a.linked_count}</span> },
      ]}
      empty={() => ({ value: "", name: {}, hex: "" })}
      toDraft={(a) => ({ value: a.value, name: a.name, hex: a.hex })}
      toBody={(d) => {
        const value = d.value.trim();
        if (!value) return color ? "Indiquez le nom de la couleur." : "Indiquez le nom de la marque.";
        return { type: kind, value, name: color ? cleanL3({ ...d.name, fr: value }) : {}, hex: color ? d.hex : "" };
      }}
      form={(d, set) =>
        color ? (
          <FormGrid>
            <TextInput label="Nom en français *" value={d.value} onChange={(value) => set({ ...d, value })} maxLength={40} />
            <TextInput label="Anglais" value={d.name.en ?? ""} onChange={(en) => set({ ...d, name: { ...d.name, en } })} maxLength={80} />
            <TextInput label="Arabe" dir="rtl" value={d.name.ar ?? ""} onChange={(ar) => set({ ...d, name: { ...d.name, ar } })} maxLength={80} />
            <label className="flex flex-col gap-1 text-xs font-medium text-navy/75">
              Teinte affichée
              <input type="color" className="h-10 w-full cursor-pointer rounded-md border border-navy/20 bg-white p-1" value={d.hex || "#ffffff"} onChange={(e) => set({ ...d, hex: e.target.value })} />
            </label>
          </FormGrid>
        ) : (
          <TextInput label="Nom de la marque *" value={d.value} onChange={(value) => set({ ...d, value })} maxLength={80} />
        )
      }
    />
  );
}
