import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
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

export function signToken(u: AuthUser) {
  return jwt.sign({ sub: u.id, email: u.email, role: u.role, name: u.name }, config.jwtSecret, { expiresIn: "7d" });
}

/** Lit le jeton Bearer s'il est présent (n'échoue jamais). */
export function readUser(req: Request, _res: Response, next: NextFunction) {
  const h = req.headers.authorization;
  if (h?.startsWith("Bearer ")) {
    try {
      const p = jwt.verify(h.slice(7), config.jwtSecret) as jwt.JwtPayload;
      req.user = { id: Number(p.sub), email: p.email, role: p.role, name: p.name ?? "" };
    } catch {
      /* jeton invalide ou expiré : visiteur anonyme */
    }
  }
  next();
}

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
