import { Router } from "express";
import { z } from "zod";
import type { Db } from "../db/index.ts";
import { config } from "../lib/config.ts";
import { HttpError, notFound, parse } from "../lib/http.ts";
import { sendMail } from "../lib/mail.ts";
import { LANGS, makeNumber, numeric, round2 } from "../lib/util.ts";
import { orderSummary, waLink } from "../lib/whatsapp.ts";
import { getSettings, quoteShipping, releaseExpired } from "../services/catalog.ts";

const ORDER_NUMERIC = ["subtotal", "shipping", "total"];
export const presentOrder = (o: Record<string, any>): Record<string, any> => numeric(o, ORDER_NUMERIC);

const customerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(6).max(40),
  address: z.string().trim().min(3).max(300),
  city: z.string().trim().min(1).max(100),
  postal_code: z.string().trim().max(20).default(""),
  country: z.string().trim().length(2).transform((s) => s.toUpperCase()),
});

const checkoutSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  customer: customerSchema,
  items: z
    .array(z.object({ product_id: z.number().int().positive(), qty: z.number().int().min(1).max(50).default(1), size: z.string().max(20).optional() }))
    .min(1)
    .max(50),
  display_currency: z.string().length(3).default("MAD"),
  note: z.string().max(1000).default(""),
  lang: z.enum(LANGS).default("fr"),
  accept_terms: z.literal(true),
});

const shippingQuoteSchema = z.object({
  country: z.string().length(2),
  items: z.array(z.object({ product_id: z.number().int().positive(), qty: z.number().int().min(1).default(1) })).min(1),
});

/** Charge les produits du panier et calcule sous-total et poids (sans verrou). */
async function priceCart(db: Db, items: { product_id: number; qty: number }[]) {
  const ids = items.map((i) => i.product_id);
  const { rows } = await db.query(`SELECT * FROM products WHERE id = ANY($1::int[])`, [ids]);
  const byId = new Map(rows.map((p) => [p.id, p]));
  let subtotal = 0;
  let weight = 0;
  for (const it of items) {
    const p = byId.get(it.product_id);
    if (!p) continue;
    const unit = p.promo_price != null && Number(p.promo_price) < Number(p.price) ? Number(p.promo_price) : Number(p.price);
    subtotal += unit * it.qty;
    weight += Number(p.weight_kg) * it.qty;
  }
  return { subtotal: round2(subtotal), weight };
}

