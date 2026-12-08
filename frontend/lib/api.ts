import { enqueueOutbox, loadSnapshot, saveSnapshot } from "./offline";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "";

/** Same-origin routing in local Docker; uses NEXT_PUBLIC_API_URL when deployed if set. */
export function getApiBase(): string {
  if (typeof window === "undefined") {
    return API_BASE || process.env.INTERNAL_GATEWAY_URL?.replace(/\/$/, "") || "http://gateway:8080";
  }
  if (API_BASE && !API_BASE.includes("localhost:8080") && !API_BASE.includes("127.0.0.1:8080")) {
    return API_BASE;
  }
  return "";
}

const TOKEN_KEY = "shetisutra_token";
const FARMER_KEY = "shetisutra_farmer";

export interface FarmerProfile {
  id: number;
  name: string;
  phone: string;
  email?: string | null;
  notifyEmail?: boolean;
  language: "mr" | "hi" | "en";
  state?: string;
  district?: string;
  village?: string;
  latitude?: number;
  longitude?: number;
  farmAreaAcres?: number;
  primaryCrop?: string;
  soilType?: string;
  irrigationMethod?: string;
  waterSource?: string;
  plantingMethod?: string;
  cropVariety?: string;
  sowingDate?: string | null;
  activeCrops?: string;
  boundaryGeoJson?: string | null;
  aadhaarMasked?: string | null;
  panMasked?: string | null;
  surveyOrGatNumber?: string | null;
  bankIfsc?: string | null;
  bankAccountMasked?: string | null;
  dataVerified?: boolean;
  verifiedAt?: string | null;
  verifiedBy?: string | null;
  verificationNote?: string | null;
  isAdmin?: boolean;
}

export interface FarmerDoc {
  id: number;
  docType: string;
  fileName: string;
  aadhaarMasked?: string | null;
  panMasked?: string | null;
  surveyOrGatNumber?: string | null;
  bankIfsc?: string | null;
  bankAccountMasked?: string | null;
  landArea?: string | null;
  holderName?: string | null;
  rawSnippet?: string | null;
  previewDataUrl?: string | null;
  verifiedByOcr?: boolean;
  createdAt: string;
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredAuth(token: string, farmer: FarmerProfile): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(FARMER_KEY, JSON.stringify(farmer));
}

export function getStoredFarmer(): FarmerProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(FARMER_KEY);
    return raw ? (JSON.parse(raw) as FarmerProfile) : null;
  } catch {
    return null;
  }
}

export function clearStoredAuth(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(FARMER_KEY);
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { cacheKey?: string } = {}
): Promise<T> {
  const token =
    getStoredToken() ||
    (typeof window !== "undefined" ? localStorage.getItem("shetisutra_admin_token") : null);
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const url = `${getApiBase()}${path}`;
  try {
    let response: Response;
    try {
      response = await fetch(url, { ...options, headers });
      if (response.status >= 502 && response.status <= 504) {
        await new Promise((r) => setTimeout(r, 600));
        response = await fetch(url, { ...options, headers });
      }
    } catch (firstErr) {
      // Single automatic retry on transient connection resets during container warmup
      await new Promise((r) => setTimeout(r, 400));
      response = await fetch(url, { ...options, headers });
      void firstErr;
    }
    const text = await response.text();
    const isHtmlError = /^\s*</.test(text) && /<html|<title|<body/i.test(text);
    let payload: Record<string, unknown> = {};
    try {
      payload = text && !isHtmlError ? (JSON.parse(text) as Record<string, unknown>) : {};
    } catch {
      payload = text && !isHtmlError ? { error: text } : {};
    }
    if (!response.ok) {
      if (
        response.status === 401 &&
        token &&
        !path.startsWith("/api/auth/login") &&
        !path.startsWith("/api/auth/register") &&
        !path.startsWith("/api/auth/otp") &&
        !path.startsWith("/api/auth/forgot-password") &&
        typeof window !== "undefined"
      ) {
        clearStoredAuth();
        window.dispatchEvent(new CustomEvent("shetisutra:auth-expired"));
      }
      const friendlyFallback =
        isHtmlError || response.status >= 502
          ? "Server is warming up or busy right now — please wait a few seconds and retry."
          : `Request failed (${response.status})`;
      throw new Error(
        String(payload.error || payload.detail || payload.message || friendlyFallback)
      );
    }
    if (options.cacheKey) {
      saveSnapshot(options.cacheKey, payload);
    }
    return payload as T;
  } catch (err) {
    if (options.cacheKey && (!options.method || options.method === "GET")) {
      const cached = loadSnapshot<T>(options.cacheKey);
      if (cached) {
        return cached.data;
      }
    }
    throw err;
  }
}

export async function mutateWithOfflineQueue<T>(
  endpoint: string,
  method: "POST" | "PUT" | "DELETE",
  body: Record<string, unknown>,
  label: string
): Promise<{ queued: boolean; data?: T }> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    enqueueOutbox({ endpoint, method, body, label });
    return { queued: true };
  }
  try {
    const data = await apiRequest<T>(endpoint, {
      method,
      body: JSON.stringify(body),
    });
    return { queued: false, data };
  } catch (err) {
    if (err instanceof TypeError) {
      enqueueOutbox({ endpoint, method, body, label });
      return { queued: true };
    }
    throw err;
  }
}
