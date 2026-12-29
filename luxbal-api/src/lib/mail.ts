import nodemailer from "nodemailer";
import { config } from "./config.ts";

const transport = config.smtpUrl ? nodemailer.createTransport(config.smtpUrl) : null;
export const mailConfigured = !!transport;

/** Envoie un e-mail si un SMTP est configuré, sinon le journalise. Ne lève jamais d'erreur : renvoie false si rien n'est parti. */
export async function sendMail(to: string, subject: string, text: string): Promise<boolean> {
  if (!to) return false;
  if (!transport) {
    if (!process.env.QUIET_MAIL) console.info(`[mail] (SMTP non configuré) → ${to} : ${subject}`);
    return false;
  }
  try {
    await transport.sendMail({ from: config.mailFrom, to, subject, text });
    return true;
  } catch (e) {
    console.error("[mail] échec d'envoi", e);
    return false;
  }
}