export function ordersRouter(db: Db) {
  const r = Router();

  r.post("/shipping/quote", async (req, res) => {
    const b = parse(shippingQuoteSchema, req.body);
    const { subtotal, weight } = await priceCart(db, b.items);
    res.json({ subtotal, weight_kg: weight, ...(await quoteShipping(db, b.country, weight, subtotal)) });
  });

  /** Validation de commande : réservation atomique des pièces (anti double vente). */
  r.post("/checkout", async (req, res) => {
    const b = parse(checkoutSchema, req.body);
    await releaseExpired(db);
    const settings = await getSettings(db);
    const reservedUntil = new Date(Date.now() + config.reservationHours * 3600_000);

    const order = await db.tx(async (tx) => {
      const lines: any[] = [];
      let subtotal = 0;
      let weight = 0;
      // Ordre déterministe des verrous pour éviter les interblocages
      const sorted = [...b.items].sort((a, c) => a.product_id - c.product_id);
      for (const it of sorted) {
        const { rows } = await tx.query(`SELECT * FROM products WHERE id = $1 FOR UPDATE`, [it.product_id]);
        const p = rows[0];
        if (!p || p.status === "archived") throw new HttpError(409, `Article introuvable`, { product_id: it.product_id });
        if (p.status !== "available" || p.quantity < it.qty) {
          throw new HttpError(409, `« ${p.i18n?.fr?.name ?? p.sku} » n'est plus disponible`, { product_id: p.id, status: p.status });
        }
        if (it.size && p.sizes.length && !p.sizes.includes(it.size)) throw new HttpError(400, `Taille indisponible pour ${p.sku}`);
        const left = p.quantity - it.qty;
        await tx.query(
          `UPDATE products SET quantity = $2, status = CASE WHEN $2 <= 0 THEN 'reserved' ELSE status END,
             reserved_until = CASE WHEN $2 <= 0 THEN $3::timestamptz ELSE reserved_until END, updated_at = now() WHERE id = $1`,
          [p.id, left, reservedUntil.toISOString()],
        );
        const unit = p.promo_price != null && Number(p.promo_price) < Number(p.price) ? Number(p.promo_price) : Number(p.price);
        subtotal += unit * it.qty;
        weight += Number(p.weight_kg) * it.qty;
        lines.push({
          product_id: p.id,
          sku: p.sku,
          slug: p.slug,
          name: p.i18n?.[b.lang]?.name || p.i18n?.fr?.name || p.sku,
          size: it.size ?? null,
          qty: it.qty,
          unit_price: unit,
          image: p.images?.[0] ?? null,
        });
      }
      subtotal = round2(subtotal);
      const ship = await quoteShipping(tx, b.customer.country, weight, subtotal);
      const total = round2(subtotal + ship.cost);
      const number = makeNumber("LB");
      const { rows } = await tx.query(
        `INSERT INTO orders (number, user_id, email, customer, items, subtotal, shipping, shipping_to_confirm, total,
            display_currency, customer_note, lang, reserved_until, carrier, history)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING *`,
        [
          number,
          req.user?.id ?? null,
          b.email,
          JSON.stringify(b.customer),
          JSON.stringify(lines),
          subtotal,
          ship.cost,
          ship.to_confirm,
          total,
          b.display_currency.toUpperCase(),
          b.note,
          b.lang,
          reservedUntil.toISOString(),
          ship.carrier,
          JSON.stringify([{ at: new Date().toISOString(), event: "created" }]),
        ],
      );
      return presentOrder(rows[0]);
    });

    const bank = settings.bank ?? {};
    const wa = settings.contact?.whatsapp ?? "212663616228";
    await sendMail(
      order.email,
      `LUX BAL — Commande ${order.number} reçue`,
      `Merci pour votre commande ${order.number}.\nTotal : ${order.total} MAD${order.shipping_to_confirm ? " (frais de livraison à confirmer)" : ""}.\n\n` +
        `Paiement par virement bancaire :\nTitulaire : ${bank.holder ?? ""}\nBanque : ${bank.bank ?? ""}\nRIB : ${bank.rib ?? ""}\nIBAN : ${bank.iban ?? ""}\nSWIFT : ${bank.swift ?? ""}\n` +
        `Référence à indiquer : ${order.number}\n\nVos pièces sont réservées jusqu'au ${reservedUntil.toLocaleString("fr-FR")}.\n` +
        `Suivi : ${config.siteUrl}/fr/suivi?number=${order.number}`,
    );
    await sendMail(config.mailAdmin, `Nouvelle commande ${order.number}`, `${order.total} MAD — ${order.email}`);
    res.status(201).json({
      order,
      bank,
      whatsapp_url: waLink(wa, orderSummary({ ...order, currency: "MAD" })),
    });
  });

  /** Suivi de commande invité : numéro + e-mail. */
  r.get("/orders/track", async (req, res) => {
    const q = parse(z.object({ number: z.string().trim().min(4), email: z.string().trim().toLowerCase().email() }), req.query);
    const { rows } = await db.query(`SELECT * FROM orders WHERE number = $1 AND lower(email) = $2`, [q.number.toUpperCase(), q.email]);
    if (!rows[0]) throw notFound("Commande");
    const { internal_notes: _n, ...pub } = presentOrder(rows[0]);
    const settings = await getSettings(db);
    res.json({ order: pub, bank: settings.bank ?? {} });
  });

  /** Le client signale avoir effectué le virement (paiement « à vérifier »). */
  r.post("/orders/:number/payment-sent", async (req, res) => {
    const b = parse(z.object({ email: z.string().trim().toLowerCase().email(), reference: z.string().trim().max(120).default("") }), req.body);
    const { rows } = await db.query(
      `UPDATE orders SET payment_status = 'to_verify', payment_reference = $3, updated_at = now(),
         history = history || jsonb_build_array(jsonb_build_object('at', now(), 'event', 'payment_declared'))
       WHERE number = $1 AND lower(email) = $2 AND payment_status = 'pending' RETURNING *`,
      [req.params.number.toUpperCase(), b.email, b.reference],
    );
    if (!rows[0]) throw new HttpError(404, "Commande introuvable ou paiement déjà déclaré");
    await sendMail(config.mailAdmin, `Virement déclaré — ${rows[0].number}`, `Référence : ${b.reference}`);
    res.json({ order: presentOrder(rows[0]) });
  });

  return r;
}
