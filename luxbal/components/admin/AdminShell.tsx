"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ROLE_LABEL } from "@/lib/admin/format";
import { can, NAV, type Area } from "@/lib/admin/roles";
import AdminIcon from "./AdminIcon";
import { AuthProvider, useAuth } from "./AuthProvider";
import { ConfirmProvider } from "./Confirm";
import LoginScreen from "./LoginScreen";
import { ToastProvider } from "./Toast";
import { Forbidden, Loading } from "./ui";

/** Racine client de l'administration : fournisseurs + garde d'authentification + gabarit. */
export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return (
    <ToastProvider>
      <AuthProvider>
        <ConfirmProvider>
          <Gate>{children}</Gate>
        </ConfirmProvider>
      </AuthProvider>
    </ToastProvider>
  );
}

function Gate({ children }: { children: React.ReactNode }) {
  const { state } = useAuth();
  if (state === "loading")
    return (
      <div className="flex min-h-screen items-center justify-center bg-ivory">
        <Loading label="Vérification de la session…" />
      </div>
    );
  if (state === "anonymous") return <LoginScreen />;
  return <Shell>{children}</Shell>;
}

function isActive(pathname: string, href: string) {
  return href === "/admin" ? pathname === "/admin" || pathname === "/admin/" : pathname === href || pathname.startsWith(`${href}/`);
}

function Shell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const pathname = usePathname() ?? "/admin";
  const [open, setOpen] = useState(false);

  // referme le menu mobile après navigation
  useEffect(() => setOpen(false), [pathname]);

  const items = NAV.filter((n) => can(user?.role, n.area));

  return (
    <div className="min-h-screen bg-ivory text-navy">
      {/* Barre supérieure mobile */}
      <div className="sticky top-0 z-40 flex items-center justify-between bg-navy px-4 py-3 text-ivory lg:hidden">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-label="Menu" aria-expanded={open} className="rounded p-1 hover:bg-white/10">
          <AdminIcon name="menu" className="h-6 w-6" />
        </button>
        <span className="font-display text-lg text-gold-gradient">LUX BAL</span>
        <span className="w-8" />
      </div>

      {open && <div className="fixed inset-0 z-40 bg-navy/50 lg:hidden" onClick={() => setOpen(false)} aria-hidden />}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-navy text-ivory transition-transform lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}
      >
        <Link href="/admin" className="flex items-center gap-3 px-5 py-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/lb-monogram.png" alt="" className="h-10 w-10 object-contain" />
          <div className="leading-tight">
            <p className="font-display text-lg text-gold-gradient !p-0">LUX BAL</p>
            <p className="text-[10px] uppercase tracking-luxe text-ivory/50">Back-office</p>
          </div>
        </Link>
        <div className="gold-rule mx-5 opacity-60" />
        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <ul className="space-y-0.5">
            {items.map((n) => {
              const active = isActive(pathname, n.href);
              return (
                <li key={n.href}>
                  <Link
                    href={n.href}
                    className={`flex items-center gap-3 rounded-md border-l-2 px-3 py-2 text-sm transition ${
                      active ? "border-gold bg-white/10 font-medium text-gold-light" : "border-transparent text-ivory/75 hover:bg-white/5 hover:text-ivory"
                    }`}
                  >
                    <AdminIcon name={n.icon} />
                    {n.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="border-t border-white/10 px-5 py-4 text-xs">
          <p className="truncate font-medium text-ivory">{user?.name || user?.email}</p>
          <p className="truncate text-ivory/50">{user?.email}</p>
          <p className="mt-1 inline-block rounded-full bg-gold/20 px-2 py-0.5 text-[10px] uppercase tracking-wider text-gold-light">
            {user ? ROLE_LABEL[user.role] : ""}
          </p>
          <div className="mt-3 flex items-center justify-between">
            <a href="/" target="_blank" rel="noreferrer" className="flex items-center gap-1 text-ivory/60 hover:text-gold-light">
              <AdminIcon name="external" className="h-3.5 w-3.5" /> Voir le site
            </a>
            <button type="button" onClick={() => logout()} className="flex items-center gap-1 text-ivory/60 hover:text-gold-light">
              <AdminIcon name="logout" className="h-3.5 w-3.5" /> Déconnexion
            </button>
          </div>
        </div>
      </aside>

      <main className="min-w-0 px-4 py-6 sm:px-6 lg:ml-64 lg:px-8 lg:py-8">{children}</main>
    </div>
  );
}

/** Garde d'accès par zone, à placer en tête de chaque page. */
export function RequireArea({ area, children }: { area: Area; children: React.ReactNode }) {
  const { user } = useAuth();
  if (!can(user?.role, area)) return <Forbidden />;
  return <>{children}</>;
}
