import type { NextFunction, Request, Response } from "express";
import { ZodError, type z, type ZodObject, type ZodRawShape, type ZodType } from "zod";

export class HttpError extends Error {
  constructor(public status: number, message: string, public details?: unknown) {
    super(message);
  }
}

export const notFound = (what = "Ressource") => new HttpError(404, `${what} introuvable`);

/** Valide req.body / req.query avec un schéma zod. */
export function parse<T>(schema: ZodType<T>, data: unknown): T {
  const r = schema.safeParse(data);
  if (!r.success) throw new HttpError(400, "Données invalides", r.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })));
  return r.data;
}

/**
 * Modification partielle : seuls les champs réellement envoyés sont gardés. Zod remplit les valeurs
 * par défaut même en `.partial()`, ce qui écraserait sinon les champs absents de la requête.
 */
export function parsePartial<S extends ZodRawShape>(schema: ZodObject<S>, data: unknown) {
  const b = parse(schema.partial(), data) as Partial<z.infer<ZodObject<S>>>;
  return Object.fromEntries(Object.entries(b).filter(([k, v]) => v !== undefined && k in ((data as object) ?? {}))) as typeof b;
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message, details: err.details });
    return;
  }
  if (err instanceof ZodError) {
    res.status(400).json({ error: "Données invalides", details: err.issues });
    return;
  }
  const e = err as { type?: string; code?: string; status?: number; message?: string };
  if (e?.type === "entity.parse.failed") {
    res.status(400).json({ error: "JSON invalide" });
    return;
  }
  if (e?.code === "23505") {
    res.status(409).json({ error: "Cette valeur existe déjà (doublon)." });
    return;
  }
  if (e?.code === "23503") {
    res.status(409).json({ error: "Élément lié introuvable ou encore utilisé." });
    return;
  }
  if (e?.code === "LIMIT_FILE_SIZE") {
    res.status(413).json({ error: "Fichier trop volumineux" });
    return;
  }
  console.error(err);
  res.status(500).json({ error: "Erreur interne du serveur" });
}
