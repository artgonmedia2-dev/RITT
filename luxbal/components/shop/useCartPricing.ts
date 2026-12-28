"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/client";
import type { Pricing } from "@/lib/types";
import type { CartItem } from "./CartProvider";
import { useAccount } from "./ProProvider";

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Prix à jour des lignes du panier (tarif du client et paliers compris), calculés par l'API. */
export function useCartPricing(items: CartItem[]) {
  const { ready, user } = useAccount();
  const [map, setMap] = useState<Record<number, Pricing>>({});
  const body = JSON.stringify(items.map((i) => ({ product_id: i.id, qty: i.qty })));

  useEffect(() => {
    if (!ready || body === "[]") return;
    let cancel = false;
    const id = setTimeout(() => {
      apiFetch<{ items: Pricing[] }>("/api/pricing", { method: "POST", json: { items: JSON.parse(body) } }).then((r) => {
        if (!cancel && r.ok) setMap(Object.fromEntries(r.data.items.map((p) => [p.product_id, p])));
      });
    }, 150);
    return () => {
      cancel = true;
      clearTimeout(id);
    };
  }, [body, ready, user]);

  const unit = (i: CartItem) => (map[i.id] ? map[i.id].unit_price : i.price);
  return {
    pricing: map,
    unit,
    line: (i: CartItem) => round2((unit(i) ?? 0) * i.qty),
    subtotal: round2(items.reduce((s, i) => s + round2((unit(i) ?? 0) * i.qty), 0)),
  };
}
