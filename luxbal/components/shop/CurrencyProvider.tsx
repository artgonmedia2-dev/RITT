"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Currency } from "@/lib/types";

interface CurrencyCtx {
  code: string;
  currencies: Currency[];
  setCode: (c: string) => void;
  convert: (mad: number) => number | null;
  current: Currency | null;
}

const Ctx = createContext<CurrencyCtx | null>(null);
const COOKIE = "luxbal_currency";

const readCookie = () => document.cookie.split("; ").find((c) => c.startsWith(`${COOKIE}=`))?.split("=")[1];

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [code, setCodeState] = useState("MAD");
  const router = useRouter();

  useEffect(() => {
    const saved = readCookie();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- préférence enregistrée côté navigateur
    if (saved) setCodeState(saved);
    fetch(`/api/currencies`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        setCurrencies(d.currencies);
        if (!saved && d.suggested) setCodeState(d.suggested);
      })
      .catch(() => undefined);
  }, []);

  const value = useMemo<CurrencyCtx>(() => {
    const current = currencies.find((c) => c.code === code) ?? null;
    return {
      code,
      currencies,
      current,
      setCode: (c) => {
        document.cookie = `${COOKIE}=${c}; path=/; max-age=31536000; samesite=lax`;
        setCodeState(c);
        router.refresh(); // le filtre de prix suit la devise choisie
      },
      convert: (mad) => (current && current.code !== "MAD" ? mad * current.rate : null),
    };
  }, [code, currencies, router]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCurrency() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useCurrency hors CurrencyProvider");
  return c;
}
