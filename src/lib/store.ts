import { useSyncExternalStore } from "react";
import type { Resource } from "./types";

export interface Collection {
  id: string;
  name: string;
  createdAt: string;
  items: Resource[];
}

/** One browser-native download started from OpenVault (history only — the browser owns the transfer). */
export interface DownloadEntry {
  id: string;
  title: string;
  url: string;
  kind: "zip" | "release" | "asset" | "media" | "clone";
  at: string;
  source?: string;
  size?: number;
}

export interface VaultState {
  bookmarks: Resource[];
  recent: Resource[];
  history: string[];
  collections: Collection[];
  /** Personal note per `${source}:${id}`. */
  notes: Record<string, string>;
  /** Personal tags per `${source}:${id}`. */
  tags: Record<string, string[]>;
  downloads: DownloadEntry[];
}

const KEY = "openvault:v1";
const EMPTY: VaultState = {
  bookmarks: [],
  recent: [],
  history: [],
  collections: [],
  notes: {},
  tags: {},
  downloads: [],
};

export function resourceKey(resource: Pick<Resource, "source" | "id">): string {
  return `${resource.source}:${resource.id}`;
}

function read(): VaultState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as Partial<VaultState>;
    return {
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
      recent: Array.isArray(parsed.recent) ? parsed.recent : [],
      history: Array.isArray(parsed.history) ? parsed.history : [],
      collections: Array.isArray(parsed.collections) ? parsed.collections : [],
      notes: parsed.notes && typeof parsed.notes === "object" ? parsed.notes : {},
      tags: parsed.tags && typeof parsed.tags === "object" ? parsed.tags : {},
      downloads: Array.isArray(parsed.downloads) ? parsed.downloads : [],
    };
  } catch {
    return EMPTY;
  }
}

let state: VaultState = read();
const listeners = new Set<() => void>();

function commit(next: VaultState) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage full or disabled: keep working in memory for this session.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useVault(): VaultState {
  return useSyncExternalStore(subscribe, () => state);
}

export function isBookmarked(current: VaultState, resource: Pick<Resource, "source" | "id">): boolean {
  const key = resourceKey(resource);
  return current.bookmarks.some((item) => resourceKey(item) === key);
}

export function toggleBookmark(resource: Resource) {
  const key = resourceKey(resource);
  const exists = state.bookmarks.some((item) => resourceKey(item) === key);
  commit({
    ...state,
    bookmarks: exists ? state.bookmarks.filter((item) => resourceKey(item) !== key) : [resource, ...state.bookmarks],
  });
}

export function addRecent(resource: Resource) {
  const key = resourceKey(resource);
  if (state.recent[0] && resourceKey(state.recent[0]) === key) return;
  commit({
    ...state,
    recent: [resource, ...state.recent.filter((item) => resourceKey(item) !== key)].slice(0, 16),
  });
}

export function addHistory(query: string) {
  const q = query.trim();
  if (q.length < 2) return;
  commit({
    ...state,
    history: [q, ...state.history.filter((item) => item.toLowerCase() !== q.toLowerCase())].slice(0, 10),
  });
}

export function clearHistory() {
  commit({ ...state, history: [] });
}

export function createCollection(name: string): string {
  const id = `col_${Date.now().toString(36)}`;
  commit({
    ...state,
    collections: [{ id, name: name.trim() || "Untitled collection", createdAt: new Date().toISOString(), items: [] }, ...state.collections],
  });
  return id;
}

export function deleteCollection(id: string) {
  commit({ ...state, collections: state.collections.filter((collection) => collection.id !== id) });
}

export function toggleInCollection(collectionId: string, resource: Resource) {
  const key = resourceKey(resource);
  commit({
    ...state,
    collections: state.collections.map((collection) => {
      if (collection.id !== collectionId) return collection;
      const exists = collection.items.some((item) => resourceKey(item) === key);
      return {
        ...collection,
        items: exists ? collection.items.filter((item) => resourceKey(item) !== key) : [resource, ...collection.items],
      };
    }),
  });
}

export function renameCollection(id: string, name: string) {
  const next = name.trim();
  if (!next) return;
  commit({
    ...state,
    collections: state.collections.map((collection) =>
      collection.id === id ? { ...collection, name: next } : collection,
    ),
  });
}

