import Fuse from "fuse.js";
import type { Resource, Source } from "./types";

const options = {
  keys: [
    { name: "title", weight: 0.5 },
    { name: "owner", weight: 0.15 },
    { name: "description", weight: 0.25 },
    { name: "tags", weight: 0.1 },
  ],
  threshold: 0.36,
  ignoreLocation: true,
  minMatchCharLength: 2,
  includeScore: true,
};

let fuse: Fuse<Resource> | null = null;
let indexed: Resource[] | null = null;

export function setSearchIndex(items: Resource[]) {
  if (indexed === items) return;
  indexed = items;
  fuse = new Fuse(items, options);
}

/** Fuzzy search over the locally available JSON corpus (instant, no network). */
export function searchLocal(query: string, limit = 60): Resource[] {
  const q = query.trim();
  if (!q || !fuse) return indexed ? indexed.slice(0, limit) : [];
  return fuse
    .search(q, { limit })
    .map((result) => result.item);
}

/** Fuzzy search restricted to an already-filtered subset (one category, one list). */
const scoped = new WeakMap<Resource[], Fuse<Resource>>();

export function searchWithin(items: Resource[], query: string, limit = 200): Resource[] {
  const q = query.trim();
  if (!q) return items.slice(0, limit);
  let engine = scoped.get(items);
  if (!engine) {
    engine = new Fuse(items, options);
    scoped.set(items, engine);
  }
  return engine.search(q, { limit }).map((result) => result.item);
}

export function filterResources(
  items: Resource[],
  filters: { sources?: Source[]; tags?: string[]; kind?: string },
): Resource[] {
  return items.filter((item) => {
    if (filters.sources?.length && !filters.sources.includes(item.source)) return false;
    if (filters.kind && item.kind !== filters.kind) return false;
    if (filters.tags?.length && !filters.tags.every((tag) => item.tags.includes(tag))) return false;
    return true;
  });
}

export function topTags(items: Resource[], limit = 14): { tag: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    for (const tag of item.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts.entries()]
    .filter(([tag]) => tag.length > 1 && tag.length < 24)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([tag, count]) => ({ tag, count }));
}

/**
 * Neighbours scored by shared tags and category. Calculated from the local index,
 * not an upstream recommendation: the UI labels it as such.
 */
export function similarTo(resource: Resource, items: Resource[], limit = 3): Resource[] {
  const tags = new Set(resource.tags.map((tag) => tag.toLowerCase()));
  return items
    .filter((item) => !(item.source === resource.source && item.id === resource.id))
    .map((item) => {
      const shared = item.tags.filter((tag) => tags.has(tag.toLowerCase())).length;
      const score = shared * 3 + (item.category === resource.category ? 2 : 0) + (item.kind === resource.kind ? 1 : 0);
      return { item, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.item);
}

export type SortKey = "relevance" | "stars" | "forks" | "downloads" | "likes" | "updated" | "created" | "name";

export function sortResources(items: Resource[], key: SortKey): Resource[] {
  if (key === "relevance") return items;
  const copy = [...items];
  const num = (value?: number) => (typeof value === "number" ? value : -1);
  switch (key) {
    case "stars":
      return copy.sort((a, b) => num(b.stars) - num(a.stars));
    case "forks":
      return copy.sort((a, b) => num(b.forks) - num(a.forks));
    case "downloads":
      return copy.sort((a, b) => num(b.downloads) - num(a.downloads));
    case "likes":
      return copy.sort((a, b) => num(b.likes) - num(a.likes));
    case "updated":
      return copy.sort((a, b) => (b.updated ?? "").localeCompare(a.updated ?? ""));
    case "created":
      return copy.sort((a, b) => (b.created ?? "").localeCompare(a.created ?? ""));
    case "name":
      return copy.sort((a, b) => a.title.localeCompare(b.title));
  }
}
