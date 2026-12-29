import { Router } from "express";
import { z } from "zod";
import type { Db, Queryable, Row } from "../db/index.ts";
import { config } from "../lib/config.ts";
import { HttpError, notFound, parse } from "../lib/http.ts";
import { sendMail } from "../lib/mail.ts";
import { LANGS, makeNumber, numeric, round2 } from "../lib/util.ts";
import { orderSummary, waLink } from "../lib/whatsapp.ts";
import { getSettings, quoteShipping, releaseExpired, syncVariants, publicBank } from "../services/catalog.ts";
import { loadBuyer, loadPriceContext, priceTiers, publicPrice, resolvePrice } from "../services/pricing.ts";
import { loadTaxonomy } from "../services/taxonomy.ts";
import { isRetail, lineWeight, quantityError } from "../services/units.ts";

const ORDER_NUMERIC = ["subtotal", "shipping", "total"];
export const presentOrder = (o: Record<string, any>): Record<string, any> => numeric(o, ORDER_NUMERIC);

/**
 * Commandes « o » d'un compte « u » : celles qui lui sont liées et, seulement une fois son e-mail vérifié,
 * celles passées sans compte avec cet e-mail.
 */
export const ACCOUNT_ORDERS = `(o.user_id = u.id OR (o.user_id IS NULL AND u.email_verified_at IS NOT NULL AND lower(o.email) = u.email))`;

const customerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(6).max(40),
  address: z.string().trim().min(3).max(300),
  city: z.string().trim().min(1).max(100),
  postal_code: z.string().trim().max(20).default(""),
  country: z.string().trim().length(2).transform((s) => s.toUpperCase()),
});

const itemSchema = z.object({
  product_id: z.number().int().positive(),
  /** Pièces ou lots (entiers), ou kilogrammes (décimales admises). */
  qty: z.number().positive().max(100_000).default(1),
  size: z.string().max(20).optional(),
  color: z.string().max(40).optional(),
  variant_id: z.number().int().positive().optional(),
});

const checkoutSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  customer: customerSchema,
  items: z.array(itemSchema).min(1).max(50),
  display_currency: z.string().length(3).default("MAD"),
  note: z.string().max(1000).default(""),
  lang: z.enum(LANGS).default("fr"),
  accept_terms: z.literal(true),
});

const cartItems = z.array(z.object({ product_id: z.number().int().positive(), qty: z.number().positive().max(100_000).default(1) })).max(60);
const shippingQuoteSchema = z.object({ country: z.string().length(2), items: cartItems.min(1) });

/** Plafond par article pour un achat public, afin d'éviter qu'un visiteur immobilise tout le stock. */
const PUBLIC_MAX_QTY = 50;

/** Quantité totale par produit : les paliers s'appliquent toutes tailles confondues. */
function totals(items: { product_id: number; qty: number }[]) {
  const m = new Map<number, number>();
  for (const i of items) m.set(i.product_id, (m.get(i.product_id) ?? 0) + i.qty);
  return m;
}

/** Contexte de prix de l'acheteur : le statut professionnel est relu en base, jamais dans le jeton. */
async function pricing(q: Queryable, userId: number | undefined, products: Row[]) {
  const [buyer, tx] = await Promise.all([loadBuyer(q, userId), loadTaxonomy(q)]);
  return loadPriceContext(q, tx, buyer, products);
}

/** Sous-total et poids du panier au tarif de l'acheteur (sans verrou). */
async function priceCart(db: Db, items: { product_id: number; qty: number }[], userId?: number) {
  const { rows } = await db.query(`SELECT * FROM products WHERE id = ANY($1::int[])`, [items.map((i) => i.product_id)]);
  const byId = new Map(rows.map((p) => [p.id, p]));
  const ctx = await pricing(db, userId, rows);
  let subtotal = 0;
  let weight = 0;
  for (const [id, qty] of totals(items)) {
    const p = byId.get(id);
    if (!p) continue;
    subtotal += round2((resolvePrice(ctx, p, qty).unit_price ?? 0) * qty);
    weight += lineWeight(p, qty);
  }
  return { subtotal: round2(subtotal), weight: Math.round(weight * 1000) / 1000 };
}

