export interface OutboxAction {
  id: string;
  endpoint: string;
  method: "POST" | "PUT";
  body: Record<string, unknown>;
  label: string;
  createdAt: string;
}

const SNAPSHOT_PREFIX = "shetisutra_cache_";
const OUTBOX_KEY = "shetisutra_outbox_v1";

export function saveSnapshot<T>(key: string, data: T): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(
      SNAPSHOT_PREFIX + key,
      JSON.stringify({ savedAt: new Date().toISOString(), data })
    );
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadSnapshot<T>(key: string): { savedAt: string; data: T } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(SNAPSHOT_PREFIX + key);
    return raw ? (JSON.parse(raw) as { savedAt: string; data: T }) : null;
  } catch {
    return null;
  }
}

export function listCachedKeys(): { key: string; savedAt: string }[] {
  if (typeof window === "undefined") return [];
  const items: { key: string; savedAt: string }[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const full = localStorage.key(i);
    if (full && full.startsWith(SNAPSHOT_PREFIX)) {
      const shortKey = full.slice(SNAPSHOT_PREFIX.length);
      const parsed = loadSnapshot<unknown>(shortKey);
      if (parsed) items.push({ key: shortKey, savedAt: parsed.savedAt });
    }
  }
  return items.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

export function getOutbox(): OutboxAction[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(OUTBOX_KEY);
    return raw ? (JSON.parse(raw) as OutboxAction[]) : [];
  } catch {
    return [];
  }
}

export function enqueueOutbox(action: Omit<OutboxAction, "id" | "createdAt">): OutboxAction {
  const item: OutboxAction = {
    ...action,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
  };
  const next = [item, ...getOutbox()];
  if (typeof window !== "undefined") {
    localStorage.setItem(OUTBOX_KEY, JSON.stringify(next));
  }
  return item;
}

export function removeOutbox(id: string): void {
  if (typeof window === "undefined") return;
  const next = getOutbox().filter((item) => item.id !== id);
  localStorage.setItem(OUTBOX_KEY, JSON.stringify(next));
}

export async function flushOutbox(
  sender: (endpoint: string, method: "POST" | "PUT", body: Record<string, unknown>) => Promise<unknown>
): Promise<{ synced: number; failed: number }> {
  const items = [...getOutbox()].reverse();
  let synced = 0;
  let failed = 0;
  for (const item of items) {
    try {
      await sender(item.endpoint, item.method, item.body);
      removeOutbox(item.id);
      synced += 1;
    } catch {
      failed += 1;
    }
  }
  return { synced, failed };
}
