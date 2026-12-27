import type { Resource } from "./types";
import type { VaultState } from "./store";

/** Open-source detection from real licence/source data only. */
const OPEN_LICENSE = /(mit|apache|gpl|lgpl|agpl|mpl|bsd|epl|eupl|isc|unlicense|cc0|wtfpl|zlib|artistic|ofl)/i;
const OPEN_SOURCES = new Set(["flathub", "fdroid", "github"]);
export function isOpenSource(item: Resource): boolean {
  if (item.license) return OPEN_LICENSE.test(item.license) && !/proprietary/i.test(item.license);
  return OPEN_SOURCES.has(item.source) && item.kind === "app";
}

export function savingsOf(item: Resource): number | null {
  if (typeof item.savings === "number" && item.savings > 0) return Math.round(item.savings);
  if (typeof item.price === "number" && typeof item.normalPrice === "number" && item.normalPrice > item.price && item.normalPrice > 0)
    return Math.round((1 - item.price / item.normalPrice) * 100);
  return null;
}
export const isDeal = (i: Resource) => savingsOf(i) !== null;
export const isFree = (i: Resource) => i.price === 0;

/** Deal quality: discount depth + rating strength + price value. 0..100. */
export function dealScore(item: Resource): number {
  const s = savingsOf(item) ?? 0;
  const rating = item.rating ? (item.rating <= 5 ? item.rating * 20 : item.rating) : 50;
  const popularity = Math.min(20, Math.log10((item.ratingCount ?? 0) + 1) * 4);
  const cheap = typeof item.price === "number" ? Math.max(0, 15 - item.price / 4) : 0;
  return Math.round(Math.min(100, s * 0.55 + rating * 0.25 + popularity + cheap));
}

export interface Recommendation { item: Resource; score: number; reasons: string[] }

/**
 * Local smart algorithm. Signals: saved items (strong), recently viewed,
 * search history terms, shared tags/category/genre/store groups, rating,
 * free/discounted, freshness, open-source. Every pick carries its reasons;
 * nothing leaves the device.
 */
export function recommend(items: Resource[], vault: VaultState, limit = 12): Recommendation[] {
  const saved = vault.bookmarks;
  const recent = vault.recent;
  const known = new Set([...saved, ...recent].map((i) => `${i.source}:${i.id}`));
  const tagWeight = new Map<string, number>();
  const catWeight = new Map<string, number>();
  const bump = (list: Resource[], w: number) => {
    for (const i of list) {
      catWeight.set(i.category, (catWeight.get(i.category) ?? 0) + w);
      for (const t of [...(i.tags ?? []), ...(i.store ?? []), i.genre ?? ""].filter(Boolean))
        tagWeight.set(t.toLowerCase(), (tagWeight.get(t.toLowerCase()) ?? 0) + w);
    }
  };
  bump(saved, 3); bump(recent, 1.5);
  const historyTerms = vault.history.flatMap((h) => h.toLowerCase().split(/\s+/)).filter((t) => t.length > 2);
  const now = Date.now();
  const scored: Recommendation[] = [];
  for (const item of items) {
    if (known.has(`${item.source}:${item.id}`)) continue;
    let score = 0; const reasons: string[] = [];
    const cw = catWeight.get(item.category) ?? 0;
    if (cw) { score += Math.min(24, cw * 4); }
    const shared = [...(item.tags ?? []), ...(item.store ?? []), item.genre ?? ""]
      .filter(Boolean).map((t) => t.toLowerCase()).filter((t) => tagWeight.has(t));
    if (shared.length) {
      score += Math.min(36, shared.reduce((s, t) => s + (tagWeight.get(t) ?? 0) * 3, 0));
      const anchor = saved.find((s) => (s.tags ?? []).some((t) => shared.includes(t.toLowerCase())));
      reasons.push(anchor ? `Because you saved ${anchor.title}` : `Matches your ${shared[0]} interest`);
    } else if (cw && saved.length) reasons.push("Same area as your saved items");
    const hay = `${item.title} ${item.description} ${(item.tags ?? []).join(" ")}`.toLowerCase();
    const hist = historyTerms.filter((t) => hay.includes(t));
    if (hist.length) { score += hist.length * 6; reasons.push(`Related to your search “${hist[0]}”`); }
    const rating = item.rating ? (item.rating <= 5 ? item.rating * 20 : item.rating) : null;
    if (rating) { score += rating * 0.18; if (rating >= 85) reasons.push("Highly rated"); }
    if (item.stars) score += Math.min(14, Math.log10(item.stars + 1) * 3);
    if (isFree(item)) { score += 8; reasons.push("Free"); }
    const sv = savingsOf(item);
    if (sv) { score += sv * 0.2; reasons.push(`${sv}% off right now`); }
    if (isOpenSource(item) && item.kind === "app") { score += 5; reasons.push("Open source"); }
    if (item.updated) {
      const ageDays = (now - Date.parse(item.updated)) / 86400000;
      if (ageDays >= 0 && ageDays < 90) { score += 6; reasons.push("Recently updated"); }
    }
    if (!saved.length && !recent.length && !historyTerms.length) {
      // Cold start: quality + value only, honestly labelled.
      if (rating && rating >= 85 && !reasons.includes("Highly rated")) reasons.push("Highly rated");
      if (!reasons.length) reasons.push("Popular in the catalogue");
    }
    if (score > 8) scored.push({ item, score: Math.round(score), reasons: [...new Set(reasons)].slice(0, 3) });
  }
  // Diversity: at most 4 per category in the final list.
  scored.sort((a, b) => b.score - a.score);
  const perCat = new Map<string, number>(); const out: Recommendation[] = [];
  for (const r of scored) {
    const n = perCat.get(r.item.category) ?? 0;
    if (n >= 4) continue;
    perCat.set(r.item.category, n + 1); out.push(r);
    if (out.length >= limit) break;
  }
  return out;
}
