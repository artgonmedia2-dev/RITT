"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/client";
import type { Dict } from "@/lib/dict";
import { formatDate, formatMoney } from "@/lib/format";
import { href, type Lang } from "@/lib/i18n";
import type { Order } from "@/lib/types";

const input = "w-full rounded-md border border-gold/40 bg-white px-3 py-2.5 text-sm";
interface User {
  id: number;
  email: string;
  name: string;
  phone: string;
}

export default function AccountView({ lang, t }: { lang: Lang; t: Dict }) {
  const a = t.account;
  const [user, setUser] = useState<User | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [mode, setMode] = useState<"login" | "register" | "forgot">("login");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!localStorage.getItem("luxbal_token")) return setLoading(false);
    const me = await apiFetch("/api/me");
    if (!me.ok) {
      localStorage.removeItem("luxbal_token");
      return setLoading(false);
    }
    setUser(me.data.user);
    const o = await apiFetch("/api/me/orders");
    if (o.ok) setOrders(o.data);
    setLoading(false);
  };
  useEffect(() => {
    void load();
  }, []);

  const auth = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setMsg("");
    const f = Object.fromEntries(new FormData(e.currentTarget).entries());
    if (mode === "forgot") {
      await apiFetch("/api/auth/forgot", { method: "POST", json: { email: f.email, lang } });
      return setMsg(a.resetSent);
    }
    const r = await apiFetch(`/api/auth/${mode}`, { method: "POST", json: f });
    if (!r.ok) return setMsg(r.data?.error ?? t.common.error);
    localStorage.setItem("luxbal_token", r.data.token);
    setLoading(true);
    await load();
  };

  const save = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string, string>;
    const body: Record<string, string> = { name: f.name, phone: f.phone };
    if (f.new_password) Object.assign(body, { new_password: f.new_password, current_password: f.current_password });
    const r = await apiFetch("/api/me", { method: "PATCH", json: body });
    setMsg(r.ok ? a.saved : (r.data?.error ?? t.common.error));
    if (r.ok) setUser(r.data.user);
  };

  if (loading) return <p className="py-16 text-center">{t.common.loading}</p>;

  if (!user)
    return (
      <div className="mx-auto max-w-md rounded-xl bg-ivory p-6 ring-1 ring-gold/25">
        <div className="mb-5 flex gap-2">
          {(["login", "register"] as const).map((m) => (
            <button key={m} onClick={() => setMode(m)} className={`flex-1 rounded-full py-2 text-xs font-bold uppercase ${mode === m ? "bg-gold-gradient text-navy" : "border border-gold/40"}`}>
              {m === "login" ? a.login : a.register}
            </button>
          ))}
        </div>
        <form onSubmit={auth} className="space-y-3" key={mode}>
          {mode === "register" && <input name="name" required minLength={2} placeholder={a.name} className={input} autoComplete="name" />}
          <input name="email" type="email" required placeholder={a.email} className={input} autoComplete="email" />
          {mode === "register" && <input name="phone" type="tel" placeholder={a.phone} className={input} autoComplete="tel" />}
          {mode !== "forgot" && (
            <input name="password" type="password" required minLength={mode === "register" ? 8 : 1} placeholder={`${a.password}${mode === "register" ? ` (${a.passwordHint})` : ""}`} className={input} autoComplete={mode === "register" ? "new-password" : "current-password"} />
          )}
          <button className="bg-gold-gradient w-full rounded-full py-3 text-sm font-bold uppercase text-navy">
            {mode === "login" ? a.login : mode === "register" ? a.register : a.sendReset}
          </button>
        </form>
        <button onClick={() => setMode(mode === "forgot" ? "login" : "forgot")} className="mt-4 text-xs underline">
          {mode === "forgot" ? a.login : a.forgot}
        </button>
        {msg && <p className="mt-3 text-sm">{msg}</p>}
      </div>
    );

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_340px]">
      <section>
        <h2 className="mb-4 font-display text-2xl font-bold">{a.myOrders}</h2>
        {orders.length === 0 ? (
          <p className="text-navy/60">{a.noOrders}</p>
        ) : (
          <ul className="divide-y divide-gold/20 rounded-xl bg-ivory px-5 ring-1 ring-gold/25">
            {orders.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm">
                <span>
                  <span className="font-mono font-bold">{o.number}</span>
                  <span className="block text-xs text-navy/60">{formatDate(o.created_at, lang)}</span>
                </span>
                <span>{t.orderStatus[o.status]}</span>
                <span className="text-gold-deep">{t.paymentStatus[o.payment_status]}</span>
                <span className="font-semibold">{formatMoney(o.total, "MAD", lang)}</span>
                <Link href={`${href(lang, "/suivi")}?number=${o.number}&email=${encodeURIComponent(o.email)}`} className="text-xs underline">
                  {t.checkout.trackLink}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <aside className="h-fit rounded-xl bg-ivory p-6 ring-1 ring-gold/25">
        <h2 className="font-display text-xl font-bold">
          {a.hello} {user.name}
        </h2>
        <p className="text-sm text-navy/60">{user.email}</p>
        <form onSubmit={save} className="mt-5 space-y-3">
          <input name="name" defaultValue={user.name} placeholder={a.name} className={input} />
          <input name="phone" defaultValue={user.phone} placeholder={a.phone} className={input} />
          <input name="current_password" type="password" placeholder={a.currentPassword} className={input} autoComplete="current-password" />
          <input name="new_password" type="password" minLength={8} placeholder={a.newPassword} className={input} autoComplete="new-password" />
          <button className="bg-gold-gradient w-full rounded-full py-2.5 text-xs font-bold uppercase text-navy">{a.save}</button>
        </form>
        {msg && <p className="mt-3 text-sm">{msg}</p>}
        <button
          onClick={() => {
            localStorage.removeItem("luxbal_token");
            setUser(null);
          }}
          className="mt-5 text-xs underline"
        >
          {a.logout}
        </button>
      </aside>
    </div>
  );
}
