"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  apiRequest,
  clearStoredAuth,
  FarmerProfile,
  getStoredFarmer,
  getStoredToken,
  setStoredAuth,
} from "./api";
import { Lang } from "./i18n";
import { flushOutbox, getOutbox } from "./offline";

export type ThemeMode = "light" | "dark";

export interface AdminUserSession {
  id: number;
  name: string;
  email: string;
  notificationEmail?: string | null;
}

interface AuthContextValue {
  farmer: FarmerProfile | null;
  token: string | null;
  adminSession: AdminUserSession | null;
  adminToken: string | null;
  lang: Lang;
  theme: ThemeMode;
  online: boolean;
  pendingCount: number;
  ready: boolean;
  setLang: (lang: Lang) => void;
  toggleTheme: () => void;
  setSession: (token: string, farmer: FarmerProfile) => void;
  setAdminSession: (token: string, admin: AdminUserSession) => void;
  logout: () => void;
  logoutAdmin: () => void;
  refreshProfile: () => Promise<void>;
  refreshPending: () => void;
  syncNow: () => Promise<{ synced: number; failed: number; errors: string[] }>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const LANG_KEY = "shetisutra_lang";
const THEME_KEY = "shetisutra_theme";
const ADMIN_TOKEN_KEY = "shetisutra_admin_token";
const ADMIN_USER_KEY = "shetisutra_admin_user";

function clearStoredAdmin(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(ADMIN_TOKEN_KEY);
  localStorage.removeItem(ADMIN_USER_KEY);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [farmer, setFarmer] = useState<FarmerProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [adminSession, setAdminSessionState] = useState<AdminUserSession | null>(null);
  const [adminToken, setAdminTokenState] = useState<string | null>(null);
  const [lang, setLangState] = useState<Lang>("mr");
  const [theme, setTheme] = useState<ThemeMode>("dark");
  const [online, setOnline] = useState(true);
  const [pendingCount, setPendingCount] = useState(0);
  const [ready, setReady] = useState(false);

  const refreshPending = useCallback(() => {
    setPendingCount(getOutbox().length);
  }, []);

  const syncNow = useCallback(async () => {
    const result = await flushOutbox((endpoint, method, body) =>
      apiRequest(endpoint, { method, body: JSON.stringify(body) })
    );
    refreshPending();
    return result;
  }, [refreshPending]);

  useEffect(() => {
    const storedToken = getStoredToken();
    const storedFarmer = getStoredFarmer();
    const storedAdminToken = localStorage.getItem(ADMIN_TOKEN_KEY);
    const storedAdminRaw = localStorage.getItem(ADMIN_USER_KEY);
    let parsedAdmin: AdminUserSession | null = null;
    if (storedAdminRaw) {
      try {
        parsedAdmin = JSON.parse(storedAdminRaw) as AdminUserSession;
      } catch {
        parsedAdmin = null;
      }
    }

    const storedLang = (localStorage.getItem(LANG_KEY) as Lang | null) || storedFarmer?.language || "mr";
    const storedTheme = (localStorage.getItem(THEME_KEY) as ThemeMode | null) || "dark";

    // Enforce single active role session per browser: either Admin OR User, never both
    if (storedAdminToken && parsedAdmin) {
      clearStoredAuth();
      setToken(null);
      setFarmer(null);
      setAdminTokenState(storedAdminToken);
      setAdminSessionState(parsedAdmin);
    } else {
      clearStoredAdmin();
      setAdminTokenState(null);
      setAdminSessionState(null);
      setToken(storedToken);
      setFarmer(storedFarmer);
    }

    setLangState(storedLang);
    setTheme(storedTheme);
    document.documentElement.classList.toggle("dark", storedTheme === "dark");

    setOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    refreshPending();
    setReady(true);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }

    if (storedToken && !(storedAdminToken && parsedAdmin)) {
      apiRequest<FarmerProfile>("/api/auth/me", { cacheKey: "profile" })
        .then((profile) => {
          setStoredAuth(storedToken, profile);
          setFarmer(profile);
        })
        .catch((err) => {
          const msg = err instanceof Error ? err.message : "";
          if (msg.includes("401") || msg.includes("404") || msg.toLowerCase().includes("not found") || msg.toLowerCase().includes("sign in")) {
            clearStoredAuth();
            setToken(null);
            setFarmer(null);
          }
        });
    }

    const handleAuthExpired = () => {
      setToken(null);
      setFarmer(null);
    };
    const handleOnline = () => {
      setOnline(true);
      syncNow().catch(() => undefined);
    };
    const handleOffline = () => setOnline(false);
    window.addEventListener("shetisutra:auth-expired", handleAuthExpired);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("shetisutra:auth-expired", handleAuthExpired);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [refreshPending, syncNow]);

  const setLang = (next: Lang) => {
    setLangState(next);
    if (typeof window !== "undefined") {
      localStorage.setItem(LANG_KEY, next);
    }
    const activeToken = getStoredToken();
    if (activeToken) {
      apiRequest<FarmerProfile>("/api/auth/me", {
        method: "PUT",
        body: JSON.stringify({ language: next }),
      })
        .then((updated) => {
          setStoredAuth(activeToken, updated);
          setFarmer(updated);
        })
        .catch(() => undefined);
    }
  };

  const toggleTheme = () => {
    setTheme((prev) => {
      const next: ThemeMode = prev === "light" ? "dark" : "light";
      if (typeof window !== "undefined") {
        localStorage.setItem(THEME_KEY, next);
        document.documentElement.classList.toggle("dark", next === "dark");
      }
      return next;
    });
  };

  const setSession = (nextToken: string, nextFarmer: FarmerProfile) => {
    clearStoredAdmin();
    setAdminTokenState(null);
    setAdminSessionState(null);
    setStoredAuth(nextToken, nextFarmer);
    setToken(nextToken);
    setFarmer(nextFarmer);
    if (nextFarmer.language) {
      setLang(nextFarmer.language);
    }
  };

  const setAdminSession = (nextToken: string, nextAdmin: AdminUserSession) => {
    clearStoredAuth();
    setToken(null);
    setFarmer(null);
    if (typeof window !== "undefined") {
      localStorage.setItem(ADMIN_TOKEN_KEY, nextToken);
      localStorage.setItem(ADMIN_USER_KEY, JSON.stringify(nextAdmin));
    }
    setAdminTokenState(nextToken);
    setAdminSessionState(nextAdmin);
  };

  const logout = () => {
    clearStoredAuth();
    setToken(null);
    setFarmer(null);
  };

  const logoutAdmin = () => {
    clearStoredAdmin();
    setAdminTokenState(null);
    setAdminSessionState(null);
  };

  const refreshProfile = async () => {
    if (!getStoredToken()) return;
    try {
      const profile = await apiRequest<FarmerProfile>("/api/auth/me", { cacheKey: "profile" });
      const tok = getStoredToken();
      if (tok) setStoredAuth(tok, profile);
      setFarmer(profile);
    } catch {
      // Keep cached profile offline
    }
  };

  return (
    <AuthContext.Provider
      value={{
        farmer,
        token,
        adminSession,
        adminToken,
        lang,
        theme,
        online,
        pendingCount,
        ready,
        setLang,
        toggleTheme,
        setSession,
        setAdminSession,
        logout,
        logoutAdmin,
        refreshProfile,
        refreshPending,
        syncNow,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
