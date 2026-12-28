"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { apiFetch } from "@/lib/client";
import type { Account, Pricing } from "@/lib/types";

interface ProCtx {
  user: Account | null;
  /** Compte professionnel validé : ses tarifs remplacent les prix publics affichés. */
  pro: boolean;
  /** false tant que l'on ne sait pas encore qui est connecté. */
  ready: boolean;
  refresh: () => Promise<Account | null>;
  logout: () => void;
  prices: Record<number, Pricing>;
  request: (id: number, qty: number) => void;
}

const Ctx = createContext<ProCtx | null>(null);

/**
 * Compte connecté et tarifs personnalisés. Les prix professionnels ne figurent jamais dans les pages
 * (elles sont en cache et publiques) : ils sont demandés ici, après vérification du compte par l'API.
 */
export function ProProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Account | null>(null);
  const [ready, setReady] = useState(false);
  const [prices, setPrices] = useState<Record<number, Pricing>>({});
  const queue = useRef(new Map<number, number>());
  const asked = useRef(new Set<number>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pro = user?.pro_status === "approved";

  const refresh = useCallback(async () => {
    let next: Account | null = null;
    if (localStorage.getItem("luxbal_token")) {
      const r = await apiFetch<{ user: Account }>("/api/me");
      if (r.ok) next = r.data.user;
      else if (r.status === 401) localStorage.removeItem("luxbal_token");
    }
    asked.current.clear();
    setPrices({});
    setUser(next);
    setReady(true);
    return next;
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- session enregistrée côté navigateur
    void refresh();
  }, [refresh]);

  const logout = useCallback(() => {
    localStorage.removeItem("luxbal_token");
    asked.current.clear();
    setPrices({});
    setUser(null);
  }, []);

  // Regroupe les demandes d'une même page en un seul appel
  const request = useCallback((id: number, qty: number) => {
    if (asked.current.has(id)) return;
    asked.current.add(id);
    queue.current.set(id, qty);
    timer.current ??= setTimeout(async () => {
      timer.current = null;
      const items = [...queue.current].map(([product_id, q]) => ({ product_id, qty: q }));
      queue.current.clear();
      for (let i = 0; i < items.length; i += 60) {
        const r = await apiFetch<{ items: Pricing[] }>("/api/pricing", { method: "POST", json: { items: items.slice(i, i + 60) } });
        if (r.ok) setPrices((prev) => ({ ...prev, ...Object.fromEntries(r.data.items.map((p) => [p.product_id, p])) }));
      }
    }, 30);
  }, []);

  const value = useMemo(() => ({ user, pro, ready, refresh, logout, prices, request }), [user, pro, ready, refresh, logout, prices, request]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAccount() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAccount hors ProProvider");
  return c;
}

/** Tarif professionnel d'un produit, ou undefined pour un visiteur (le prix public suffit). */
export function useProPrice(id: number, qty = 1): Pricing | undefined {
  const { pro, prices, request } = useAccount();
  useEffect(() => {
    if (pro) request(id, qty);
  }, [pro, id, qty, request]);
  return pro ? prices[id] : undefined;
}
