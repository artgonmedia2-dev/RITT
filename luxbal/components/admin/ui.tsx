"use client";

import Link from "next/link";
import { useId } from "react";
import type { Label, Tone } from "@/lib/admin/format";

/* ------------------------------------------------------------------ */
/* Mise en page                                                        */
/* ------------------------------------------------------------------ */

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-2xl text-navy sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-navy/60">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ title, actions, children, className = "", padded = true }: { title?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string; padded?: boolean }) {
  return (
    <section className={`rounded-lg border border-navy/10 bg-white shadow-sm ${className}`}>
      {(title || actions) && (
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-navy/10 px-4 py-3">
          {title && <h2 className="text-xs font-semibold uppercase tracking-[0.15em] text-navy/70">{title}</h2>}
          {actions}
        </header>
      )}
      <div className={padded ? "p-4" : ""}>{children}</div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Boutons                                                             */
/* ------------------------------------------------------------------ */

type ButtonVariant = "primary" | "gold" | "secondary" | "danger" | "ghost";
const BTN: Record<ButtonVariant, string> = {
  primary: "bg-navy text-ivory hover:bg-navy/90",
  gold: "bg-gold-gradient text-navy hover:brightness-105",
  secondary: "border border-navy/20 bg-white text-navy hover:bg-cream",
  danger: "bg-red-700 text-white hover:bg-red-800",
  ghost: "text-navy hover:bg-navy/5",
};

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: "sm" | "md"; loading?: boolean };

export function Button({ variant = "primary", size = "md", loading, className = "", children, disabled, type = "button", ...rest }: BtnProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-md font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
        size === "sm" ? "px-2.5 py-1 text-xs" : "px-4 py-2 text-sm"
      } ${BTN[variant]} ${className}`}
      {...rest}
    >
      {loading && <Spinner small />}
      {children}
    </button>
  );
}

export function LinkButton({ href, variant = "primary", size = "md", children, className = "" }: { href: string; variant?: ButtonVariant; size?: "sm" | "md"; children: React.ReactNode; className?: string }) {
  return (
    <Link
      href={href}
      className={`inline-flex items-center justify-center gap-2 rounded-md font-medium transition ${size === "sm" ? "px-2.5 py-1 text-xs" : "px-4 py-2 text-sm"} ${BTN[variant]} ${className}`}
    >
      {children}
    </Link>
  );
}

/* ------------------------------------------------------------------ */
/* États                                                               */
/* ------------------------------------------------------------------ */

export function Spinner({ small }: { small?: boolean }) {
  return (
    <span
      className={`inline-block animate-spin rounded-full border-2 border-current border-t-transparent ${small ? "h-3.5 w-3.5" : "h-6 w-6 text-gold"}`}
      aria-hidden
    />
  );
}

export function Loading({ label = "Chargement…" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-12 text-sm text-navy/60" role="status">
      <Spinner /> {label}
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900" role="alert">
      <span>{message}</span>
      {onRetry && (
        <Button size="sm" variant="secondary" onClick={onRetry}>
          Réessayer
        </Button>
      )}
    </div>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warning" | "success"; children: React.ReactNode }) {
  const cls =
    tone === "warning" ? "border-amber-300 bg-amber-50 text-amber-900" : tone === "success" ? "border-emerald-300 bg-emerald-50 text-emerald-900" : "border-gold/40 bg-ivory text-navy/80";
  return <div className={`rounded-md border px-4 py-3 text-sm ${cls}`}>{children}</div>;
}

export function Empty({ children = "Aucun élément." }: { children?: React.ReactNode }) {
  return <p className="py-10 text-center text-sm text-navy/50">{children}</p>;
}

export function Forbidden() {
  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <p className="font-display text-2xl text-navy">Accès refusé</p>
      <p className="mt-2 text-sm text-navy/60">Votre rôle ne permet pas d&apos;accéder à cette section. Contactez un administrateur si nécessaire.</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Badges                                                              */
/* ------------------------------------------------------------------ */

const TONES: Record<Tone, string> = {
  neutral: "bg-navy/5 text-navy/70 ring-navy/15",
  gold: "bg-gold/15 text-gold-deep ring-gold/40",
  navy: "bg-navy text-ivory ring-navy",
  green: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-300",
  red: "bg-red-50 text-red-800 ring-red-200",
  blue: "bg-sky-50 text-sky-800 ring-sky-200",
  violet: "bg-violet-50 text-violet-800 ring-violet-200",
};

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: React.ReactNode }) {
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${TONES[tone]}`}>{children}</span>;
}

export function StatusBadge({ label }: { label: Label }) {
  return <Badge tone={label.tone}>{label.label}</Badge>;
}

/* ------------------------------------------------------------------ */
/* Formulaires                                                         */
/* ------------------------------------------------------------------ */

const INPUT =
  "w-full rounded-md border border-navy/20 bg-white px-3 py-2 text-sm text-navy placeholder:text-navy/35 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/30 disabled:bg-navy/5 disabled:text-navy/50";

export function Field({ label, hint, counter, children, className = "", htmlFor }: { label: string; hint?: React.ReactNode; counter?: { value: number; max: number }; children: React.ReactNode; className?: string; htmlFor?: string }) {
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={htmlFor} className="text-xs font-medium text-navy/75">
          {label}
        </label>
        {counter && (
          <span className={`text-[11px] tabular-nums ${counter.value > counter.max ? "font-semibold text-red-700" : counter.value > counter.max * 0.9 ? "text-amber-700" : "text-navy/45"}`}>
            {counter.value}/{counter.max}
          </span>
        )}
      </div>
      {children}
      {hint && <p className="text-[11px] text-navy/50">{hint}</p>}
    </div>
  );
}

type InputProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value"> & {
  label?: string;
  hint?: React.ReactNode;
  value: string | number;
  onChange: (v: string) => void;
  counter?: number;
};

export function TextInput({ label, hint, value, onChange, counter, className = "", ...rest }: InputProps) {
  const id = useId();
  const input = <input id={id} className={INPUT} value={value} onChange={(e) => onChange(e.target.value)} {...rest} />;
  if (!label) return input;
  return (
    <Field label={label} hint={hint} htmlFor={id} className={className} counter={counter ? { value: String(value).length, max: counter } : undefined}>
      {input}
    </Field>
  );
}

/** Champ numérique : la valeur est une chaîne pour permettre la saisie libre. */
export function NumberInput(props: Omit<InputProps, "type">) {
  return <TextInput type="number" inputMode="decimal" step="any" {...props} />;
}

type TextareaProps = Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "onChange" | "value"> & {
  label?: string;
  hint?: React.ReactNode;
  value: string;
  onChange: (v: string) => void;
  counter?: number;
};

export function TextArea({ label, hint, value, onChange, counter, className = "", rows = 4, ...rest }: TextareaProps) {
  const id = useId();
  const ta = <textarea id={id} rows={rows} className={`${INPUT} resize-y`} value={value} onChange={(e) => onChange(e.target.value)} {...rest} />;
  if (!label) return ta;
  return (
    <Field label={label} hint={hint} htmlFor={id} className={className} counter={counter ? { value: value.length, max: counter } : undefined}>
      {ta}
    </Field>
  );
}

export interface Option {
  value: string;
  label: string;
}

type SelectProps = Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "onChange" | "value"> & {
  label?: string;
  hint?: React.ReactNode;
  value: string;
  onChange: (v: string) => void;
  options: Option[];
  placeholder?: string;
};

export function Select({ label, hint, value, onChange, options, placeholder, className = "", ...rest }: SelectProps) {
  const id = useId();
  const sel = (
    <select id={id} className={INPUT} value={value} onChange={(e) => onChange(e.target.value)} {...rest}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
  if (!label) return sel;
  return (
    <Field label={label} hint={hint} htmlFor={id} className={className}>
      {sel}
    </Field>
  );
}

export function Checkbox({ label, checked, onChange, hint, disabled }: { label: React.ReactNode; checked: boolean; onChange: (v: boolean) => void; hint?: string; disabled?: boolean }) {
  return (
    <label className={`flex items-start gap-2 text-sm text-navy ${disabled ? "opacity-60" : "cursor-pointer"}`}>
      <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#0b1545]" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>
        {label}
        {hint && <span className="block text-[11px] text-navy/50">{hint}</span>}
      </span>
    </label>
  );
}

export function FormGrid({ children, cols = 2 }: { children: React.ReactNode; cols?: 2 | 3 | 4 }) {
  const c = cols === 4 ? "sm:grid-cols-2 lg:grid-cols-4" : cols === 3 ? "sm:grid-cols-2 lg:grid-cols-3" : "sm:grid-cols-2";
  return <div className={`grid grid-cols-1 gap-4 ${c}`}>{children}</div>;
}

/* ------------------------------------------------------------------ */
/* Onglets                                                             */
/* ------------------------------------------------------------------ */

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { value: T; label: React.ReactNode }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="mb-4 flex gap-1 overflow-x-auto border-b border-navy/10" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.value}
          type="button"
          role="tab"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2 text-sm transition ${
            value === t.value ? "border-gold font-semibold text-navy" : "border-transparent text-navy/55 hover:text-navy"
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Tableaux                                                            */
/* ------------------------------------------------------------------ */

export function Table({ head, children }: { head: React.ReactNode[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-navy/10 bg-cream/60 text-left text-[11px] uppercase tracking-wider text-navy/60">
            {head.map((h, i) => (
              <th key={i} className="whitespace-nowrap px-3 py-2 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-navy/5">{children}</tbody>
      </table>
    </div>
  );
}

export function Td({ children, className = "" }: { children?: React.ReactNode; className?: string }) {
  return <td className={`px-3 py-2 align-middle ${className}`}>{children}</td>;
}

export function Pagination({ page, pages, onChange, total }: { page: number; pages: number; onChange: (p: number) => void; total?: number }) {
  if (pages <= 1 && total === undefined) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-navy/10 px-3 py-2 text-xs text-navy/60">
      <span>{total !== undefined ? `${total} résultat${total > 1 ? "s" : ""}` : ""}</span>
      {pages > 1 && (
        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => onChange(page - 1)}>
            ← Préc.
          </Button>
          <span>
            Page {page} / {pages}
          </span>
          <Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => onChange(page + 1)}>
            Suiv. →
          </Button>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Modale                                                              */
/* ------------------------------------------------------------------ */

export function Modal({ open, title, onClose, children, footer, wide }: { open: boolean; title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; wide?: boolean }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] flex items-start justify-center overflow-y-auto bg-navy/50 p-3 sm:p-8" role="dialog" aria-modal aria-label={title} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`w-full ${wide ? "max-w-4xl" : "max-w-lg"} rounded-lg bg-ivory shadow-2xl`}>
        <header className="flex items-center justify-between border-b border-navy/10 px-5 py-3">
          <h2 className="font-display text-lg text-navy">{title}</h2>
          <button type="button" onClick={onClose} className="text-2xl leading-none text-navy/50 hover:text-navy" aria-label="Fermer">
            ×
          </button>
        </header>
        <div className="px-5 py-4">{children}</div>
        {footer && <footer className="flex flex-wrap justify-end gap-2 border-t border-navy/10 px-5 py-3">{footer}</footer>}
      </div>
    </div>
  );
}
