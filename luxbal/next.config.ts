import path from "node:path";
import type { NextConfig } from "next";

// Le site vit dans le sous-dossier luxbal/ du dépôt RITT. Vercel (Root Directory
// = luxbal) attend que la racine de traçage soit la racine du dépôt : avec la
// racine sur luxbal/, le déploiement échoue (ENOENT .next/package.json).
const repoRoot = path.join(__dirname, "..");

const nextConfig: NextConfig = {
  outputFileTracingRoot: repoRoot,
};

export default nextConfig;
