"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/client";
import type { Dict } from "@/lib/dict";
import { formatDate, formatMoney } from "@/lib/format";
import { href, type Lang } from "@/lib/i18n";
import type { Order } from "@/lib/types";
import { useAccount } from "./ProProvider";
import ProAccount, { CompanyFields, companyFrom } from "./ProAccount";

const input = "w-full rounded-md border border-gold/40 bg-white px-3 py-2.5 text-sm";

export default function AccountView({ lang, t }: { lang: Lang; t: Dict }) {
  const a = t.account;
  // Lien « Ouvrir un compte professionnel » : formulaire société directement ouvert
  const params = useSearchParams();
  const asPro = params.get("pro") === "1";
  // Lien reçu par e-mail : il ne prend effet qu'une fois connecté au compte à vérifier
  const verifyToken = params.get("verifier");
  const { user, ready, refresh, logout } = useAccount();
  const [orders, setOrders] = useState<Order[]>([]);
  const [mode, setMode] = useState<"login" | "register" | "forgot">(asPro ? "register" : "login");
  const [msg, setMsg] = useState("");
  const [company, setCompany] = useState(asPro);
  const [linkMsg, setLinkMsg] = useState("");
  const [verifyMsg, setVerifyMsg] = useState("");
  const [sending, setSending] = useState(false);

  const userId = user?.id;
  const verified = !!user?.email_verified;
  useEffect(() => {
    if (!userId) return;
    let cancel = false;
    apiFetch<Order[]>("/api/me/orders").then((o) => !cancel && o.ok && setOrders(o.data));
    return () => {
      cancel = true;
    };
  }, [userId, verified]);

  useEffect(() => {
    if (!userId || !verifyToken) return;
    let cancel = false;
    apiFetch("/api/me/verify-email/confirm", { method: "POST", json: { token: verifyToken } }).then((r) => {
      if (cancel) return;
      setVerifyMsg(r.ok ? a.verifyDone : r.status === 400 ? a.verifyInvalid : t.common.error);
      // Après une panne, le lien reste dans l'adresse : recharger la page suffit pour réessayer
      if (!r.ok && r.status !== 400) return;
      window.history.replaceState(null, "", href(lang, "/compte"));
      if (r.ok) void refresh();
    });
    return () => {
      cancel = true;
    };
  }, [userId, verifyToken, lang, a, t, refresh]);

  const auth = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setMsg("");
    const f = Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string, string>;
    if (mode === "forgot") {
      await apiFetch("/api/auth/forgot", { method: "POST", json: { email: f.email, lang } });
      return setMsg(a.resetSent);
    }
    const json = { email: f.email, password: f.password, ...(mode === "register" ? { name: f.name, phone: f.phone, ...(company ? { company: companyFrom(f) } : {}) } : {}) };
    const r = await apiFetch(`/api/auth/${mode}`, { method: "POST", json });
    if (!r.ok) return setMsg(r.data?.error ?? t.common.error);
    localStorage.setItem("luxbal_token", r.data.token);
    await refresh();
  };

  const save = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string, string>;
    const body: Record<string, string> = { name: f.name, phone: f.phone };
    if (f.new_password) Object.assign(body, { new_password: f.new_password, current_password: f.current_password });
    const r = await apiFetch("/api/me", { method: "PATCH", json: body });
    setMsg(r.ok ? a.saved : (r.data?.error ?? t.common.error));
    if (r.ok) await refresh();
  };

  const sendVerification = async () => {
    setVerifyMsg("");
    setSending(true);
    const r = await apiFetch("/api/me/verify-email", { method: "POST", json: { lang } });
    setSending(false);
    // Déjà vérifié, par exemple depuis un autre appareil
    if (r.status === 409) return void refresh();
    setVerifyMsg(r.ok ? a.verifySent : a.verifyFailed);
  };

  // Tant que l'e-mail n'est pas vérifié, le numéro prouve que la commande est bien au client
  const linkOrder = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    setLinkMsg("");
    const r = await apiFetch("/api/me/orders/link", { method: "POST", json: { number: String(new FormData(form).get("number")) } });
    if (!r.ok) return setLinkMsg(r.status === 404 ? a.linkNotFound : t.common.error);
    form.reset();
    setLinkMsg(a.linkDone);
    const list = await apiFetch<Order[]>("/api/me/orders");
    if (list.ok) setOrders(list.data);
  };

  if (!ready) return <p className="py-16 text-center">{t.common.loading}</p>;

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
        {verifyToken && <p className="mb-4 rounded-md bg-gold/10 p-3 text-sm">{a.verifyLogin}</p>}
        <form onSubmit={auth} className="space-y-3" key={mode}>
          {mode === "register" && <input name="name" required minLength={2} placeholder={a.name} aria-label={a.name} className={input} autoComplete="name" />}
          <input name="email" type="email" required placeholder={a.email} aria-label={a.email} className={input} autoComplete="email" />
          {mode === "register" && <input name="phone" type="tel" placeholder={a.phone} aria-label={a.phone} className={input} autoComplete="tel" />}
          {mode === "register" && (
            <label className="flex items-start gap-2 rounded-md bg-gold/10 p-3 text-sm">
              <input type="checkbox" checked={company} onChange={(e) => setCompany(e.target.checked)} className="mt-1 accent-[#c9a24a]" />
              {t.pro.iAmPro}
            </label>
          )}
          {mode === "register" && company && <CompanyFields t={t} lang={lang} />}
          {mode !== "forgot" && (
            <input name="password" type="password" required minLength={mode === "register" ? 8 : 1} placeholder={`${a.password}${mode === "register" ? ` (${a.passwordHint})` : ""}`} aria-label={a.password} className={input} autoComplete={mode === "register" ? "new-password" : "current-password"} />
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
      <section className="space-y-10">
        <ProAccount user={user} lang={lang} t={t} onChange={refresh} />
        <div>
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
        {verified ? (
          <p role="status" className="mt-5 text-sm empty:hidden">{verifyMsg}</p>
        ) : (
          <div className="mt-5 rounded-xl border border-gold/30 p-5">
            <h3 className="font-semibold">{a.linkTitle}</h3>
            {user.can_verify_email && (
              <>
                <p className="mt-1 text-sm text-navy/70">{a.verifyIntro}</p>
                <button onClick={sendVerification} disabled={sending} className="mt-3 rounded-full bg-gold-gradient px-6 py-2.5 text-xs font-bold uppercase text-navy disabled:opacity-60">
                  {a.verifyButton}
                </button>
              </>
            )}
            <p role="status" className="mb-5 mt-2 text-sm empty:hidden">{verifyMsg}</p>
            <form onSubmit={linkOrder} className="mt-3">
              <p className="text-sm text-navy/70">{a.linkIntro}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <input name="number" required minLength={4} maxLength={40} placeholder="LB-20260101-ABC123" aria-label={t.track.number} dir="ltr" autoComplete="off" className="min-w-0 flex-1 basis-52 rounded-md border border-gold/40 bg-white px-3 py-2.5 font-mono text-sm uppercase placeholder:normal-case" />
                <button className="rounded-full bg-navy px-6 py-2.5 text-xs font-bold uppercase text-ivory">{a.linkButton}</button>
              </div>
              <p role="status" className="mt-2 text-sm empty:hidden">{linkMsg}</p>
            </form>
          </div>
        )}
        </div>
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
            logout();
            setOrders([]);
            setLinkMsg("");
            setVerifyMsg("");
          }}
          className="mt-5 text-xs underline"
        >
          {a.logout}
        </button>
      </aside>
    </div>
  );
}
