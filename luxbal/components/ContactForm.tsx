"use client";

import { useState } from "react";
import { site } from "@/lib/site";
import { WhatsAppIcon } from "./Icons";

// Pas de serveur nécessaire : le message est envoyé via WhatsApp au contact choisi.
export default function ContactForm() {
  const [to, setTo] = useState<string>(site.phones[0].wa);
  const [name, setName] = useState("");
  const [type, setType] = useState("Gros");
  const [message, setMessage] = useState("");

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const text = `Bonjour LUX BAL, je suis ${name}.\nDemande : ${type}\n\n${message}`;
    window.open(`https://wa.me/${to}?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  }

  const field =
    "w-full rounded-xl border border-gold/35 bg-white px-4 py-3 text-navy outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/25";

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block">
          <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-gold-deep">Votre nom</span>
          <input required value={name} onChange={(e) => setName(e.target.value)} className={field} placeholder="Nom complet" />
        </label>
        <label className="block">
          <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-gold-deep">Demande</span>
          <select value={type} onChange={(e) => setType(e.target.value)} className={field}>
            <option>Gros</option>
            <option>Détail</option>
            <option>Importation & Exportation</option>
            <option>Ofeir Legacy</option>
            <option>Autre</option>
          </select>
        </label>
      </div>
      <label className="block">
        <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-gold-deep">Message</span>
        <textarea required rows={5} value={message} onChange={(e) => setMessage(e.target.value)} className={field} placeholder="Quantités, types de vêtements, ville de livraison…" />
      </label>
      <fieldset>
        <legend className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-gold-deep">Envoyer à</legend>
        <div className="flex flex-wrap gap-3">
          {site.phones.map((p) => (
            <label
              key={p.wa}
              className={`cursor-pointer rounded-full border px-5 py-2 text-sm transition ${
                to === p.wa ? "border-gold bg-gold/15 font-semibold" : "border-gold/35 hover:border-gold"
              }`}
            >
              <input type="radio" name="to" value={p.wa} checked={to === p.wa} onChange={() => setTo(p.wa)} className="sr-only" />
              {p.name} <span className="font-arabic">· {p.nameAr}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <button
        type="submit"
        className="bg-gold-gradient inline-flex w-full items-center justify-center gap-2 rounded-full px-8 py-4 text-sm font-bold uppercase tracking-[0.18em] text-ink shadow-lg shadow-gold/20 transition hover:brightness-110 sm:w-auto"
      >
        <WhatsAppIcon className="h-5 w-5" /> Envoyer sur WhatsApp
      </button>
    </form>
  );
}
