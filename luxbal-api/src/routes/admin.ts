import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import type { Db } from "../db/index.ts";
import { hashPassword, requireRole, STAFF_ROLES } from "../lib/auth.ts";
import { HttpError, notFound, parse } from "../lib/http.ts";
import { sendMail } from "../lib/mail.ts";
import { LANGS, slugify } from "../lib/util.ts";
import { markSold, presentProduct, restock } from "../services/catalog.ts";
import { syncTajer, tajerStatus } from "../services/tajer.ts";
import { listProducts, listQuery } from "./catalog.ts";
import { crud } from "./crud.ts";
import { presentOrder } from "./orders.ts";

const i18nText = (shape: Record<string, z.ZodTypeAny>) => z.object(Object.fromEntries(LANGS.map((l) => [l, z.object(shape).partial().optional()])));

const productSchema = z.object({
  sku: z.string().trim().min(2).max(40),
  slug: z.string().trim().max(120).optional(),
  universe: z.enum(["luxbal", "ofeir"]).default("luxbal"),
  category_id: z.number().int().nullable().default(null),
  gender: z.enum(["homme", "femme", "enfant", "unisexe"]).default("unisexe"),
  condition: z.enum(["new", "used"]).default("used"),
  grade: z.enum(["excellent", "tres_bon", "bon"]).nullable().default(null),
  brand: z.string().trim().max(80).default(""),
  color: z.string().trim().max(40).default(""),
  sizes: z.array(z.string().trim().max(20)).max(30).default([]),
  composition: z.string().max(300).default(""),
  defects: z.string().max(1000).default(""),
  price: z.number().nonnegative(),
  promo_price: z.number().nonnegative().nullable().default(null),
  wholesale_price: z.number().nonnegative().nullable().default(null),
  quantity: z.number().int().min(0).default(1),
  unique_piece: z.boolean().default(true),
  weight_kg: z.number().nonnegative().default(0.5),
  status: z.enum(["available", "reserved", "sold", "archived"]).default("available"),
  featured: z.boolean().default(false),
  images: z.array(z.string().max(500)).max(20).default([]),
  i18n: i18nText({ name: z.string().max(160), description: z.string().max(5000) }),
  seo: i18nText({ title: z.string().max(70), description: z.string().max(170) }).default({}),
  tajer_id: z.string().max(80).nullable().default(null),
});

const ORDER_STATUSES = ["new", "confirmed", "preparing", "shipped", "delivered", "cancelled"] as const;
const PAYMENT_STATUSES = ["pending", "to_verify", "paid", "cancelled", "refunded"] as const;
const QUOTE_STATUSES = ["received", "in_progress", "sent", "accepted", "refused", "closed"] as const;

const ORDER_MAIL: Partial<Record<string, string>> = {
  confirmed: "Votre commande est confirmée.",
  shipped: "Votre commande a été expédiée.",
  delivered: "Votre commande a été livrée. Merci !",
  cancelled: "Votre commande a été annulée.",
};

