"use client";

import { useState } from "react";
import { errorMessage } from "@/lib/admin/api";
import { useAuth } from "./AuthProvider";
import { Button, TextInput } from "./ui";

export default function LoginScreen() {
  const { login, notice } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email.trim(), password);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-navy px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/lb-monogram.png" alt="LUX BAL" className="h-20 w-20 object-contain" />
          <p className="mt-3 font-display text-2xl text-gold-gradient">LUX BAL</p>
          <p className="text-[11px] uppercase tracking-luxe text-ivory/60">Back-office</p>
        </div>
        <form onSubmit={submit} className="space-y-4 rounded-lg bg-ivory p-6 shadow-2xl">
          <div className="gold-rule -mt-2 mb-2" />
          {notice && !error && <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">{notice}</p>}
          {error && (
            <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900" role="alert">
              {error}
            </p>
          )}
          <TextInput label="E-mail" type="email" autoComplete="username" required value={email} onChange={setEmail} />
          <TextInput label="Mot de passe" type="password" autoComplete="current-password" required value={password} onChange={setPassword} />
          <Button type="submit" variant="primary" className="w-full" loading={busy}>
            Se connecter
          </Button>
          <p className="text-center text-[11px] text-navy/50">Accès réservé à l&apos;équipe LUX BAL / Ofeir Legacy.</p>
        </form>
      </div>
    </div>
  );
}
