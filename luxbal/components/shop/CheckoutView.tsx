"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/client";
import { COUNTRIES, countryName } from "@/lib/countries";
import type { Dict } from "@/lib/dict";
import { href, type Lang } from "@/lib/i18n";
import { useCart } from "./CartProvider";
import { useCurrency } from "./CurrencyProvider";
import Price from "./Price";

const input = "w-full rounded-md border border-gold/40 bg-white px-3 py-2.5 text-sm focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/30";

export default function CheckoutView({ lang, t }: { lang: Lang; t: Dict }) {
  const router = useRouter();
  const { items, ready, subtotal, remove, clear } = useCart();
  const { code } = useCurrency();
  const [country, setCountry] = useState("MA");
  const [ship, setShip] = useState<{ cost: number; to_confirm: boolean; delay: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [prefill, setPrefill] = useState<{ email?: string; name?: string; phone?: string }>({});
  const c = t.checkout;

  useEffect(() => {
    if (!items.length) return;
    let cancel = false;
    apiFetch("/api/shipping/quote", { method: "POST", json: { country, items: items.map((i) => ({ product_id: i.id, qty: i.qty })) } }).then((r) => {
      if (!cancel && r.ok) setShip(r.data);
    });
    return () => {
      cancel = true;
    };
  }, [country, items]);

  useEffect(() => {
    if (!localStorage.getItem("luxbal_token")) return;
    apiFetch("/api/me").then((r) => r.ok && setPrefill({ email: r.data.user.email, name: r.data.user.name, phone: r.data.user.phone }));
  }, []);

  if (ready && items.length === 0)
    return (
      <p className="py-20 text-center">
        {t.cart.empty}{" "}
        <Link href={href(lang, "/boutique")} className="underline">
          {t.cart.continue}
        </Link>
      </p>
    );

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSending(true);
    setError("");
    const f = Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string, string>;
    const r = await apiFetch("/api/checkout", {
      method: "POST",
      json: {
        email: f.email,
        customer: { name: f.name, phone: f.phone, address: f.address, city: f.city, postal_code: f.postal_code, country },
        items: items.map((i) => ({ product_id: i.id, qty: i.qty, ...(i.size ? { size: i.size } : {}) })),
        display_currency: code,
        note: f.note,
        lang,
        accept_terms: f.accept_terms === "on",
      },
    });
    setSending(false);
    if (r.ok) {
      sessionStorage.setItem("luxbal_last_order", JSON.stringify({ ...r.data, email: f.email }));
      clear();
      router.push(`${href(lang, "/commande/confirmation")}?number=${r.data.order.number}&email=${encodeURIComponent(f.email)}`);
      return;
    }
    if (r.status === 409 && r.data?.details?.product_id) {
      const gone = items.find((i) => i.id === r.data.details.product_id);
      if (gone) remove(gone.id, gone.size);
      setError(`« ${gone?.name ?? ""} » ${t.cart.unavailable}`);
      return;
    }
    setError(r.data?.details?.map((d: { path: string }) => d.path).join(", ") || r.data?.error || t.common.error);
  };

  const field = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block text-sm">
      <span className="mb-1 block font-medium">{label}</span>
      <input name={name} className={input} {...props} />
    </label>
  );

  return (
    <form onSubmit={submit} className="grid gap-10 lg:grid-cols-[1fr_380px]">
      <div className="space-y-8">
        <p className="text-sm text-navy/70">
          {c.guestNote}{" "}
          <Link href={href(lang, "/compte")} className="underline">
            {c.haveAccount}
          </Link>
        </p>
        <fieldset key={prefill.email ?? "guest"} className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-3 font-display text-xl font-bold">{c.contact}</legend>
          {field("email", c.email, { type: "email", required: true, autoComplete: "email", defaultValue: prefill.email })}
          {field("phone", c.phone, { type: "tel", required: true, minLength: 6, autoComplete: "tel", dir: "ltr", defaultValue: prefill.phone })}
          <div className="sm:col-span-2">{field("name", c.name, { required: true, minLength: 2, autoComplete: "name", defaultValue: prefill.name })}</div>
        </fieldset>
        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-3 font-display text-xl font-bold">{c.delivery}</legend>
          <div className="sm:col-span-2">{field("address", c.address, { required: true, minLength: 3, autoComplete: "street-address" })}</div>
          {field("city", c.city, { required: true, autoComplete: "address-level2" })}
          {field("postal_code", c.postal, { autoComplete: "postal-code" })}
          <label className="block text-sm sm:col-span-2">
            <span className="mb-1 block font-medium">{c.country}</span>
            <select value={country} onChange={(e) => setCountry(e.target.value)} className={input} autoComplete="country">
              {COUNTRIES.map((k) => (
                <option key={k} value={k}>
                  {countryName(k, lang)}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm sm:col-span-2">
            <span className="mb-1 block font-medium">{c.note}</span>
            <textarea name="note" rows={3} className={input} />
          </label>
        </fieldset>
        <div className="rounded-xl bg-ivory p-5 ring-1 ring-gold/25">
          <h2 className="font-display text-xl font-bold">{c.payment}</h2>
          <p className="mt-2 text-sm text-navy/75">{c.paymentText}</p>
        </div>
      </div>

      <aside className="h-fit space-y-4 rounded-xl bg-ivory p-6 ring-1 ring-gold/25 lg:sticky lg:top-36">
        <h2 className="font-display text-xl font-bold">{c.summary}</h2>
        <ul className="divide-y divide-gold/15 text-sm">
          {items.map((i) => (
            <li key={`${i.id}-${i.size}`} className="flex justify-between gap-3 py-2">
              <span>
                {i.name}
                {i.size ? ` (${i.size})` : ""} × {i.qty}
              </span>
              <Price amount={i.price * i.qty} lang={lang} size="sm" />
            </li>
          ))}
        </ul>
        <dl className="space-y-1 border-t border-gold/20 pt-3 text-sm">
          <div className="flex justify-between">
            <dt>{t.cart.subtotal}</dt>
            <dd>
              <Price amount={subtotal} lang={lang} size="sm" />
            </dd>
          </div>
          <div className="flex justify-between">
            <dt>{t.cart.shipping}</dt>
            <dd>{ship ? ship.to_confirm && ship.cost === 0 ? "—" : <Price amount={ship.cost} lang={lang} size="sm" /> : "…"}</dd>
          </div>
          {ship?.to_confirm && <p className="text-xs text-gold-deep">{c.shippingToConfirm}</p>}
          {ship?.delay && <p className="text-xs text-navy/60">{ship.delay}</p>}
          <div className="flex justify-between border-t border-gold/20 pt-2 text-base font-semibold">
            <dt>{t.cart.total}</dt>
            <dd>
              <Price amount={subtotal + (ship?.cost ?? 0)} lang={lang} />
            </dd>
          </div>
        </dl>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="accept_terms" required className="mt-1 accent-[#c9a24a]" />
          <span>
            {c.acceptTerms} (
            <Link href={href(lang, "/infos/cgv")} target="_blank" className="underline">
              {t.footer.legal.cgv}
            </Link>
            )
          </span>
        </label>
        {error && <p className="rounded bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        <button disabled={sending || !ready} className="bg-gold-gradient w-full rounded-full py-3.5 text-sm font-bold uppercase tracking-wider text-navy disabled:opacity-60">
          {sending ? t.common.loading : c.place}
        </button>
        <p className="text-center text-[11px] text-navy/50">{t.common.indicative}</p>
      </aside>
    </form>
  );
}
