import { Router } from "express";
import { z } from "zod";
import type { Db } from "../db/index.ts";
import { checkPassword, hashPassword, requireUser, signToken, type SessionUser } from "../lib/auth.ts";
import { config } from "../lib/config.ts";
import { HttpError, parse } from "../lib/http.ts";
import { sendMail } from "../lib/mail.ts";
import { token } from "../lib/util.ts";
import { presentOrder } from "./orders.ts";

const email = z.string().trim().toLowerCase().email();
const password = z.string().min(8).max(200);

const publicUser = (u: Record<string, any>) => ({
  id: u.id,
  email: u.email,
  name: u.name,
  phone: u.phone,
  role: u.role,
  addresses: u.addresses,
  pro_status: u.pro_status,
  company: u.company ?? {},
  group_name: u.pro_status === "approved" ? (u.group_name ?? null) : null,
  created_at: u.created_at,
});

const companySchema = z.object({
  name: z.string().trim().min(2).max(160),
  tax_id: z.string().trim().max(60).default(""),
  activity: z.string().trim().max(120).default(""),
  country: z.string().trim().max(80).default(""),
  city: z.string().trim().max(80).default(""),
  message: z.string().trim().max(1000).default(""),
});

export function accountRouter(db: Db) {
  const r = Router();
  const loadUser = async (id: number) => {
    const { rows } = await db.query(`SELECT u.*, g.name AS group_name FROM users u LEFT JOIN customer_groups g ON g.id = u.group_id WHERE u.id = $1`, [id]);
    if (!rows[0]) throw new HttpError(401, "Compte introuvable");
    return rows[0];
  };
  const notifyPro = (u: Record<string, any>, c: z.infer<typeof companySchema>) =>
    sendMail(
      config.mailAdmin,
      `Demande de compte professionnel — ${c.name}`,
      `${u.name} (${u.email}, ${u.phone})\nSociété : ${c.name}\nICE / n° fiscal : ${c.tax_id}\nActivité : ${c.activity}\n${c.city} ${c.country}\n${c.message}\n\nÀ valider : ${config.siteUrl}/admin/clients-pro`,
    );

  r.post("/auth/register", async (req, res) => {
    const b = parse(z.object({ email, password, name: z.string().trim().min(2).max(120), phone: z.string().trim().max(40).default(""), company: companySchema.optional() }), req.body);
    const exists = await db.query(`SELECT 1 FROM users WHERE email = $1`, [b.email]);
    if (exists.rows[0]) throw new HttpError(409, "Un compte existe déjà avec cet e-mail");
    const { rows } = await db.query(
      `INSERT INTO users (email, password_hash, name, phone, pro_status, company) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [b.email, await hashPassword(b.password), b.name, b.phone, b.company ? "pending" : "none", JSON.stringify(b.company ?? {})],
    );
    if (b.company) await notifyPro(rows[0], b.company);
    // Les commandes passées sans compte ne sont pas rattachées ici : rien ne prouve encore que l'e-mail
    // appartient à cette personne. Elle les ajoute avec leur numéro (POST /me/orders/link).
    const u = rows[0];
    res.status(201).json({ token: signToken(u as SessionUser), user: publicUser(u) });
  });

  r.post("/auth/login", async (req, res) => {
    const b = parse(z.object({ email, password: z.string().min(1) }), req.body);
    const { rows } = await db.query(`SELECT * FROM users WHERE email = $1`, [b.email]);
    const u = rows[0];
    if (!u || !(await checkPassword(b.password, u.password_hash))) throw new HttpError(401, "E-mail ou mot de passe incorrect");
    res.json({ token: signToken(u as SessionUser), user: publicUser(await loadUser(u.id)) });
  });

  r.post("/auth/forgot", async (req, res) => {
    const b = parse(z.object({ email, lang: z.string().default("fr") }), req.body);
    const t = token();
    const { rows } = await db.query(
      `UPDATE users SET reset_token = $2, reset_expires = now() + interval '1 hour' WHERE email = $1 RETURNING email`,
      [b.email, t],
    );
    if (rows[0]) {
      await sendMail(
        b.email,
        "LUX BAL — Réinitialisation du mot de passe",
        `Pour choisir un nouveau mot de passe (lien valable 1 heure) :\n${config.siteUrl}/${b.lang}/compte/reinitialiser?token=${t}`,
      );
    }
    // Réponse identique que le compte existe ou non
    res.json({ ok: true });
  });

  r.post("/auth/reset", async (req, res) => {
    const b = parse(z.object({ token: z.string().min(10), password }), req.body);
    const { rows } = await db.query(
      // token_version : ferme les sessions déjà ouvertes, y compris celles d'une personne qui aurait
      // créé le compte avec l'e-mail d'une autre
      `UPDATE users SET password_hash = $2, reset_token = NULL, reset_expires = NULL, token_version = token_version + 1
       WHERE reset_token = $1 AND reset_expires > now() RETURNING id`,
      [b.token, await hashPassword(b.password)],
    );
    if (!rows[0]) throw new HttpError(400, "Lien invalide ou expiré");
    res.json({ ok: true });
  });

  r.get("/me", requireUser, async (req, res) => {
    res.json({ user: publicUser(await loadUser(req.user!.id)) });
  });

  /** Demande de compte professionnel : les tarifs ne s'ouvrent qu'après validation par l'équipe. */
  r.post("/me/pro", requireUser, async (req, res) => {
    const b = parse(companySchema.extend({ phone: z.string().trim().min(6).max(40).optional() }), req.body);
    const u = await loadUser(req.user!.id);
    if (u.pro_status === "approved") throw new HttpError(409, "Votre compte professionnel est déjà validé");
    const { phone, ...company } = b;
    await db.query(`UPDATE users SET pro_status = 'pending', company = $2, phone = COALESCE($3, phone) WHERE id = $1`, [u.id, JSON.stringify(company), phone ?? null]);
    const fresh = await loadUser(u.id);
    await notifyPro(fresh, company);
    res.json({ user: publicUser(fresh) });
  });

  // Uniquement les demandes faites en étant connecté : une offre chiffrée est confidentielle
  const clientQuote = ({ internal_notes: _n, history: _h, user_id: _u, ...q }: Record<string, any>) => ({
    ...q,
    items: q.status === "received" || q.status === "in_progress" ? q.items.map(({ offer_price: _p, ...i }: Record<string, any>) => i) : q.items,
    offer_note: q.status === "received" || q.status === "in_progress" ? "" : q.offer_note,
  });
  r.get("/me/quotes", requireUser, async (req, res) => {
    const { rows } = await db.query(`SELECT * FROM quotes WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100`, [req.user!.id]);
    res.json(rows.map(clientQuote));
  });
  r.post("/me/quotes/:id/answer", requireUser, async (req, res) => {
    const b = parse(z.object({ accept: z.boolean() }), req.body);
    const status = b.accept ? "accepted" : "refused";
    const { rows } = await db.query(
      `UPDATE quotes SET status = $3, history = history || jsonb_build_array(jsonb_build_object('at', now(), 'event', 'client_answer', 'to', $3::text))
       WHERE id = $1 AND user_id = $2 AND status = 'sent' RETURNING *`,
      [Number(req.params.id) || 0, req.user!.id, status],
    );
    if (!rows[0]) throw new HttpError(409, "Cette offre n'attend pas de réponse");
    await sendMail(config.mailAdmin, `Devis ${rows[0].number} ${b.accept ? "accepté" : "refusé"}`, `${rows[0].name} — ${rows[0].phone}`);
    res.json(clientQuote(rows[0]));
  });

  r.patch("/me", requireUser, async (req, res) => {
    const b = parse(
      z.object({
        name: z.string().trim().min(2).max(120).optional(),
        phone: z.string().trim().max(40).optional(),
        addresses: z
          .array(
            z.object({
              label: z.string().max(40).default(""),
              address: z.string().max(300),
              city: z.string().max(100),
              postal_code: z.string().max(20).default(""),
              country: z.string().length(2),
            }),
          )
          .max(10)
          .optional(),
        current_password: z.string().optional(),
        new_password: password.optional(),
      }),
      req.body,
    );
    const { rows } = await db.query(`SELECT * FROM users WHERE id = $1`, [req.user!.id]);
    const u = rows[0];
    let hash = u.password_hash;
    if (b.new_password) {
      if (!b.current_password || !(await checkPassword(b.current_password, u.password_hash))) throw new HttpError(400, "Mot de passe actuel incorrect");
      hash = await hashPassword(b.new_password);
    }
    const upd = await db.query(
      `UPDATE users SET name = $2, phone = $3, addresses = $4, password_hash = $5 WHERE id = $1 RETURNING *`,
      [u.id, b.name ?? u.name, b.phone ?? u.phone, JSON.stringify(b.addresses ?? u.addresses), hash],
    );
    res.json({ user: publicUser(await loadUser(upd.rows[0].id)) });
  });

  const clientOrder = (o: Record<string, any>) => {
    const { internal_notes: _n, ...pub } = presentOrder(o);
    return pub;
  };
  // Uniquement les commandes liées au compte : l'e-mail d'un compte n'est pas vérifié
  r.get("/me/orders", requireUser, async (req, res) => {
    const { rows } = await db.query(`SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC`, [req.user!.id]);
    res.json(rows.map(clientOrder));
  });
  /** Ajoute au compte une commande passée sans compte : même preuve que le suivi (numéro + e-mail de la commande). */
  r.post("/me/orders/link", requireUser, async (req, res) => {
    const b = parse(z.object({ number: z.string().trim().min(4).max(40) }), req.body);
    const { rows } = await db.query(
      `UPDATE orders SET user_id = $1 WHERE number = $2 AND lower(email) = $3 AND (user_id IS NULL OR user_id = $1) RETURNING *`,
      [req.user!.id, b.number.toUpperCase(), req.user!.email.toLowerCase()],
    );
    // Même réponse si la commande n'existe pas ou si elle est au nom d'un autre e-mail
    if (!rows[0]) throw new HttpError(404, "Commande introuvable avec ce numéro et l'e-mail de votre compte");
    res.json({ order: clientOrder(rows[0]) });
  });

  return r;
}
