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

interface AuthContextValue {
  farmer: FarmerProfile | null;
  token: string | null;
  lang: Lang;
  online: boolean;
  pendingCount: number;
  ready: boolean;
  setLang: (lang: Lang) => void;
  setSession: (token: string, farmer: FarmerProfile) => void;
  logout: () => void;
  refreshProfile: () => Promise<void>;
  refreshPending: () => void;
  syncNow: () => Promise<{ synced: number; failed: number }>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const LANG_KEY = "shetisutra_lang";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [farmer, setFarmer] = useState<FarmerProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [lang, setLangState] = useState<Lang>("mr");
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
    const storedLang = (localStorage.getItem(LANG_KEY) as Lang | null) || storedFarmer?.language || "mr";
    setToken(storedToken);
    setFarmer(storedFarmer);
    setLangState(storedLang);
    setOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    refreshPending();
    setReady(true);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }

    const handleOnline = () => {
      setOnline(true);
      syncNow().catch(() => undefined);
    };
    const handleOffline = () => setOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [refreshPending, syncNow]);

  const setLang = (next: Lang) => {
    setLangState(next);
    if (typeof window !== "undefined") {
      localStorage.setItem(LANG_KEY, next);
    }
  };

  const setSession = (nextToken: string, nextFarmer: FarmerProfile) => {
    setStoredAuth(nextToken, nextFarmer);
    setToken(nextToken);
    setFarmer(nextFarmer);
    if (nextFarmer.language) {
      setLang(nextFarmer.language);
    }
  };

  const logout = () => {
    clearStoredAuth();
    setToken(null);
    setFarmer(null);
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
        lang,
        online,
        pendingCount,
        ready,
        setLang,
        setSession,
        logout,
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
