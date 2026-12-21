"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { ApiError, apiRequest, readToken, writeToken, type HttpMethod } from "@/lib/admin/api";
import { isStaff } from "@/lib/admin/roles";
import type { AdminUser } from "@/lib/admin/types";

export interface AdminApi {
  get<T>(path: string, signal?: AbortSignal): Promise<T>;
  post<T>(path: string, body?: unknown): Promise<T>;
  patch<T>(path: string, body: unknown): Promise<T>;
  put<T>(path: string, body: unknown): Promise<T>;
  del(path: string): Promise<void>;
  upload(file: File, alt?: string): Promise<{ id: number; url: string }>;
}

type AuthState = "loading" | "anonymous" | "ready";

interface AuthContextValue {
  state: AuthState;
  user: AdminUser | null;
  token: string | null;
  /** Message affiché sur l'écran de connexion (session expirée, rôle refusé…). */
  notice: string | null;
  login(email: string, password: string): Promise<void>;
  logout(notice?: string): void;
  api: AdminApi;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const CUSTOMER_REFUSED = "Ce compte est un compte client : l'accès à l'administration est réservé à l'équipe LUX BAL.";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>("loading");
  const [user, setUser] = useState<AdminUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const tokenRef = useRef<string | null>(null);

  const logout = useCallback((msg?: string) => {
    writeToken(null);
    tokenRef.current = null;
    setToken(null);
    setUser(null);
    setNotice(msg ?? null);
    setState("anonymous");
  }, []);

  // Validation du jeton stocké au chargement
  useEffect(() => {
    const t = readToken();
    if (!t) {
      setState("anonymous");
      return;
    }
    const ctrl = new AbortController();
    apiRequest<{ user: AdminUser }>("/api/me", { token: t, signal: ctrl.signal })
      .then(({ user: u }) => {
        if (!isStaff(u.role)) return logout(CUSTOMER_REFUSED);
        tokenRef.current = t;
        setToken(t);
        setUser(u);
        setState("ready");
      })
      .catch((e: unknown) => {
        if ((e as Error).name === "AbortError") return;
        if (e instanceof ApiError && e.status === 401) logout("Votre session a expiré, veuillez vous reconnecter.");
        else logout(e instanceof ApiError ? e.message : "Impossible de vérifier la session.");
      });
    return () => ctrl.abort();
  }, [logout]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiRequest<{ token: string; user: AdminUser }>("/api/auth/login", { method: "POST", body: { email, password } });
    if (!isStaff(res.user.role)) throw new ApiError(403, CUSTOMER_REFUSED);
    writeToken(res.token);
    tokenRef.current = res.token;
    setToken(res.token);
    setUser(res.user);
    setNotice(null);
    setState("ready");
  }, []);

  const api = useMemo<AdminApi>(() => {
    const call = async <T,>(path: string, method: HttpMethod, body?: unknown, signal?: AbortSignal, form?: FormData) => {
      try {
        return await apiRequest<T>(path, { method, body, form, token: tokenRef.current, signal });
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) logout("Votre session a expiré, veuillez vous reconnecter.");
        throw e;
      }
    };
    return {
      get: <T,>(path: string, signal?: AbortSignal) => call<T>(path, "GET", undefined, signal),
      post: <T,>(path: string, body?: unknown) => call<T>(path, "POST", body ?? {}),
      patch: <T,>(path: string, body: unknown) => call<T>(path, "PATCH", body),
      put: <T,>(path: string, body: unknown) => call<T>(path, "PUT", body),
      del: (path: string) => call<void>(path, "DELETE"),
      upload: (file: File, alt?: string) => {
        const fd = new FormData();
        fd.append("file", file);
        if (alt) fd.append("alt", alt);
        return call<{ id: number; url: string }>("/api/admin/media", "POST", undefined, undefined, fd);
      },
    };
  }, [logout]);

  const value = useMemo<AuthContextValue>(() => ({ state, user, token, notice, login, logout, api }), [state, user, token, notice, login, logout, api]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth doit être utilisé dans <AuthProvider>");
  return ctx;
}

export function useApi(): AdminApi {
  return useAuth().api;
}
