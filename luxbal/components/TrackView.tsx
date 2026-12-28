"use client";

import { useEffect } from "react";

/** Compte une consultation par page et par session, sans cookie ni donnée personnelle. */
export default function TrackView({ kind, path }: { kind: "product" | "category" | "collection"; path: string }) {
  useEffect(() => {
    const key = `v:${kind}:${path}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      return;
    }
    fetch("/api/views", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, ref: path }), keepalive: true }).catch(() => undefined);
  }, [kind, path]);
  return null;
}
