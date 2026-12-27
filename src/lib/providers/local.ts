import { getJSON } from "../http";
import type { DataFile, Resource } from "../types";

/** JSON snapshots committed by scripts/collect.mjs (see .github/workflows/collect.yml). */
export const LOCAL_FILES = [
  "prompts.json",
  "skills.json",
  "tools.json",
  "ai.json",
  "hacking.json",
  "scripts.json",
  "apps.json",
  "opensource.json",
  "developers.json",
  "app-store.json",
  "games.json",
  "mcp-servers.json",
  "ai-agents.json",
  "prompt-library.json",
  "huggingface-models.json",
  "huggingface-datasets.json",
  "huggingface-spaces.json",
  "games-itch.json",
  "games-freetogame.json",
  "games-deals.json",
  "apps-winget.json",
  "apps-homebrew.json",
  "games-steam.json",
  "ps4.json",
  "ps4-games.json",
  "ps5.json",
  "ps5-games.json",
  "games-android.json",
  "games-ios.json",
  "games-gog.json",
  "apps-flathub.json",
] as const;

const NON_GITHUB_FILES = new Set<string>([
  "games-itch.json",
  "games-freetogame.json",
  "games-deals.json",
  "apps-winget.json",
  "apps-homebrew.json",
  "games-steam.json",
  "ps4.json",
  "ps4-games.json",
  "ps5.json",
  "ps5-games.json",
  "games-android.json",
  "games-ios.json",
  "games-gog.json",
  "apps-flathub.json",
]);

export const GITHUB_FILES = LOCAL_FILES.filter(
  (file) => !file.startsWith("huggingface-") && !NON_GITHUB_FILES.has(file),
);

export interface LocalIndex {
  items: Resource[];
  files: Record<string, DataFile>;
  demo: boolean;
  generatedAt: string;
}

function isResource(value: unknown): value is Resource {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<Resource>;
  return (
    typeof item.id === "string" &&
    item.id.length > 0 &&
    typeof item.title === "string" &&
    typeof item.url === "string" &&
    item.url.startsWith("http") &&
    typeof item.description === "string"
  );
}

export function dataUrl(file: string): string {
  return `${import.meta.env.BASE_URL}data/${file}`;
}

async function readFile(file: string): Promise<DataFile> {
  const fallback: DataFile = {
    generatedAt: "",
    source: "unavailable",
    note: `Could not load ${file}.`,
    items: [],
  };
  try {
    const data = await getJSON<DataFile>(dataUrl(file), { ttl: 60 * 60 * 1000 });
    return {
      ...data,
      items: Array.isArray(data.items) ? data.items.filter(isResource) : [],
    };
  } catch {
    return fallback;
  }
}

let cache: Promise<LocalIndex> | null = null;
/** Read one snapshot on demand (used for the trending "rising" file, which is not part of the main index). */
export function loadSnapshot(file: string): Promise<DataFile> {
  return readFile(file);
}

/** Read an auxiliary JSON file whose shape is not a DataFile (alternatives, health, history). */
export async function loadAux<T>(file: string): Promise<T | null> {
  try {
    return await getJSON<T>(dataUrl(file), { ttl: 60 * 60 * 1000 });
  } catch {
    return null;
  }
}

export function loadLocal(): Promise<LocalIndex> {
  if (cache) return cache;
  cache = (async () => {
    const files: Record<string, DataFile> = {};
    const items: Resource[] = [];
    let demo = false;
    let generatedAt = "";

    const loaded = await Promise.all(LOCAL_FILES.map(async (file) => [file, await readFile(file)] as const));
    const indexByKey = new Map<string, number>();
    for (const [file, data] of loaded) {
      files[file] = data;
      if (data.demo) demo = true;
      if (data.generatedAt > generatedAt) generatedAt = data.generatedAt;
      for (const item of data.items) {
        const key = `${item.source}:${item.id}`;
        const existingIndex = indexByKey.get(key);
        if (existingIndex !== undefined) {
          // The same cross-gen PlayStation product is listed in both the
          // PS4 and PS5 snapshots: keep one card, union its platforms
          // and tags so both platform filters find it.
          const existing = items[existingIndex];
          items[existingIndex] = {
            ...existing,
            platforms: [...new Set([...(existing.platforms ?? []), ...(item.platforms ?? [])])],
            tags: [...new Set([...(existing.tags ?? []), ...(item.tags ?? [])])],
          };
          continue;
        }
        indexByKey.set(key, items.length);
        items.push(item);
      }
    }
    return { items, files, demo, generatedAt };
  })();
  return cache;
}
