import { loadAux } from "./providers/local";
import type { HealthEntry, HealthFile, HistoryFile, Resource } from "./types";

export interface HealthIndex {
  entries: Map<string, HealthEntry>;
  generatedAt: string;
}

/** Link-check results written by scripts/linkcheck.mjs. Empty when the check has not run. */
export async function loadHealth(): Promise<HealthIndex> {
  const data = await loadAux<HealthFile>("health.json");
  const entries = new Map<string, HealthEntry>();
  for (const entry of data?.entries ?? []) {
    if (entry && typeof entry.url === "string") entries.set(entry.url, entry);
  }
  return { entries, generatedAt: data?.generatedAt ?? "" };
}

export function healthOf(index: HealthIndex, url: string): HealthEntry | undefined {
  return index.entries.get(url);
}

export const HEALTH_LABEL: Record<string, string> = {
  ok: "Reachable at last check",
  broken: "Link failed at last check",
  unknown: "Not checked yet",
};

/**
 * Star growth from committed history snapshots only. Returns records with a real
 * `starsDelta`, newest first. When history is missing or has fewer than two
 * snapshots in the window, the list is empty — no growth is ever estimated.
 */
export async function loadHistory(): Promise<HistoryFile | null> {
  return loadAux<HistoryFile>("history.json");
}

export function growthWindow(history: HistoryFile | null, items: Resource[], days: number): Resource[] {
  if (!history || !Array.isArray(history.snapshots)) return [];
  const snapshots = history.snapshots
    .filter((snapshot) => typeof snapshot.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(snapshot.date))
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date));
  if (snapshots.length < 2) return [];

  const cutoff = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
  const window = snapshots.filter((snapshot) => snapshot.date >= cutoff);
  const usable = window.length >= 2 ? window : snapshots.slice(-2);
  const first = usable[0];
  const last = usable[usable.length - 1];
  if (!first?.stars || !last?.stars || first.date === last.date) return [];

  const byId = new Map(Object.entries(last.stars));
  const out: Resource[] = [];
  for (const item of items) {
    if (item.source !== "github") continue;
    const before = first.stars[item.id];
    const after = byId.get(item.id);
    if (typeof before !== "number" || typeof after !== "number") continue;
    const delta = after - before;
    if (delta <= 0) continue;
    out.push({ ...item, stars: after, starsDelta: delta });
  }
  return out.sort((a, b) => (b.starsDelta ?? 0) - (a.starsDelta ?? 0));
}

/** Case-insensitive duplicate titles across different records — a review signal, not an accusation. */
export function duplicateTitles(items: Resource[]): { title: string; items: Resource[] }[] {
  const groups = new Map<string, Resource[]>();
  for (const item of items) {
    const key = item.title.trim().toLowerCase();
    if (key.length < 3) continue;
    const list = groups.get(key) ?? [];
    list.push(item);
    groups.set(key, list);
  }
  return [...groups.entries()]
    .filter(([, list]) => list.length > 1)
    .map(([key, list]) => ({ title: key, items: list }))
    .slice(0, 20);
}
