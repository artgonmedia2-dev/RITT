import nodemailer from "nodemailer";
import { config } from "./config.ts";

const transport = config.smtpUrl ? nodemailer.createTransport(config.smtpUrl) : null;

/** Envoie un e-mail si un SMTP est configuré, sinon le journalise. Ne lève jamais d'erreur. */
export async function sendMail(to: string, subject: string, text: string) {
  if (!to) return;
  if (!transport) {
    if (!process.env.QUIET_MAIL) console.info(`[mail] (SMTP non configuré) → ${to} : ${subject}`);
    return;
  }
  try {
    await transport.sendMail({ from: config.mailFrom, to, subject, text });
  } catch (e) {
    console.error("[mail] échec d'envoi", e);
  }
}
