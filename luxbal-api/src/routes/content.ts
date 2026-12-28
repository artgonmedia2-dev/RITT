import { Router } from "express";
import { z } from "zod";
import type { Db } from "../db/index.ts";
import { config } from "../lib/config.ts";
import { HttpError, notFound, parse } from "../lib/http.ts";
import { sendMail } from "../lib/mail.ts";
import { LANGS, makeNumber, numeric } from "../lib/util.ts";
import { quoteSummary, waLink } from "../lib/whatsapp.ts";
import { getSettings, publicBank } from "../services/catalog.ts";
import { categoryCounts, loadTaxonomy } from "../services/taxonomy.ts";

const langOf = (v: unknown) => ((LANGS as readonly string[]).includes(String(v)) ? String(v) : "fr");
/** Résout un objet i18n {fr,en,ar} vers la langue demandée (repli fr). */
export const pick = (i18n: any, lang: string) => ({ ...(i18n?.fr ?? {}), ...(i18n?.[lang] ?? {}) });

export const quoteSchema = z.object({
  kind: z.enum(["wholesale", "export", "ofeir", "contact"]).default("wholesale"),
  name: z.string().trim().min(2).max(120),
  company: z.string().trim().max(160).default(""),
  phone: z.string().trim().min(6).max(40),
  email: z.union([z.literal(""), z.string().trim().toLowerCase().email()]).default(""),
  country: z.string().trim().max(80).default(""),
  city: z.string().trim().max(80).default(""),
  goods_type: z.string().trim().max(120).default(""),
  category: z.string().trim().max(120).default(""),
  quantity: z.string().trim().max(120).default(""),
  frequency: z.string().trim().max(80).default(""),
  contact_mode: z.enum(["whatsapp", "phone", "email"]).default("whatsapp"),
  comment: z.string().trim().max(3000).default(""),
  destination_country: z.string().trim().max(80).default(""),
  sale_mode: z.enum(["", "piece", "kg", "lot", "mixed"]).default(""),
  /** Demande portant sur un ou plusieurs produits du catalogue. */
  items: z
    .array(z.object({ product_id: z.number().int().positive(), qty: z.number().positive().max(1_000_000), size: z.string().max(20).default(""), color: z.string().max(40).default("") }))
    .max(60)
    .default([]),
  // Pot de miel anti-spam : doit rester vide
  website: z.string().max(0).optional(),
});

