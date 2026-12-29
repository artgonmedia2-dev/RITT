import express, { type Express } from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { createDb, migrate, type Db } from "./db/index.ts";
import { seed } from "./db/seed.ts";
import { readUser } from "./lib/auth.ts";
import { config, missingProdConfig } from "./lib/config.ts";
import { errorHandler, notFound } from "./lib/http.ts";
import { accountRouter } from "./routes/account.ts";
import { adminRouter } from "./routes/admin.ts";
import { catalogRouter } from "./routes/catalog.ts";
import { contentRouter } from "./routes/content.ts";
import { ordersRouter } from "./routes/orders.ts";

export function buildApp(db: Db, opts: { rateLimit?: boolean } = {}): Express {
  const app = express();
  app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  app.use(cors({ origin: config.corsOrigins, credentials: false }));
  app.use(express.json({ limit: "1mb", strict: false }));
  app.use(readUser(db));

  if (opts.rateLimit !== false) {
    const strict = rateLimit({ windowMs: 15 * 60_000, limit: 30, standardHeaders: "draft-8", legacyHeaders: false });
    app.use(["/api/auth", "/api/quotes", "/api/checkout", "/api/newsletter", "/api/orders", "/api/me/orders/link", "/api/me/verify-email"], strict);
    app.use("/api", rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: "draft-8", legacyHeaders: false }));
  }

  app.get("/api/health", (_req, res) =>
    void res.json({
      ok: true,
      service: "luxbal-api",
      // Commit déployé (fourni par Vercel), utile pour vérifier quelle version répond.
      version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local",
      env: process.env.VERCEL_ENV ?? "local",
    }),
  );

  app.get("/media/:id", async (req, res) => {
    const { rows } = await db.query(`SELECT mime, data FROM media WHERE id = $1`, [Number(req.params.id) || 0]);
    if (!rows[0]) throw notFound("Média");
    res.setHeader("Content-Type", rows[0].mime);
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (rows[0].mime === "image/svg+xml") res.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'");
    res.end(Buffer.from(rows[0].data));
  });

  app.use("/api", catalogRouter(db));
  app.use("/api", ordersRouter(db));
  app.use("/api", accountRouter(db));
  app.use("/api", contentRouter(db));
  app.use("/api/admin", adminRouter(db));

  app.use((_req, _res, next) => next(notFound("Route")));
  app.use(errorHandler);
  return app;
}

let ready: Promise<{ db: Db; app: Express }> | null = null;

/** Initialise la base (schéma + données de départ) une seule fois par processus. */
export function init() {
  ready ??= (async () => {
    const missing = missingProdConfig();
    if (missing.length) throw new ConfigError(missing);
    const db = createDb({ url: config.databaseUrl, dataDir: config.dataDir });
    await migrate(db);
    await seed(db);
    return { db, app: buildApp(db) };
  })();
  return ready;
}

/** Point d'entrée « serverless » (Vercel) : `export default` d'un handler. */
export default async function handler(req: express.Request, res: express.Response) {
  let app: Express;
  try {
    ({ app } = await init());
  } catch (err) {
    ready = null; // nouvel essai à la prochaine requête
    console.error("Initialisation de l'API impossible :", err);
    res.statusCode = 503;
    res.setHeader("content-type", "application/json; charset=utf-8");
    res.end(
      JSON.stringify(
        err instanceof ConfigError
          ? { error: "configuration", missing: err.missing }
          : { error: "initialisation", message: "Base de données injoignable ou schéma invalide." },
      ),
    );
    return;
  }
  app(req, res);
}

class ConfigError extends Error {
  missing: string[];
  constructor(missing: string[]) {
    super(`Variables d'environnement manquantes : ${missing.join(", ")}`);
    this.missing = missing;
  }
}
