"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { apiFetch } from "@/lib/client";
import type { Dict } from "@/lib/dict";
import { href, type Lang } from "@/lib/i18n";

export default function ResetView({ lang, t }: { lang: Lang; t: Dict }) {
  const token = useSearchParams().get("token") ?? "";
  const [msg, setMsg] = useState("");
  const [done, setDone] = useState(false);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get("password"));
    const r = await apiFetch("/api/auth/reset", { method: "POST", json: { token, password } });
    setDone(r.ok);
    setMsg(r.ok ? t.account.resetDone : (r.data?.error ?? t.common.error));
  };
  return (
    <div className="mx-auto max-w-md rounded-xl bg-ivory p-6 ring-1 ring-gold/25">
      {!done && (
        <form onSubmit={submit} className="space-y-3">
          <input name="password" type="password" required minLength={8} placeholder={`${t.account.newPassword} (${t.account.passwordHint})`} className="w-full rounded-md border border-gold/40 px-3 py-2.5 text-sm" autoComplete="new-password" />
          <button className="bg-gold-gradient w-full rounded-full py-3 text-sm font-bold uppercase text-navy">{t.account.save}</button>
        </form>
      )}
      {msg && <p className="mt-3 text-sm">{msg}</p>}
      {done && (
        <Link href={href(lang, "/compte")} className="mt-4 inline-block underline">
          {t.account.login}
        </Link>
      )}
    </div>
  );
}
