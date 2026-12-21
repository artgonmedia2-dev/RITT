"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

/** Formulaire GET des filtres : se soumet automatiquement au changement (fonctionne aussi sans JS). */
export default function FilterForm({ action, children, className }: { action: string; children: ReactNode; className?: string }) {
  const router = useRouter();
  const go = (form: HTMLFormElement) => {
    const data = new FormData(form);
    const params = new URLSearchParams();
    for (const [k, v] of data.entries()) if (String(v).trim() !== "") params.append(k, String(v));
    params.delete("page");
    router.push(`${action}${params.toString() ? `?${params}` : ""}`, { scroll: false });
  };
  return (
    <form
      action={action}
      method="get"
      className={className}
      onChange={(e) => {
        const el = e.target as unknown as HTMLInputElement;
        if (el.type !== "number" && el.type !== "search") go(e.currentTarget);
      }}
      onSubmit={(e) => {
        e.preventDefault();
        go(e.currentTarget);
      }}
    >
      {children}
    </form>
  );
}
