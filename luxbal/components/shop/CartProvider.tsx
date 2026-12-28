"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { SaleUnit } from "@/lib/types";

export interface CartItem {
  id: number;
  slug: string;
  sku: string;
  name: string;
  /** Prix unitaire au moment de l'ajout ; null = sur devis. Recalculé par l'API dans le panier. */
  price: number | null;
  image: string | null;
  size: string | null;
  color?: string | null;
  variant_id?: number | null;
  qty: number;
  max: number;
  universe: string;
  // Absents des paniers enregistrés avant l'ajout des unités de vente
  unit?: SaleUnit;
  moq?: number;
  step?: number;
}

export const lineKey = (i: Pick<CartItem, "id" | "size" | "color" | "variant_id">) => [i.id, i.variant_id ?? "", i.size ?? "", i.color ?? ""].join("|");

interface ListCtx {
  items: CartItem[];
  /** Articles à la pièce comptés un par un ; une ligne au kilo ou par lot compte pour un. */
  count: number;
  ready: boolean;
  add: (item: CartItem) => void;
  remove: (key: string) => void;
  setQty: (key: string, qty: number) => void;
  clear: () => void;
  has: (id: number) => boolean;
}

function useStoredList(storageKey: string, capped: boolean): ListCtx {
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      const saved = raw ? JSON.parse(raw) : null;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- hydratation depuis localStorage
      if (Array.isArray(saved)) setItems(saved);
    } catch {
      /* liste corrompue : on repart à zéro */
    }
    setReady(true);
  }, [storageKey]);

  useEffect(() => {
    if (ready) localStorage.setItem(storageKey, JSON.stringify(items));
  }, [items, ready, storageKey]);

  const cap = useCallback((i: CartItem, qty: number) => Math.max(i.moq ?? 1, capped ? Math.min(qty, i.max) : qty), [capped]);
  const add = useCallback(
    (item: CartItem) =>
      setItems((prev) => {
        const k = lineKey(item);
        const i = prev.findIndex((p) => lineKey(p) === k);
        if (i === -1) return [...prev, { ...item, qty: cap(item, item.qty) }];
        const next = [...prev];
        next[i] = { ...item, qty: cap(item, next[i].qty + item.qty) };
        return next;
      }),
    [cap],
  );
  const remove = useCallback((key: string) => setItems((prev) => prev.filter((p) => lineKey(p) !== key)), []);
  const setQty = useCallback((key: string, qty: number) => setItems((prev) => prev.map((p) => (lineKey(p) === key ? { ...p, qty: cap(p, qty) } : p))), [cap]);
  const clear = useCallback(() => setItems([]), []);

  return useMemo(
    () => ({
      items,
      ready,
      count: items.reduce((s, i) => s + ((i.unit ?? "piece") === "piece" ? i.qty : 1), 0),
      add,
      remove,
      setQty,
      clear,
      has: (id) => items.some((i) => i.id === id),
    }),
    [items, ready, add, remove, setQty, clear],
  );
}

const Cart = createContext<ListCtx | null>(null);
const Quote = createContext<ListCtx | null>(null);

/** Panier (achat en ligne) et liste de devis (demande multi-produits), conservés dans le navigateur. */
export function CartProvider({ children }: { children: ReactNode }) {
  const cart = useStoredList("luxbal_cart", true);
  const quote = useStoredList("luxbal_quote", false);
  return (
    <Cart.Provider value={cart}>
      <Quote.Provider value={quote}>{children}</Quote.Provider>
    </Cart.Provider>
  );
}

export function useCart() {
  const c = useContext(Cart);
  if (!c) throw new Error("useCart hors CartProvider");
  return c;
}
export function useQuoteList() {
  const c = useContext(Quote);
  if (!c) throw new Error("useQuoteList hors CartProvider");
  return c;
}
