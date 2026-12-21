import { Router } from "express";
import { z } from "zod";
import type { Db } from "../db/index.ts";
import { checkPassword, hashPassword, requireUser, signToken, type AuthUser } from "../lib/auth.ts";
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
  created_at: u.created_at,
});

export function accountRouter(db: Db) {
  const r = Router();

  r.post("/auth/register", async (req, res) => {
    const b = parse(z.object({ email, password, name: z.string().trim().min(2).max(120), phone: z.string().trim().max(40).default("") }), req.body);
    const exists = await db.query(`SELECT 1 FROM users WHERE email = $1`, [b.email]);
    if (exists.rows[0]) throw new HttpError(409, "Un compte existe déjà avec cet e-mail");
    const { rows } = await db.query(
      `INSERT INTO users (email, password_hash, name, phone) VALUES ($1,$2,$3,$4) RETURNING *`,
      [b.email, await hashPassword(b.password), b.name, b.phone],
    );
    // Rattache les commandes passées en invité avec cet e-mail
    await db.query(`UPDATE orders SET user_id = $1 WHERE user_id IS NULL AND lower(email) = $2`, [rows[0].id, b.email]);
    const u = rows[0];
    res.status(201).json({ token: signToken(u as AuthUser), user: publicUser(u) });
  });

  r.post("/auth/login", async (req, res) => {
    const b = parse(z.object({ email, password: z.string().min(1) }), req.body);
    const { rows } = await db.query(`SELECT * FROM users WHERE email = $1`, [b.email]);
    const u = rows[0];
    if (!u || !(await checkPassword(b.password, u.password_hash))) throw new HttpError(401, "E-mail ou mot de passe incorrect");
    res.json({ token: signToken(u as AuthUser), user: publicUser(u) });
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
      `UPDATE users SET password_hash = $2, reset_token = NULL, reset_expires = NULL
       WHERE reset_token = $1 AND reset_expires > now() RETURNING id`,
      [b.token, await hashPassword(b.password)],
    );
    if (!rows[0]) throw new HttpError(400, "Lien invalide ou expiré");
    res.json({ ok: true });
  });

  r.get("/me", requireUser, async (req, res) => {
    const { rows } = await db.query(`SELECT * FROM users WHERE id = $1`, [req.user!.id]);
    if (!rows[0]) throw new HttpError(401, "Compte introuvable");
    res.json({ user: publicUser(rows[0]) });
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
    res.json({ user: publicUser(upd.rows[0]) });
  });

  r.get("/me/orders", requireUser, async (req, res) => {
    const { rows } = await db.query(
      `SELECT * FROM orders WHERE user_id = $1 OR lower(email) = $2 ORDER BY created_at DESC`,
      [req.user!.id, req.user!.email.toLowerCase()],
    );
    res.json(rows.map((o) => {
      const { internal_notes: _n, ...pub } = presentOrder(o);
      return pub;
    }));
  });

  return r;
}
