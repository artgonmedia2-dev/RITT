const env = process.env;
const isProd = env.NODE_ENV === "production";

if (isProd && (!env.JWT_SECRET || env.JWT_SECRET === "change-me")) {
  throw new Error("JWT_SECRET doit être défini en production.");
}
if (isProd && !env.DATABASE_URL && !env.ALLOW_PGLITE) {
  throw new Error("DATABASE_URL (PostgreSQL) doit être défini en production.");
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