export function setNote(resource: Pick<Resource, "source" | "id">, text: string) {
  const key = resourceKey(resource);
  const notes = { ...state.notes };
  if (text.trim()) notes[key] = text;
  else delete notes[key];
  commit({ ...state, notes });
}

export function setPersonalTags(resource: Pick<Resource, "source" | "id">, tags: string[]) {
  const key = resourceKey(resource);
  const clean = [...new Set(tags.map((tag) => tag.trim().toLowerCase()).filter(Boolean))].slice(0, 12);
  const next = { ...state.tags };
  if (clean.length) next[key] = clean;
  else delete next[key];
  commit({ ...state, tags: next });
}

export function addDownload(entry: Omit<DownloadEntry, "id" | "at">) {
  const record: DownloadEntry = { ...entry, id: `dl_${Date.now().toString(36)}`, at: new Date().toISOString() };
  commit({ ...state, downloads: [record, ...state.downloads].slice(0, 60) });
}

export function clearDownloads() {
  commit({ ...state, downloads: [] });
}

const EXPORT_APP = "openvault";
const EXPORT_VERSION = 3;

export function exportVault(): string {
  return JSON.stringify(
    { app: EXPORT_APP, version: EXPORT_VERSION, exportedAt: new Date().toISOString(), ...state },
    null,
    2,
  );
}

function isResource(value: unknown): value is Resource {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<Resource>;
  return (
    typeof item.id === "string" &&
    item.id.length > 0 &&
    typeof item.title === "string" &&
    typeof item.url === "string" &&
    /^https?:\/\//.test(item.url)
  );
}

/** Merge an exported file back into the vault. Returns the number of imported records. */
export function importVault(raw: string): number {
  let parsed: Partial<VaultState> & { app?: string };
  try {
    parsed = JSON.parse(raw) as Partial<VaultState> & { app?: string };
  } catch {
    throw new Error("That file is not valid JSON.");
  }
  if (!parsed || typeof parsed !== "object" || parsed.app !== EXPORT_APP) {
    throw new Error("That file was not exported by OpenVault.");
  }

  const resources = (value: unknown): Resource[] =>
    Array.isArray(value) ? value.filter(isResource) : [];
  const mergeResources = (a: Resource[], b: Resource[]) => {
    const seen = new Set(a.map(resourceKey));
    return [...a, ...b.filter((item) => !seen.has(resourceKey(item)))];
  };

  const incomingCollections = Array.isArray(parsed.collections) ? parsed.collections : [];
  let counter = 0;
  const collections = [...state.collections];
  for (const collection of incomingCollections) {
    if (!collection || typeof collection.name !== "string") continue;
    const exists = collections.some((item) => item.id === collection.id);
    collections.push({
      id: exists ? `col_${Date.now().toString(36)}_${counter++}` : collection.id,
      name: collection.name,
      createdAt: collection.createdAt ?? new Date().toISOString(),
      items: resources(collection.items),
    });
  }

  const notes = { ...state.notes };
  if (parsed.notes && typeof parsed.notes === "object") {
    for (const [key, text] of Object.entries(parsed.notes)) {
      if (typeof text === "string" && text.trim()) notes[key] = text;
    }
  }
  const tags = { ...state.tags };
  if (parsed.tags && typeof parsed.tags === "object") {
    for (const [key, list] of Object.entries(parsed.tags)) {
      if (Array.isArray(list)) tags[key] = [...new Set(list.filter((tag) => typeof tag === "string"))];
    }
  }

  const imported = resources(parsed.bookmarks);
  const history = Array.isArray(parsed.history) ? parsed.history.filter((item) => typeof item === "string") : [];
  const downloads = Array.isArray(parsed.downloads) ? parsed.downloads.filter((entry) => entry && entry.url) : [];

  commit({
    bookmarks: mergeResources(state.bookmarks, imported),
    recent: mergeResources(state.recent, resources(parsed.recent)).slice(0, 16),
    history: [...new Set([...state.history, ...history])].slice(0, 10),
    collections,
    notes,
    tags,
    downloads: [...downloads, ...state.downloads].slice(0, 60),
  });

  return imported.length + incomingCollections.length;
}
