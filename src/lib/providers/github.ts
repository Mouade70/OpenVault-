import { getJSON } from "../http";
import type { Resource } from "../types";

const API = "https://api.github.com";

interface GhRepo {
  id: number;
  name: string;
  full_name: string;
  html_url: string;
  homepage: string | null;
  description: string | null;
  owner: { login: string };
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  language: string | null;
  topics: string[];
  license: { spdx_id: string | null; name: string } | null;
  pushed_at: string;
  created_at: string;
  updated_at: string;
  archived: boolean;
  fork: boolean;
}

function safeUrl(value?: string | null): string | undefined {
  if (!value) return undefined;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.href : undefined;
  } catch {
    return undefined;
  }
}

export function normalizeRepo(repo: GhRepo): Resource {
  return {
    id: repo.full_name,
    source: "github",
    kind: "repo",
    category: "opensource",
    title: repo.name,
    owner: repo.owner?.login ?? repo.full_name.split("/")[0],
    description: repo.description?.trim() || "No description provided by the repository owner.",
    url: repo.html_url,
    homepage: safeUrl(repo.homepage),
    tags: (repo.topics ?? []).slice(0, 8),
    license: repo.license?.spdx_id && repo.license.spdx_id !== "NOASSERTION" ? repo.license.spdx_id : undefined,
    language: repo.language ?? undefined,
    stars: repo.stargazers_count,
    forks: repo.forks_count,
    issues: repo.open_issues_count,
    updated: repo.pushed_at || repo.updated_at,
    created: repo.created_at,
  };
}

export type RepoSort = "stars" | "forks" | "updated" | "new";

export interface RepoQuery {
  text?: string;
  topic?: string;
  language?: string;
  license?: string;
  minStars?: number;
  sort?: RepoSort;
  page?: number;
  perPage?: number;
  signal?: AbortSignal;
}

export function buildQuery(query: RepoQuery): string {
  const parts: string[] = [];
  if (query.text?.trim()) parts.push(query.text.trim());
  if (query.topic?.trim()) parts.push(`topic:${query.topic.trim()}`);
  if (query.language?.trim()) parts.push(`language:"${query.language.trim()}"`);
  if (query.license?.trim()) parts.push(`license:${query.license.trim()}`);
  if (query.minStars && query.minStars > 0) parts.push(`stars:>=${query.minStars}`);
  parts.push("archived:false", "fork:false");
  return parts.join(" ");
}

export async function searchRepos(query: RepoQuery): Promise<{ items: Resource[]; total: number }> {
  const perPage = Math.min(query.perPage ?? 24, 50);
  const page = Math.max(query.page ?? 1, 1);
  const sort = query.sort ?? "stars";
  const params = new URLSearchParams({
    q: buildQuery(query),
    order: "desc",
    per_page: String(perPage),
    page: String(page),
  });
  // "new" has no dedicated search sort, so narrow by creation date and sort by stars.
  if (sort === "new") {
    params.set("q", `${params.get("q")} created:>=${isoDaysAgo(180)}`);
    params.set("sort", "stars");
  } else {
    params.set("sort", sort);
  }

  const data = await getJSON<{ total_count: number; items: GhRepo[] }>(
    `${API}/search/repositories?${params}`,
    { signal: query.signal, ttl: 5 * 60 * 1000 },
  );
  return {
    items: data.items.map(normalizeRepo),
    total: data.total_count,
  };
}

export async function getRepo(id: string, signal?: AbortSignal): Promise<Resource> {
  const repo = await getJSON<GhRepo>(`${API}/repos/${id}`, { signal, ttl: 15 * 60 * 1000 });
  return normalizeRepo(repo);
}

function isoDaysAgo(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
}

/** Languages offered in the filter bar. Kept short on purpose. */
export const LANGUAGES = [
  "TypeScript",
  "JavaScript",
  "Python",
  "Rust",
  "Go",
  "C++",
  "Java",
  "C",
  "Shell",
  "Swift",
  "Kotlin",
];

export const LICENSES = ["mit", "apache-2.0", "gpl-3.0", "agpl-3.0", "bsd-3-clause", "mpl-2.0", "unlicense"];
