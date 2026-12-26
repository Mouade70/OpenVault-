import { getJSON } from "./http";

/** GitHub release metadata. Only public repositories are queried. */
export interface ReleaseAsset {
  name: string;
  size: number;
  url: string;
  downloadCount: number;
}

export interface Release {
  tag: string;
  name: string;
  publishedAt: string;
  url: string;
  prerelease: boolean;
  assets: ReleaseAsset[];
}

interface RawRelease {
  tag_name: string;
  name: string | null;
  published_at: string | null;
  html_url: string;
  prerelease: boolean;
  assets?: { name: string; size: number; browser_download_url: string; download_count: number }[];
}

const API = "https://api.github.com";

export function isRepoName(repo?: string): repo is string {
  return typeof repo === "string" && /^[\w.-]+\/[\w.-]+$/.test(repo);
}

function normalize(raw: RawRelease): Release {
  return {
    tag: raw.tag_name,
    name: raw.name?.trim() || raw.tag_name,
    publishedAt: raw.published_at ?? "",
    url: raw.html_url,
    prerelease: raw.prerelease,
    assets: (raw.assets ?? []).map((asset) => ({
      name: asset.name,
      size: asset.size,
      url: asset.browser_download_url,
      downloadCount: asset.download_count,
    })),
  };
}

export async function getLatestRelease(repo: string, signal?: AbortSignal): Promise<Release | null> {
  try {
    const raw = await getJSON<RawRelease>(`${API}/repos/${repo}/releases/latest`, {
      signal,
      ttl: 15 * 60 * 1000,
    });
    return normalize(raw);
  } catch {
    return null;
  }
}

export async function getReleases(repo: string, signal?: AbortSignal): Promise<Release[]> {
  try {
    const raw = await getJSON<RawRelease[]>(`${API}/repos/${repo}/releases?per_page=8`, {
      signal,
      ttl: 15 * 60 * 1000,
    });
    return raw.map(normalize);
  } catch {
    return [];
  }
}

interface RawReadme {
  content?: string;
  encoding?: string;
  html_url?: string;
  path?: string;
  size?: number;
}

export interface Readme {
  text: string;
  url: string;
  /** Directory containing the README in the repo ("" for root). */
  basePath: string;
  truncated: boolean;
}

const README_LIMIT = 120_000;

/** README markdown source. Decoded from base64; rendered (sanitized) by the Markdown component. */
export async function getReadme(repo: string, signal?: AbortSignal): Promise<Readme | null> {
  try {
    const raw = await getJSON<RawReadme>(`${API}/repos/${repo}/readme`, { signal, ttl: 60 * 60 * 1000 });
    if (!raw.content) return null;
    const binary = atob(raw.content.replace(/\s/g, ""));
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const text = new TextDecoder("utf-8").decode(bytes);
    const path = raw.path ?? "README.md";
    return {
      text: text.slice(0, README_LIMIT),
      url: raw.html_url ?? `https://github.com/${repo}`,
      basePath: path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "",
      truncated: text.length > README_LIMIT,
    };
  } catch {
    return null;
  }
}

/** Default-branch source archive. GitHub redirects /archive/HEAD.zip to the real branch. */
export function zipUrl(repo: string): string {
  return `https://github.com/${repo}/archive/HEAD.zip`;
}

export function cloneCommand(repo: string): string {
  return `git clone https://github.com/${repo}.git`;
}

export function formatBytes(bytes?: number): string {
  if (typeof bytes !== "number" || !Number.isFinite(bytes) || bytes <= 0) return "—";
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value.toFixed(value >= 10 || unit === 0 ? 0 : 1)} ${units[unit]}`;
}
