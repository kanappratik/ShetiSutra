import { enqueueOutbox, loadSnapshot, saveSnapshot } from "./offline";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8080";

const TOKEN_KEY = "shetisutra_token";
const FARMER_KEY = "shetisutra_farmer";

export interface FarmerProfile {
  id: number;
  name: string;
  phone: string;
  language: "mr" | "hi" | "en";
  state?: string;
  district?: string;
  village?: string;
  latitude?: number;
  longitude?: number;
  farmAreaAcres?: number;
  primaryCrop?: string;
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
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  try {
    const response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });
    const text = await response.text();
    const payload = text ? JSON.parse(text) : {};
    if (!response.ok) {
      throw new Error(payload.error || payload.detail || `Request failed (${response.status})`);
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
  method: "POST" | "PUT",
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
