import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Le site vit dans un sous-dossier du dépôt : on fixe la racine pour ne pas
  // mélanger avec le projet parent.
  turbopack: { root: path.resolve(__dirname) },
  outputFileTracingRoot: path.resolve(__dirname),
};

export default nextConfig;
