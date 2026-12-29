import { Router } from "express";
import { z } from "zod";
import type { Db, Row } from "../db/index.ts";
import { requireRole } from "../lib/auth.ts";
import { config } from "../lib/config.ts";
import { HttpError, notFound, parse, parsePartial } from "../lib/http.ts";
import { sendMail } from "../lib/mail.ts";
import { numeric } from "../lib/util.ts";
import { loadPriceContext, priceTiers, publicPrice } from "../services/pricing.ts";
import { loadTaxonomy } from "../services/taxonomy.ts";
import { crud } from "./crud.ts";
import { ACCOUNT_ORDERS } from "./orders.ts";

const PRO_STATUSES = ["none", "pending", "approved", "refused"] as const;

const ruleSchema = z.object({
  user_id: z.number().int().nullable().default(null),
  group_id: z.number().int().nullable().default(null),
  product_id: z.number().int().nullable().default(null),
  category_id: z.number().int().nullable().default(null),
  min_qty: z.number().positive().default(1),
  price: z.number().nonnegative().nullable().default(null),
  discount_percent: z.number().min(0).max(100).nullable().default(null),
  starts_on: z.iso.date().nullable().default(null),
  ends_on: z.iso.date().nullable().default(null),
  active: z.boolean().default(true),
  note: z.string().trim().max(300).default(""),
});
const RULE_NUM = ["min_qty", "price", "discount_percent"];

function checkRule(r: Row) {
  if (r.user_id != null && r.group_id != null) throw new HttpError(400, "Un tarif vise un client ou un groupe, pas les deux");
  if (r.product_id != null && r.category_id != null) throw new HttpError(400, "Un tarif vise un produit ou une catégorie, pas les deux");
  if ((r.price == null) === (r.discount_percent == null)) throw new HttpError(400, "Indiquez soit un prix fixe, soit une remise");
  if (r.price != null && r.product_id == null) throw new HttpError(400, "Un prix fixe s'applique à un produit précis ; pour une catégorie, utilisez une remise");
  if (r.starts_on && r.ends_on && r.starts_on > r.ends_on) throw new HttpError(400, "La date de fin précède la date de début");
}

