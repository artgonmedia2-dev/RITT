"use client";

import { useState } from "react";
import type { Lang } from "@/lib/i18n";

export default function Newsletter({ lang, label, cta, ok }: { lang: Lang; label: string; cta: string; ok: string }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState("sending");
    const r = await fetch("/api/newsletter", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, lang }) }).catch(() => null);
    setState(r?.ok ? "done" : "error");
  };
  if (state === "done") return <p className="text-sm text-gold-light">{ok}</p>;
  return (
    <form onSubmit={submit} className="flex w-full max-w-md gap-2">
      <input
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="email@exemple.com"
        aria-label={label}
        className="min-w-0 flex-1 rounded-full border border-gold/40 bg-white/5 px-4 py-2 text-sm text-ivory placeholder:text-ivory/40 focus:border-gold focus:outline-none"
      />
      <button disabled={state === "sending"} className="bg-gold-gradient rounded-full px-5 py-2 text-xs font-bold uppercase tracking-wider text-navy disabled:opacity-60">
        {cta}
      </button>
      {state === "error" && <span className="sr-only">Erreur</span>}
    </form>
  );
}
