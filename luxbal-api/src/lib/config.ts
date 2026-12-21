const env = process.env;
const isProd = env.NODE_ENV === "production";

/**
 * Variables obligatoires en production, manquantes ou invalides.
 * Ne renvoie que des noms de variables, jamais leurs valeurs.
 */
export function missingProdConfig(): string[] {
  if (!isProd) return [];
  const missing: string[] = [];
  if (!env.JWT_SECRET || env.JWT_SECRET === "change-me") missing.push("JWT_SECRET");
  if (!env.DATABASE_URL && !env.ALLOW_PGLITE) missing.push("DATABASE_URL");
  return missing;
}

export const config = {
  isProd,
  port: Number(env.PORT ?? 4000),
  databaseUrl: env.DATABASE_URL || undefined,
  dataDir: env.PGLITE_DIR || ".data/pglite",
  jwtSecret: env.JWT_SECRET || "dev-only-secret",
  corsOrigins: (env.CORS_ORIGINS ?? "http://localhost:3000").split(",").map((s) => s.trim()).filter(Boolean),
  siteUrl: env.SITE_URL ?? "http://localhost:3000",
  adminEmail: env.ADMIN_EMAIL ?? "",
  adminPassword: env.ADMIN_PASSWORD ?? "",
  seedDemo: env.SEED_DEMO !== "false",
  smtpUrl: env.SMTP_URL ?? "",
  mailFrom: env.MAIL_FROM ?? "LUX BAL <no-reply@luxbal.com>",
  mailAdmin: env.MAIL_ADMIN ?? "",
  tajerUrl: env.TAJER_API_URL ?? "",
  tajerKey: env.TAJER_API_KEY ?? "",
  /** Durée de réservation d'une pièce pendant l'attente du virement. */
  reservationHours: Number(env.RESERVATION_HOURS ?? 48),
  /** Seuil minimum de la vente en gros (kg). */
  wholesaleMinKg: Number(env.WHOLESALE_MIN_KG ?? 20),
};