/** Clients professionnels, groupes et conditions tarifaires : données confidentielles, rôle « commandes » ou admin. */
export function adminProRouter(db: Db) {
  const r = Router();
  const guard = requireRole("orders");

  r.use(
    "/customer-groups",
    guard,
    crud(db, {
      table: "customer_groups",
      numeric: ["discount_percent"],
      orderBy: "position, id",
      schema: z.object({
        name: z.string().trim().min(2).max(80),
        kind: z.enum(["wholesale", "export"]).default("wholesale"),
        discount_percent: z.number().min(0).max(100).default(0),
        note: z.string().trim().max(500).default(""),
        position: z.number().int().default(0),
      }),
    }),
  );

  // ---------- Clients ----------
  const CUSTOMER = `SELECT u.id, u.email, u.name, u.phone, u.pro_status, u.company, u.group_id, u.pro_note, u.created_at, g.name AS group_name,
      (SELECT count(*)::int FROM price_rules r WHERE r.user_id = u.id) AS rules_count,
      (SELECT count(*)::int FROM orders o WHERE ${ACCOUNT_ORDERS}) AS orders_count
    FROM users u LEFT JOIN customer_groups g ON g.id = u.group_id`;
  r.get("/customers", guard, async (req, res) => {
    const q = parse(z.object({ pro_status: z.enum([...PRO_STATUSES, "any"]).optional(), q: z.string().trim().max(100).optional(), page: z.coerce.number().int().min(1).default(1) }), req.query);
    const where = [`u.role = 'customer'`];
    const params: unknown[] = [];
    if (q.pro_status === "any") where.push(`u.pro_status <> 'none'`);
    else if (q.pro_status) where.push(`u.pro_status = $${params.push(q.pro_status)}`);
    if (q.q) where.push(`(u.email ILIKE $${params.push(`%${q.q}%`)} OR u.name ILIKE $${params.length} OR u.company->>'name' ILIKE $${params.length})`);
    const total = await db.query(`SELECT count(*)::int AS n FROM users u WHERE ${where.join(" AND ")}`, params);
    params.push(50, (q.page - 1) * 50);
    const { rows } = await db.query(
      `${CUSTOMER} WHERE ${where.join(" AND ")} ORDER BY (u.pro_status = 'pending') DESC, u.id DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params,
    );
    res.json({ items: rows, total: total.rows[0].n, page: q.page, pages: Math.max(1, Math.ceil(total.rows[0].n / 50)) });
  });
  r.patch("/customers/:id", guard, async (req, res) => {
    const id = Number(req.params.id) || 0;
    const b = parsePartial(
      z.object({ pro_status: z.enum(PRO_STATUSES), group_id: z.number().int().nullable(), pro_note: z.string().max(2000), notify: z.boolean() }),
      req.body,
    );
    const { notify = true, ...data } = b;
    const before = await db.query(`SELECT * FROM users WHERE id = $1 AND role = 'customer'`, [id]);
    const u = before.rows[0];
    if (!u) throw notFound("Client");
    const next = { ...u, ...data };
    await db.query(`UPDATE users SET pro_status = $2, group_id = $3, pro_note = $4 WHERE id = $1`, [id, next.pro_status, next.group_id, next.pro_note]);
    if (notify && next.pro_status !== u.pro_status && next.pro_status === "approved") {
      await sendMail(u.email, "LUX BAL — Compte professionnel validé", `Bonjour ${u.name},\n\nVotre compte professionnel est actif. Connectez-vous pour voir vos tarifs :\n${config.siteUrl}/fr/compte`);
    } else if (notify && next.pro_status !== u.pro_status && next.pro_status === "refused") {
      await sendMail(u.email, "LUX BAL — Demande de compte professionnel", `Bonjour ${u.name},\n\nVotre demande n'a pas pu être acceptée en l'état. Écrivez-nous pour la compléter.`);
    }
    res.json((await db.query(`${CUSTOMER} WHERE u.id = $1`, [id])).rows[0]);
  });

  /** Aperçu « ce que voit ce client » pour un produit : évite les erreurs de tarification. */
  r.get("/customers/:id/price", guard, async (req, res) => {
    const q = parse(z.object({ q: z.string().trim().min(1).max(80) }), req.query);
    const { rows } = await db.query(
      `SELECT u.id, g.id AS gid, g.name, g.kind, g.discount_percent FROM users u LEFT JOIN customer_groups g ON g.id = u.group_id WHERE u.id = $1`,
      [Number(req.params.id) || 0],
    );
    const u = rows[0];
    if (!u) throw notFound("Client");
    const found = await db.query(`SELECT * FROM products WHERE status NOT IN ('archived') AND (sku ILIKE $1 OR i18n->'fr'->>'name' ILIKE $1) ORDER BY id LIMIT 5`, [`%${q.q}%`]);
    const buyer = { id: u.id as number, group: u.gid ? { id: u.gid as number, name: u.name as string, kind: u.kind as string, discount_percent: Number(u.discount_percent) } : null };
    const ctx = await loadPriceContext(db, await loadTaxonomy(db), buyer, found.rows);
    res.json(found.rows.map((p) => ({ id: p.id, sku: p.sku, name: p.i18n?.fr?.name ?? p.sku, sale_unit: p.sale_unit, public_price: publicPrice(p), tiers: priceTiers(ctx, p) })));
  });

  // ---------- Conditions tarifaires ----------
  /** Produits et catégories proposés dans le formulaire de tarif (le rôle « commandes » n'a pas accès au catalogue complet). */
  r.get("/pricing-targets", guard, async (req, res) => {
    const q = parse(z.object({ q: z.string().trim().max(80).default("") }), req.query);
    const [products, tx] = await Promise.all([
      db.query(
        `SELECT id, sku, i18n->'fr'->>'name' AS name, sale_unit, price FROM products
         WHERE status <> 'archived' AND (sku ILIKE $1 OR i18n->'fr'->>'name' ILIKE $1) ORDER BY id DESC LIMIT 20`,
        [`%${q.q}%`],
      ),
      loadTaxonomy(db),
    ]);
    const categories = tx
      .all()
      .filter((c) => !c.link)
      .map((c) => ({ id: c.id, label: tx.trail(c).map((x) => x.name.fr || x.slug).join(" › ") }))
      .sort((a, b) => a.label.localeCompare(b.label, "fr"));
    res.json({ products: products.rows.map((p) => numeric(p, ["price"])), categories });
  });
  const RULES = `SELECT r.*, r.starts_on::text AS starts_on, r.ends_on::text AS ends_on, u.name AS user_name, u.email AS user_email, u.company->>'name' AS company_name, g.name AS group_name,
      p.sku AS product_sku, p.i18n->'fr'->>'name' AS product_name, p.sale_unit, c.path AS category_path
    FROM price_rules r LEFT JOIN users u ON u.id = r.user_id LEFT JOIN customer_groups g ON g.id = r.group_id
    LEFT JOIN products p ON p.id = r.product_id LEFT JOIN categories c ON c.id = r.category_id`;
  const one = async (id: number) => {
    const { rows } = await db.query(`${RULES} WHERE r.id = $1`, [id]);
    if (!rows[0]) throw notFound("Tarif");
    return numeric(rows[0], RULE_NUM);
  };
  r.get("/price-rules", guard, async (_req, res) => {
    const { rows } = await db.query(`${RULES} ORDER BY (r.user_id IS NULL), (r.group_id IS NULL), r.id DESC LIMIT 1000`);
    res.json(rows.map((x) => numeric(x, RULE_NUM)));
  });
  r.post("/price-rules", guard, async (req, res) => {
    const b = parse(ruleSchema, req.body);
    checkRule(b);
    const keys = Object.keys(b);
    const { rows } = await db.query(
      `INSERT INTO price_rules (${keys.join(",")}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(",")}) RETURNING id`,
      keys.map((k) => b[k as keyof typeof b]),
    );
    res.status(201).json(await one(rows[0].id));
  });
  r.patch("/price-rules/:id", guard, async (req, res) => {
    const id = Number(req.params.id) || 0;
    const b = parsePartial(ruleSchema, req.body) as Row;
    checkRule({ ...(await one(id)), ...b });
    const keys = Object.keys(b);
    if (keys.length) await db.query(`UPDATE price_rules SET ${keys.map((k, i) => `${k} = $${i + 2}`).join(", ")} WHERE id = $1`, [id, ...keys.map((k) => b[k])]);
    res.json(await one(id));
  });
  r.delete("/price-rules/:id", guard, async (req, res) => {
    const { rows } = await db.query(`DELETE FROM price_rules WHERE id = $1 RETURNING id`, [Number(req.params.id) || 0]);
    if (!rows[0]) throw notFound("Tarif");
    res.status(204).end();
  });
  r.get("/pricing-priority", guard, async (_req, res) => {
    const { rows } = await db.query(`SELECT value FROM settings WHERE key = 'pricing_priority'`);
    res.json(rows[0]?.value ?? ["contract", "group", "volume"]);
  });

  return r;
}
