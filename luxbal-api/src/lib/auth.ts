import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import type { Queryable } from "../db/index.ts";
import { config } from "./config.ts";
import { HttpError } from "./http.ts";

export type Role = "customer" | "admin" | "catalog" | "orders" | "content";
export const STAFF_ROLES: Role[] = ["admin", "catalog", "orders", "content"];

export interface AuthUser {
  id: number;
  email: string;
  role: Role;
  name: string;
}

/** Ligne de la table users, telle qu'il la faut pour ouvrir une session. */
export type SessionUser = AuthUser & { token_version: number };

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export const hashPassword = (p: string) => bcrypt.hash(p, 10);
export const checkPassword = (p: string, hash: string) => bcrypt.compare(p, hash);

export function signToken(u: SessionUser) {
  return jwt.sign({ sub: u.id, email: u.email, role: u.role, name: u.name, v: u.token_version }, config.jwtSecret, { expiresIn: "7d" });
}

/**
 * Lit le jeton Bearer s'il est présent ; un jeton invalide, expiré ou révoqué donne un visiteur anonyme.
 * Le compte est relu en base : une session fermée (token_version) ou un rôle retiré prend effet aussitôt.
 */
export const readUser = (db: Queryable) => async (req: Request, _res: Response, next: NextFunction) => {
  const h = req.headers.authorization;
  if (!h?.startsWith("Bearer ")) return next();
  let p: jwt.JwtPayload;
  try {
    p = jwt.verify(h.slice(7), config.jwtSecret) as jwt.JwtPayload;
  } catch {
    return next();
  }
  const { rows } = await db.query(`SELECT id, email, role, name, token_version FROM users WHERE id = $1`, [Number(p.sub)]);
  const u = rows[0];
  if (u && u.token_version === (p.v ?? 0)) req.user = { id: u.id, email: u.email, role: u.role, name: u.name };
  next();
};

export function requireUser(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) return next(new HttpError(401, "Connexion requise"));
  next();
}

/** L'administrateur a tous les droits ; les autres rôles sont limités à leur périmètre. */
export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(new HttpError(401, "Connexion requise"));
    if (req.user.role === "admin" || roles.includes(req.user.role)) return next();
    next(new HttpError(403, "Accès refusé pour ce rôle"));
  };
}
