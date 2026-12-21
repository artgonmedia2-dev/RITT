import path from "node:path";
import type { NextConfig } from "next";

// Le site vit dans le sous-dossier luxbal/ du dépôt RITT. Vercel (Root Directory
// = luxbal) attend que la racine de traçage soit la racine du dépôt : on la
// déclare explicitement. Le build utilise webpack (voir package.json) pour ne
// pas embarquer le proxy.ts du site RITT situé à la racine du dépôt.
const repoRoot = path.join(__dirname, "..");

// Adresse de l'API Express (luxbal-api). Les appels navigateur passent par
// /api/* et /media/* sur le même domaine, réécrits ici vers l'API.
const apiUrl = (process.env.API_URL ?? "http://localhost:4000").replace(/\/$/, "");

const nextConfig: NextConfig = {
  outputFileTracingRoot: repoRoot,
  async rewrites() {
    return [
      { source: "/api/:path*", destination: `${apiUrl}/api/:path*` },
      { source: "/media/:path*", destination: `${apiUrl}/media/:path*` },
    ];
  },
};

export default nextConfig;
