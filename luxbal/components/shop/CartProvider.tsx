"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export interface CartItem {
  id: number;
  slug: string;
  sku: string;
  name: string;
  price: number;
  image: string | null;
  size: string | null;
  qty: number;
  max: number;
  universe: string;
}

interface CartCtx {
  items: CartItem[];
  count: number;
  subtotal: number;
  ready: boolean;
  add: (item: CartItem) => void;
  remove: (id: number, size: string | null) => void;
  setQty: (id: number, size: string | null, qty: number) => void;
  clear: () => void;
  has: (id: number) => boolean;
}

const Ctx = createContext<CartCtx | null>(null);
const KEY = "luxbal_cart";

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- hydratation depuis localStorage
      if (raw) setItems(JSON.parse(raw));
    } catch {
      /* panier corrompu : on repart à zéro */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem(KEY, JSON.stringify(items));
  }, [items, ready]);

  const same = (a: CartItem, id: number, size: string | null) => a.id === id && (a.size ?? null) === (size ?? null);

  const add = useCallback((item: CartItem) => {
    setItems((prev) => {
      const i = prev.findIndex((p) => same(p, item.id, item.size));
      if (i === -1) return [...prev, { ...item, qty: Math.min(item.qty, item.max) }];
      const next = [...prev];
      next[i] = { ...next[i], qty: Math.min(next[i].qty + item.qty, item.max) };
      return next;
    });
  }, []);
  const remove = useCallback((id: number, size: string | null) => setItems((prev) => prev.filter((p) => !same(p, id, size))), []);
  const setQty = useCallback(
    (id: number, size: string | null, qty: number) =>
      setItems((prev) => prev.map((p) => (same(p, id, size) ? { ...p, qty: Math.max(1, Math.min(qty, p.max)) } : p))),
    [],
  );
  const clear = useCallback(() => setItems([]), []);

  const value = useMemo<CartCtx>(
    () => ({
      items,
      ready,
      count: items.reduce((s, i) => s + i.qty, 0),
      subtotal: items.reduce((s, i) => s + i.qty * i.price, 0),
      add,
      remove,
      setQty,
      clear,
      has: (id) => items.some((i) => i.id === id),
    }),
    [items, ready, add, remove, setQty, clear],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useCart hors CartProvider");
  return c;
}