export function contentRouter(db: Db) {
  const r = Router();

  r.get("/settings", async (_req, res) => {
    const { pricing_priority: _private, ...s } = await getSettings(db);
    res.json({ ...s, bank: publicBank(s.bank), wholesale_min_kg: s.wholesale_min_kg ?? config.wholesaleMinKg });
  });

  r.get("/pages/:slug", async (req, res) => {
    const { rows } = await db.query(`SELECT * FROM pages WHERE slug = $1`, [req.params.slug]);
    if (!rows[0]) throw notFound("Page");
    res.json({ slug: rows[0].slug, ...pick(rows[0].i18n, langOf(req.query.lang)), updated_at: rows[0].updated_at });
  });

  r.get("/banners", async (req, res) => {
    const lang = langOf(req.query.lang);
    const { rows } = await db.query(
      `SELECT * FROM banners WHERE active AND ($1::text IS NULL OR placement = $1) ORDER BY position, id`,
      [req.query.placement ? String(req.query.placement) : null],
    );
    res.json(rows.map((b) => ({ id: b.id, placement: b.placement, link: b.link, image: b.image, ...pick(b.i18n, lang) })));
  });

  r.get("/posts", async (req, res) => {
    const lang = langOf(req.query.lang);
    const { rows } = await db.query(`SELECT * FROM posts WHERE published ORDER BY published_at DESC NULLS LAST, id DESC LIMIT 100`);
    res.json(rows.map((p) => {
      const t = pick(p.i18n, lang);
      return { id: p.id, slug: p.slug, cover: p.cover, tags: p.tags, published_at: p.published_at, title: t.title, excerpt: t.excerpt };
    }));
  });

  r.get("/posts/:slug", async (req, res) => {
    const { rows } = await db.query(`SELECT * FROM posts WHERE slug = $1 AND published`, [req.params.slug]);
    if (!rows[0]) throw notFound("Article");
    const p = rows[0];
    res.json({ id: p.id, slug: p.slug, cover: p.cover, tags: p.tags, published_at: p.published_at, ...pick(p.i18n, langOf(req.query.lang)) });
  });

  r.get("/faqs", async (req, res) => {
    const lang = langOf(req.query.lang);
    const { rows } = await db.query(
      `SELECT * FROM faqs WHERE active AND ($1::text IS NULL OR topic = $1) ORDER BY position, id`,
      [req.query.topic ? String(req.query.topic) : null],
    );
    res.json(rows.map((f) => ({ id: f.id, topic: f.topic, ...pick(f.i18n, lang) })));
  });

  r.get("/shipping-zones", async (_req, res) => {
    const { rows } = await db.query(`SELECT * FROM shipping_zones WHERE active ORDER BY position, id`);
    res.json(rows.map((z) => numeric(z, ["base_rate", "per_kg", "free_over"])));
  });

  r.get("/currencies", async (req, res) => {
    const { rows } = await db.query(`SELECT * FROM currencies WHERE active ORDER BY position, code`);
    const list = rows.map((c) => numeric(c, ["rate"]));
    const country = String(req.query.country ?? "").toUpperCase();
    const suggested = country ? (list.find((c) => c.countries.includes(country))?.code ?? "MAD") : null;
    res.json({ base: "MAD", currencies: list, suggested, disclaimer: "Montants convertis à titre indicatif. Le paiement est effectué en MAD." });
  });

  r.post("/quotes", async (req, res) => {
    const b = parse(quoteSchema, req.body);
    const { website: _hp, ...data } = b;
    if (data.kind === "export" && data.items.length && !data.destination_country) throw new HttpError(400, "Indiquez le pays de destination");
    // Nom, référence et unité viennent du catalogue, pas du navigateur
    const known = await db.query(`SELECT id, sku, i18n, sale_unit FROM products WHERE id = ANY($1::int[]) AND status NOT IN ('archived','draft')`, [data.items.map((i) => i.product_id)]);
    const items = data.items.flatMap((i) => {
      const p = known.rows.find((x) => x.id === i.product_id);
      return p ? [{ product_id: p.id, sku: p.sku, name: p.i18n?.fr?.name ?? p.sku, unit: p.sale_unit, qty: i.qty, size: i.size, color: i.color, offer_price: null }] : [];
    });
    if (data.items.length && !items.length) throw new HttpError(409, "Ces produits ne sont plus disponibles");
    const units = new Set(items.map((i) => i.unit));
    const saleMode = data.sale_mode || (units.size > 1 ? "mixed" : (items[0]?.unit ?? ""));
    const number = makeNumber("DV");
    const { rows } = await db.query(
      `INSERT INTO quotes (number, kind, name, company, phone, email, country, city, goods_type, category, quantity, frequency, contact_mode, comment, history,
         user_id, items, destination_country, sale_mode)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19) RETURNING *`,
      [
        number, data.kind, data.name, data.company, data.phone, data.email, data.country, data.city,
        data.goods_type, data.category, data.quantity, data.frequency, data.contact_mode, data.comment,
        JSON.stringify([{ at: new Date().toISOString(), event: "received" }]),
        req.user?.id ?? null, JSON.stringify(items), data.destination_country, saleMode,
      ],
    );
    const q = rows[0];
    const s = await getSettings(db);
    await sendMail(config.mailAdmin, `Nouvelle demande ${q.number} (${q.kind})`, quoteSummary(q));
    if (q.email) await sendMail(q.email, `LUX BAL — Demande ${q.number} reçue`, `Merci ${q.name}, nous revenons vers vous rapidement.\n\n${quoteSummary(q)}`);
    res.status(201).json({ quote: { id: q.id, number: q.number, status: q.status }, whatsapp_url: waLink(s.contact?.whatsapp ?? "212663616228", quoteSummary(q)) });
  });

  r.post("/newsletter", async (req, res) => {
    const b = parse(z.object({ email: z.string().trim().toLowerCase().email(), lang: z.enum(LANGS).default("fr") }), req.body);
    await db.query(`INSERT INTO newsletter (email, lang) VALUES ($1,$2) ON CONFLICT (email) DO NOTHING`, [b.email, b.lang]);
    res.status(201).json({ ok: true });
  });

  /** Données pour le sitemap du site. */
  r.get("/sitemap", async (_req, res) => {
    const tx = await loadTaxonomy(db);
    const [products, posts, collections, counts] = await Promise.all([
      db.query(`SELECT slug, universe, updated_at FROM products WHERE status IN ('available','reserved','sold') ORDER BY id`),
      db.query(`SELECT slug, published_at AS updated_at FROM posts WHERE published`),
      db.query(
        `SELECT slug, updated_at FROM collections c WHERE active AND EXISTS (SELECT 1 FROM product_collections pc JOIN products p ON p.id = pc.product_id
           WHERE pc.collection_id = c.id AND p.status IN ('available','reserved') AND 'retail' = ANY(p.channels)) ORDER BY position`,
      ),
      categoryCounts(db, tx),
    ]);
    // Seules les catégories visibles et non vides sont proposées aux moteurs de recherche
    const categories = tx
      .all()
      .filter((c) => !c.link && tx.isVisible(c) && (counts.get(c.id) ?? 0) > 0)
      .map((c) => ({ path: c.path, universe: c.universe, updated_at: (c as unknown as { updated_at: string }).updated_at }));
    res.json({ products: products.rows, posts: posts.rows, categories, collections: collections.rows });
  });

  return r;
}