export function adminRouter(db: Db) {
  const r = Router();
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 6 * 1024 * 1024 } });

  // ---------- Tableau de bord ----------
  r.get("/stats", requireRole("catalog", "orders", "content"), async (_req, res) => {
    const [orders, revenue, products, quotes, recent, low] = await Promise.all([
      db.query(`SELECT status, payment_status, count(*)::int AS n FROM orders GROUP BY 1,2`),
      db.query(
        `SELECT COALESCE(sum(total),0)::float AS paid_total,
                COALESCE(sum(total) FILTER (WHERE created_at >= date_trunc('month', now())),0)::float AS month_total
         FROM orders WHERE payment_status = 'paid'`,
      ),
      db.query(`SELECT status, universe, count(*)::int AS n FROM products GROUP BY 1,2`),
      db.query(`SELECT status, count(*)::int AS n FROM quotes GROUP BY 1`),
      db.query(`SELECT * FROM orders ORDER BY created_at DESC LIMIT 8`),
      db.query(`SELECT id, sku, slug, quantity, i18n FROM products WHERE NOT unique_piece AND quantity <= 2 AND status = 'available' ORDER BY quantity LIMIT 10`),
    ]);
    res.json({
      orders: orders.rows,
      revenue: revenue.rows[0],
      products: products.rows,
      quotes: quotes.rows,
      recent_orders: recent.rows.map(presentOrder),
      low_stock: low.rows,
    });
  });

  // ---------- Produits ----------
  r.get("/products", requireRole("catalog"), async (req, res) => {
    const q = parse(listQuery, { per_page: 50, ...req.query });
    res.json(await listProducts(db, q, { admin: true, status: req.query.status ? String(req.query.status) : undefined }));
  });

  r.get("/products/:id", requireRole("catalog"), async (req, res) => {
    const { rows } = await db.query(`SELECT * FROM products WHERE id = $1`, [Number(req.params.id)]);
    if (!rows[0]) throw notFound("Produit");
    res.json(presentProduct(rows[0]));
  });

  const saveProduct = async (b: Partial<z.infer<typeof productSchema>>, id?: number) => {
    const data: Record<string, unknown> = { ...b };
    if (!id || b.slug !== undefined || b.i18n) {
      const base = b.slug || b.i18n?.fr?.name || b.sku;
      if (base && (!id || b.slug !== undefined)) data.slug = slugify(`${base}${b.slug ? "" : `-${b.sku ?? ""}`}`) || undefined;
    }
    if (data.slug === undefined) delete data.slug;
    const keys = Object.keys(data).filter((k) => data[k] !== undefined);
    const vals = keys.map((k) => (k === "i18n" || k === "seo" ? JSON.stringify(data[k]) : data[k]));
    if (id) {
      const { rows } = await db.query(
        `UPDATE products SET ${keys.map((k, i) => `${k} = $${i + 2}`).join(", ")}${keys.length ? "," : ""} updated_at = now() WHERE id = $1 RETURNING *`,
        [id, ...vals],
      );
      if (!rows[0]) throw notFound("Produit");
      return rows[0];
    }
    const { rows } = await db.query(
      `INSERT INTO products (${keys.join(",")}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(",")}) RETURNING *`,
      vals,
    );
    return rows[0];
  };

  r.post("/products", requireRole("catalog"), async (req, res) => {
    const b = parse(productSchema, req.body);
    res.status(201).json(presentProduct(await saveProduct(b)));
  });

  r.patch("/products/:id", requireRole("catalog"), async (req, res) => {
    const b = parse(productSchema.partial(), req.body);
    // Les valeurs par défaut de zod ne s'appliquent pas en partiel : ne garder que les champs envoyés
    const sent = Object.fromEntries(Object.entries(b).filter(([k]) => k in (req.body ?? {})));
    res.json(presentProduct(await saveProduct(sent, Number(req.params.id))));
  });

  r.delete("/products/:id", requireRole("catalog"), async (req, res) => {
    // Archivage plutôt que suppression : l'historique des commandes reste cohérent
    const { rows } = await db.query(`UPDATE products SET status = 'archived', updated_at = now() WHERE id = $1 RETURNING id`, [Number(req.params.id)]);
    if (!rows[0]) throw notFound("Produit");
    res.status(204).end();
  });

  // ---------- Médias ----------
  r.post("/media", requireRole("catalog", "content"), upload.single("file"), async (req, res) => {
    const f = req.file;
    if (!f) throw new HttpError(400, "Fichier manquant (champ « file »)");
    if (!/^image\/(jpeg|png|webp|gif|avif|svg\+xml)$/.test(f.mimetype)) throw new HttpError(415, "Format d'image non pris en charge");
    const { rows } = await db.query(
      `INSERT INTO media (filename, mime, data, alt) VALUES ($1,$2,$3,$4) RETURNING id, filename, mime, alt, created_at`,
      [f.originalname, f.mimetype, f.buffer, String(req.body?.alt ?? "")],
    );
    res.status(201).json({ ...rows[0], url: `/media/${rows[0].id}` });
  });

  r.get("/media", requireRole("catalog", "content"), async (_req, res) => {
    const { rows } = await db.query(`SELECT id, filename, mime, alt, created_at FROM media ORDER BY id DESC LIMIT 200`);
    res.json(rows.map((m) => ({ ...m, url: `/media/${m.id}` })));
  });

  // ---------- Catégories ----------
  r.use(
    "/categories",
    requireRole("catalog"),
    crud(db, {
      table: "categories",
      json: ["name"],
      orderBy: "position, id",
      schema: z.object({
        slug: z.string().trim().min(2).max(80).transform(slugify),
        parent_id: z.number().int().nullable().default(null),
        universe: z.enum(["luxbal", "ofeir"]).default("luxbal"),
        name: z.record(z.string(), z.string()),
        position: z.number().int().default(0),
      }),
    }),
  );

  // ---------- Commandes ----------
  r.get("/orders", requireRole("orders"), async (req, res) => {
    const q = parse(
      z.object({
        status: z.string().optional(),
        payment_status: z.string().optional(),
        q: z.string().optional(),
        page: z.coerce.number().int().min(1).default(1),
      }),
      req.query,
    );
    const where: string[] = [];
    const params: unknown[] = [];
    if (q.status) where.push(`status = $${params.push(q.status)}`);
    if (q.payment_status) where.push(`payment_status = $${params.push(q.payment_status)}`);
    if (q.q) where.push(`(number ILIKE $${params.push(`%${q.q}%`)} OR email ILIKE $${params.length} OR customer->>'name' ILIKE $${params.length})`);
    params.push(50, (q.page - 1) * 50);
    const { rows } = await db.query(
      `SELECT *, count(*) OVER() AS total_count FROM orders ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
       ORDER BY created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params,
    );
    res.json({ items: rows.map(({ total_count: _t, ...o }) => presentOrder(o)), total: Number(rows[0]?.total_count ?? 0), page: q.page });
  });

  r.get("/orders/:id", requireRole("orders"), async (req, res) => {
    const { rows } = await db.query(`SELECT * FROM orders WHERE id::text = $1 OR number = $1`, [req.params.id]);
    if (!rows[0]) throw notFound("Commande");
    res.json(presentOrder(rows[0]));
  });

  r.patch("/orders/:id", requireRole("orders"), async (req, res) => {
    const b = parse(
      z.object({
        status: z.enum(ORDER_STATUSES).optional(),
        payment_status: z.enum(PAYMENT_STATUSES).optional(),
        tracking_number: z.string().max(120).optional(),
        carrier: z.string().max(80).optional(),
        shipping: z.number().nonnegative().optional(),
        internal_notes: z.string().max(5000).optional(),
        notify: z.boolean().default(true),
      }),
      req.body,
    );
    const updated = await db.tx(async (tx) => {
      const { rows } = await tx.query(`SELECT * FROM orders WHERE id = $1 FOR UPDATE`, [Number(req.params.id)]);
      const o = rows[0];
      if (!o) throw notFound("Commande");
      const events: any[] = [];
      const by = req.user!.email;
      const at = new Date().toISOString();
      const wasReleased = o.status === "cancelled" || ["cancelled", "refunded"].includes(o.payment_status);
      const nextStatus = b.status ?? o.status;
      let nextPayment = b.payment_status ?? o.payment_status;
      if (b.status === "cancelled" && !b.payment_status && o.payment_status === "pending") nextPayment = "cancelled";
      const willRelease = nextStatus === "cancelled" || ["cancelled", "refunded"].includes(nextPayment);
      if (!wasReleased && willRelease) await restock(tx, o.items);
      if (wasReleased && !willRelease) throw new HttpError(409, "Une commande annulée ne peut pas être réactivée");
      if (nextPayment === "paid" && o.payment_status !== "paid") await markSold(tx, o.items);
      if (b.status && b.status !== o.status) events.push({ at, by, event: "status", from: o.status, to: b.status });
      if (nextPayment !== o.payment_status) events.push({ at, by, event: "payment", from: o.payment_status, to: nextPayment });
      if (b.tracking_number && b.tracking_number !== o.tracking_number) events.push({ at, by, event: "tracking", to: b.tracking_number });
      const shipping = b.shipping ?? Number(o.shipping);
      const total = Math.round((Number(o.subtotal) + shipping) * 100) / 100;
      const upd = await tx.query(
        `UPDATE orders SET status = $2, payment_status = $3, tracking_number = $4, carrier = $5, shipping = $6, total = $7,
           shipping_to_confirm = CASE WHEN $8 THEN false ELSE shipping_to_confirm END,
           internal_notes = $9, history = history || $10::jsonb, updated_at = now(),
           reserved_until = CASE WHEN $3 IN ('paid','to_verify') THEN NULL ELSE reserved_until END
         WHERE id = $1 RETURNING *`,
        [
          o.id, nextStatus, nextPayment, b.tracking_number ?? o.tracking_number, b.carrier ?? o.carrier, shipping, total,
          b.shipping !== undefined, b.internal_notes ?? o.internal_notes, JSON.stringify(events),
        ],
      );
      return { order: upd.rows[0], prev: o };
    });
    const o = presentOrder(updated.order);
    if (b.notify) {
      if (o.status !== updated.prev.status && ORDER_MAIL[o.status]) {
        await sendMail(o.email, `LUX BAL — Commande ${o.number}`, `${ORDER_MAIL[o.status]}${o.tracking_number ? `\nSuivi : ${o.carrier} ${o.tracking_number}` : ""}`);
      }
      if (o.payment_status === "paid" && updated.prev.payment_status !== "paid") {
        await sendMail(o.email, `LUX BAL — Paiement reçu (${o.number})`, "Nous avons bien reçu votre virement. Votre commande est en préparation.");
      }
    }
    res.json(o);
  });

  // ---------- Devis / demandes ----------
  r.get("/quotes", requireRole("orders"), async (req, res) => {
    const params: unknown[] = [];
    const where: string[] = [];
    if (req.query.status) where.push(`status = $${params.push(String(req.query.status))}`);
    if (req.query.kind) where.push(`kind = $${params.push(String(req.query.kind))}`);
    const { rows } = await db.query(`SELECT * FROM quotes ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY created_at DESC LIMIT 200`, params);
    res.json(rows);
  });

  r.patch("/quotes/:id", requireRole("orders"), async (req, res) => {
    const b = parse(z.object({ status: z.enum(QUOTE_STATUSES).optional(), internal_notes: z.string().max(5000).optional() }), req.body);
    const ev = b.status ? [{ at: new Date().toISOString(), by: req.user!.email, event: "status", to: b.status }] : [];
    const { rows } = await db.query(
      `UPDATE quotes SET status = COALESCE($2, status), internal_notes = COALESCE($3, internal_notes), history = history || $4::jsonb
       WHERE id = $1 RETURNING *`,
      [Number(req.params.id), b.status ?? null, b.internal_notes ?? null, JSON.stringify(ev)],
    );
    if (!rows[0]) throw notFound("Demande");
    res.json(rows[0]);
  });

  // ---------- Contenus ----------
  const i18nJson = z.record(z.string(), z.record(z.string(), z.string()));
  r.use(
    "/pages",
    requireRole("content"),
    crud(db, { table: "pages", pk: "slug", json: ["i18n"], schema: z.object({ slug: z.string().min(2).max(80).transform(slugify), i18n: i18nJson }) }),
  );
  r.use(
    "/banners",
    requireRole("content"),
    crud(db, {
      table: "banners",
      json: ["i18n"],
      orderBy: "position, id",
      schema: z.object({
        placement: z.string().max(40).default("home"),
        i18n: i18nJson,
        link: z.string().max(300).default(""),
        image: z.string().max(500).default(""),
        active: z.boolean().default(true),
        position: z.number().int().default(0),
      }),
    }),
  );
  r.use(
    "/posts",
    requireRole("content"),
    crud(db, {
      table: "posts",
      json: ["i18n"],
      orderBy: "id DESC",
      schema: z.object({
        slug: z.string().min(2).max(120).transform(slugify),
        i18n: i18nJson,
        cover: z.string().max(500).default(""),
        tags: z.array(z.string().max(40)).default([]),
        published: z.boolean().default(false),
        published_at: z.string().datetime().nullable().default(null),
      }),
    }),
  );
  r.use(
    "/faqs",
    requireRole("content"),
    crud(db, {
      table: "faqs",
      json: ["i18n"],
      orderBy: "position, id",
      schema: z.object({ topic: z.string().max(40).default("general"), i18n: i18nJson, position: z.number().int().default(0), active: z.boolean().default(true) }),
    }),
  );

  // ---------- Livraison & devises ----------
  r.use(
    "/shipping-zones",
    requireRole("orders"),
    crud(db, {
      table: "shipping_zones",
      numeric: ["base_rate", "per_kg", "free_over"],
      orderBy: "position, id",
      schema: z.object({
        name: z.string().min(2).max(80),
        countries: z.array(z.string().max(2).transform((s) => s.toUpperCase())).default([]),
        base_rate: z.number().nonnegative().default(0),
        per_kg: z.number().nonnegative().default(0),
        free_over: z.number().nonnegative().nullable().default(null),
        carrier: z.string().max(80).default(""),
        delay: z.string().max(80).default(""),
        to_confirm: z.boolean().default(false),
        active: z.boolean().default(true),
        position: z.number().int().default(0),
      }),
    }),
  );
  r.use(
    "/currencies",
    requireRole("orders"),
    crud(db, {
      table: "currencies",
      pk: "code",
      numeric: ["rate"],
      orderBy: "position, code",
      schema: z.object({
        code: z.string().length(3).transform((s) => s.toUpperCase()),
        symbol: z.string().min(1).max(6),
        rate: z.number().positive(),
        countries: z.array(z.string().length(2).transform((s) => s.toUpperCase())).default([]),
        active: z.boolean().default(true),
        position: z.number().int().default(0),
      }),
    }),
  );

  // ---------- Paramètres ----------
  r.get("/settings", requireRole("content"), async (_req, res) => {
    const { rows } = await db.query(`SELECT key, value FROM settings ORDER BY key`);
    res.json(Object.fromEntries(rows.map((s) => [s.key, s.value])));
  });
  r.put("/settings/:key", requireRole("admin"), async (req, res) => {
    const key = z.string().regex(/^[a-z_]{2,40}$/).parse(req.params.key);
    await db.query(`INSERT INTO settings (key, value) VALUES ($1,$2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [key, JSON.stringify(req.body)]);
    res.json({ key, value: req.body });
  });

  // ---------- Équipe & rôles ----------
  r.get("/users", requireRole("admin"), async (req, res) => {
    const staff = req.query.customers ? `role = 'customer'` : `role <> 'customer'`;
    const { rows } = await db.query(`SELECT id, email, name, phone, role, created_at FROM users WHERE ${staff} ORDER BY id DESC LIMIT 500`);
    res.json(rows);
  });
  r.post("/users", requireRole("admin"), async (req, res) => {
    const b = parse(
      z.object({
        email: z.string().trim().toLowerCase().email(),
        name: z.string().trim().min(2),
        password: z.string().min(10),
        role: z.enum(STAFF_ROLES as [string, ...string[]]),
      }),
      req.body,
    );
    const { rows } = await db.query(
      `INSERT INTO users (email, name, password_hash, role) VALUES ($1,$2,$3,$4) RETURNING id, email, name, role, created_at`,
      [b.email, b.name, await hashPassword(b.password), b.role],
    );
    res.status(201).json(rows[0]);
  });
  r.patch("/users/:id", requireRole("admin"), async (req, res) => {
    const b = parse(z.object({ role: z.enum(["customer", ...STAFF_ROLES] as [string, ...string[]]) }), req.body);
    if (Number(req.params.id) === req.user!.id && b.role !== "admin") throw new HttpError(400, "Vous ne pouvez pas retirer votre propre rôle administrateur");
    const { rows } = await db.query(`UPDATE users SET role = $2 WHERE id = $1 RETURNING id, email, name, role`, [Number(req.params.id), b.role]);
    if (!rows[0]) throw notFound("Utilisateur");
    res.json(rows[0]);
  });

  // ---------- Newsletter ----------
  r.get("/newsletter", requireRole("content"), async (_req, res) => {
    const { rows } = await db.query(`SELECT * FROM newsletter ORDER BY created_at DESC`);
    res.json(rows);
  });

  // ---------- TAJER ----------
  r.get("/tajer", requireRole("catalog"), async (_req, res) => {
    const { rows } = await db.query(`SELECT * FROM sync_logs ORDER BY id DESC LIMIT 50`);
    res.json({ ...tajerStatus(), logs: rows });
  });
  r.post("/tajer/sync", requireRole("catalog"), async (_req, res) => {
    res.json(await syncTajer(db));
  });

  return r;
}