export function ordersRouter(db: Db) {
  const r = Router();

  /**
   * Prix applicables au visiteur. Un visiteur ou un compte non validé ne reçoit que le prix public ;
   * un professionnel validé reçoit son tarif et ses paliers.
   */
  r.post("/pricing", async (req, res) => {
    const b = parse(z.object({ items: cartItems }), req.body);
    res.setHeader("Cache-Control", "private, no-store");
    const { rows } = await db.query(`SELECT * FROM products WHERE id = ANY($1::int[]) AND status NOT IN ('archived','draft')`, [b.items.map((i) => i.product_id)]);
    const ctx = await pricing(db, req.user?.id, rows);
    const byId = new Map(rows.map((p) => [p.id, p]));
    res.json({
      pro: !!ctx.buyer,
      items: [...totals(b.items)].flatMap(([id, qty]) => {
        const p = byId.get(id);
        if (!p) return [];
        const r = resolvePrice(ctx, p, qty);
        return [
          {
            product_id: id,
            qty,
            unit_price: r.unit_price,
            source: r.source,
            public_price: publicPrice(p),
            tiers: priceTiers(ctx, p),
            sale_unit: p.sale_unit,
            moq: Number(p.moq),
            qty_step: Number(p.qty_step),
            stock: p.status === "available" ? Number(p.quantity) : 0,
            orderable: p.status === "available" && r.unit_price != null && (!!ctx.buyer || isRetail(p)),
          },
        ];
      }),
    });
  });

  r.post("/shipping/quote", async (req, res) => {
    const b = parse(shippingQuoteSchema, req.body);
    const { subtotal, weight } = await priceCart(db, b.items, req.user?.id);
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
      const wanted = totals(b.items);
      // Ordre déterministe des verrous pour éviter les interblocages
      const { rows: products } = await tx.query(`SELECT * FROM products WHERE id = ANY($1::int[]) ORDER BY id FOR UPDATE`, [[...wanted.keys()]]);
      const byId = new Map(products.map((p) => [p.id, p]));
      const ctx = await pricing(tx, req.user?.id, products);

      for (const [id, qty] of wanted) {
        const p = byId.get(id);
        if (!p || p.status === "archived" || p.status === "draft") throw new HttpError(409, `Article introuvable`, { product_id: id });
        const name = `« ${p.i18n?.fr?.name ?? p.sku} »`;
        const why = (status: number, message: string) => new HttpError(status, `${name} : ${message}`, { product_id: id, status: p.status });
        if (p.status !== "available" || Number(p.quantity) < qty) throw new HttpError(409, `${name} n'est plus disponible dans cette quantité`, { product_id: id, status: p.status });
        if (!ctx.buyer && !isRetail(p)) throw why(403, "offre réservée aux comptes professionnels validés");
        if (!ctx.buyer && qty > PUBLIC_MAX_QTY) throw why(400, `maximum ${PUBLIC_MAX_QTY} par commande, demandez un devis au-delà`);
        const invalid = quantityError(p, qty);
        if (invalid) throw why(400, invalid);
        const { unit_price, source } = resolvePrice(ctx, p, qty);
        if (unit_price == null) throw why(400, "prix sur devis");

        const { rows: variants } = await tx.query(`SELECT * FROM product_variants WHERE product_id = $1 ORDER BY position, id FOR UPDATE`, [id]);
        for (const it of b.items.filter((i) => i.product_id === id)) {
          let variant: Row | undefined;
          if (variants.length) {
            variant = it.variant_id
              ? variants.find((v) => v.id === it.variant_id)
              : variants.find((v) => v.size === (it.size ?? "") && (!it.color || v.color === it.color) && Number(v.quantity) >= it.qty);
            if (!variant) throw why(400, "choisissez une taille ou une couleur disponible");
            if (Number(variant.quantity) < it.qty) throw why(409, `${[variant.size, variant.color].filter(Boolean).join(" ")} n'est plus disponible dans cette quantité`);
            variant.quantity = Number(variant.quantity) - it.qty;
            await tx.query(`UPDATE product_variants SET quantity = $2 WHERE id = $1`, [variant.id, variant.quantity]);
          } else {
            if (it.size && p.sizes.length && !p.sizes.includes(it.size)) throw new HttpError(400, `Taille indisponible pour ${p.sku}`);
            if (it.color && p.colors.length && !p.colors.includes(it.color)) throw new HttpError(400, `Couleur indisponible pour ${p.sku}`);
          }
          if (p.sale_unit !== "kg" && !Number.isInteger(it.qty)) throw why(400, "la quantité doit être un nombre entier");
          lines.push({
            product_id: id,
            variant_id: variant?.id ?? null,
            sku: variant?.sku || p.sku,
            slug: p.slug,
            name: p.i18n?.[b.lang]?.name || p.i18n?.fr?.name || p.sku,
            size: variant?.size || it.size || null,
            color: variant?.color || it.color || null,
            qty: it.qty,
            unit: p.sale_unit,
            unit_price,
            price_source: source,
            image: p.images?.[0] ?? null,
          });
        }
        await tx.query(
          `UPDATE products SET quantity = quantity - $2::numeric, status = CASE WHEN quantity - $2::numeric <= 0 THEN 'reserved' ELSE status END,
             reserved_until = CASE WHEN quantity - $2::numeric <= 0 THEN $3::timestamptz ELSE reserved_until END, updated_at = now() WHERE id = $1`,
          [id, qty, reservedUntil.toISOString()],
        );
        if (variants.length) await syncVariants(tx, id);
        subtotal += round2(unit_price * qty);
        weight += lineWeight(p, qty);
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

    const bank = publicBank(settings.bank);
    const hasBank = Object.keys(bank).length > 0;
    const wa = settings.contact?.whatsapp ?? "212663616228";
    await sendMail(
      order.email,
      `LUX BAL — Commande ${order.number} reçue`,
      `Merci pour votre commande ${order.number}.\nTotal : ${order.total} MAD${order.shipping_to_confirm ? " (frais de livraison à confirmer)" : ""}.\n\n` +
        `Paiement par virement bancaire :\n${
          hasBank
            ? [["Titulaire", bank.holder], ["Banque", bank.bank], ["RIB", bank.rib], ["IBAN", bank.iban], ["SWIFT", bank.swift]].filter(([, v]) => v).map(([k, v]) => `${k} : ${v}`).join("\n")
            : `Nos coordonnées bancaires vous seront envoyées sur WhatsApp. Pour les recevoir plus vite, écrivez-nous : https://wa.me/${wa}`
        }\n` +
        `Référence à indiquer : ${order.number}\n\nVos pièces sont réservées jusqu'au ${reservedUntil.toLocaleString("fr-FR")}.\n` +
        `Suivi : ${config.siteUrl}/fr/suivi?number=${order.number}`,
    );
    await sendMail(config.mailAdmin, `Nouvelle commande ${order.number}`, `${order.total} MAD — ${order.email}${hasBank ? "" : `\n\nÀ faire : envoyer vos coordonnées bancaires au client sur WhatsApp (${order.customer.phone}). Le RIB n'est pas rempli dans Paramètres.`}`);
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
    res.json({ order: pub, bank: publicBank(settings.bank) });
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
