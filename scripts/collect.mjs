#!/usr/bin/env node
/**
 * OpenVault data collector.
 *
 * Pulls public metadata from the GitHub REST API and the Hugging Face Hub API,
 * validates + normalizes every record, and writes the JSON snapshots the static
 * site reads at runtime.
 *
 * Usage:
 *   GITHUB_TOKEN=... node scripts/collect.mjs
 *
 * Tokens are read from the environment only. They are never written to disk.
 * Optional: HF_TOKEN raises Hugging Face rate limits, GH_TOKEN is an alias.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DATA_DIR = join(ROOT, "public", "data");
const GH_TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "";
const HF_TOKEN = process.env.HF_TOKEN || "";
const NOW = new Date().toISOString();
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/* ------------------------------------------------------------------ GitHub */

const HEADERS = {
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
  "User-Agent": "openvault-collector",
  ...(GH_TOKEN ? { Authorization: `Bearer ${GH_TOKEN}` } : {}),
};

async function gh(path, params) {
  const url = `https://api.github.com${path}?${new URLSearchParams(params)}`;
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await fetch(url, { headers: HEADERS });
    if (response.ok) return response.json();
    if (response.status === 403 || response.status === 429) {
      const reset = Number(response.headers.get("x-ratelimit-reset") ?? 0) * 1000;
      const wait = Math.min(Math.max(reset - Date.now(), 2000), 60_000);
      console.warn(`  rate limited (${response.status}), waiting ${Math.round(wait / 1000)}s`);
      await sleep(wait);
      continue;
    }
    throw new Error(`GitHub ${path} -> HTTP ${response.status}`);
  }
  throw new Error(`GitHub ${path} still rate limited after retries`);
}

function normalizeRepo(repo, category) {
  if (!repo || !repo.full_name || repo.archived || repo.fork) return null;
  return {
    id: repo.full_name,
    source: "github",
    kind: "repo",
    category,
    title: repo.name,
    owner: repo.owner?.login ?? repo.full_name.split("/")[0],
    description: (repo.description || "").trim() || "No description provided by the repository owner.",
    url: repo.html_url,
    ...(typeof repo.homepage === "string" && /^https?:\/\//i.test(repo.homepage) ? { homepage: repo.homepage } : {}),
    tags: (repo.topics ?? []).slice(0, 8),
    ...(repo.license?.spdx_id && repo.license.spdx_id !== "NOASSERTION"
      ? { license: repo.license.spdx_id }
      : {}),
    ...(repo.language ? { language: repo.language } : {}),
    stars: repo.stargazers_count,
    forks: repo.forks_count,
    issues: repo.open_issues_count,
    updated: repo.pushed_at || repo.updated_at,
    created: repo.created_at,
  };
}

const HARVESTS = [
  { file: "ai.json", category: "ai", label: "AI & LLM projects", queries: [
    { q: "topic:llm stars:>3000", sort: "stars" },
    { q: "topic:ai-agents stars:>800", sort: "stars" },
    { q: "topic:llmops stars:>1000", sort: "stars" },
    { q: "topic:generative-ai stars:>5000", sort: "stars" },
  ]},
  { file: "skills.json", category: "skills", label: "agent skills", queries: [
    { q: "topic:agent-skills", sort: "stars" },
    { q: "topic:claude-skills", sort: "stars" },
    { q: "topic:claude-code-skills", sort: "stars" },
    { q: "topic:mcp-skills", sort: "stars" },
  ]},
  { file: "tools.json", category: "tools", label: "developer tools", queries: [
    { q: "topic:developer-tools stars:>3000", sort: "stars" },
    { q: "topic:cli stars:>8000", sort: "stars" },
    { q: "topic:terminal stars:>3000", sort: "stars" },
  ]},
  { file: "hacking.json", category: "hacking", label: "security projects", queries: [
    { q: "topic:cybersecurity stars:>1500", sort: "stars" },
    { q: "topic:penetration-testing stars:>800", sort: "stars" },
    { q: "topic:malware-analysis stars:>300", sort: "stars" },
    { q: "topic:bug-bounty stars:>500", sort: "stars" },
    { q: "topic:threat-hunting stars:>300", sort: "stars" },
  ]},
  { file: "scripts.json", category: "scripts", label: "automation scripts", queries: [
    { q: "topic:dotfiles stars:>6000", sort: "stars" },
    { q: "topic:shell-script stars:>300", sort: "stars" },
    { q: "topic:bash-script stars:>100", sort: "stars" },
    { q: "topic:automation-scripts stars:>50", sort: "stars" },
  ]},
  { file: "apps.json", category: "apps", label: "open-source apps", queries: [
    { q: "topic:desktop-app stars:>5000", sort: "stars" },
    { q: "topic:android-app stars:>8000", sort: "stars" },
  ]},
  { file: "opensource.json", category: "opensource", label: "open-source projects", queries: [
    { q: "topic:awesome stars:>30000", sort: "stars" },
    { q: "topic:self-hosted stars:>8000", sort: "stars" },
  ]},
  { file: "developers.json", category: "developers", label: "developer resources", queries: [
    { q: "topic:roadmap stars:>5000", sort: "stars" },
    { q: "topic:interview stars:>8000", sort: "stars" },
    { q: "topic:learning stars:>5000", sort: "stars" },
  ]},
  { file: "prompts.json", category: "prompts", label: "prompt libraries", queries: [
    { q: "prompt-engineering in:name,description stars:>1000", sort: "stars" },
    { q: "topic:prompt-engineering stars:>300", sort: "stars" },
    { q: "topic:prompts stars:>1000", sort: "stars" },
  ]},
];

const PER_QUERY = 24;

async function collectGitHub() {
  const seen = new Set();
  const pushed = new Map();
  const results = {};

  // One extra pass: newly created projects, used by the Trending page's "Rising" list.
  const risingQuery = {
    q: `stars:>80 created:>=${new Date(Date.now() - 180 * 86_400_000).toISOString().slice(0, 10)}`,
    sort: "stars",
  };

  for (const harvest of HARVESTS) {
    const items = [];
    for (const query of harvest.queries) {
      process.stdout.write(`  github ${harvest.category}: ${query.q}\n`);
      let data;
      try {
        data = await gh("/search/repositories", { q: query.q, sort: query.sort, order: "desc", per_page: PER_QUERY, page: 1 });
      } catch (error) {
        console.warn(`    skipped: ${error.message}`);
        continue;
      }
      for (const repo of data.items ?? []) {
        if (seen.has(repo.full_name)) {
          // Repos already filed under another category keep their first category.
          continue;
        }
        const item = normalizeRepo(repo, harvest.category);
        if (!item) continue;
        seen.add(repo.full_name);
        items.push(item);
      }
      await sleep(2200);
    }
    pushed.set(harvest.file, { items, label: harvest.label });
  }

  process.stdout.write(`  github rising: ${risingQuery.q}\n`);
  try {
    const data = await gh("/search/repositories", { ...risingQuery, order: "desc", per_page: 30, page: 1 });
    const rising = [];
    for (const repo of data.items ?? []) {
      const item = normalizeRepo(repo, "opensource");
      if (item && !seen.has(repo.full_name)) rising.push(item);
    }
    pushed.set("github-trending.json", { items: rising, label: "recently created repositories" });
  } catch (error) {
    console.warn(`    skipped rising: ${error.message}`);
  }

  return pushed;
}

/* ------------------------------------------------------------ Hugging Face */

const HF_HEADERS = {
  Accept: "application/json",
  "User-Agent": "openvault-collector",
  ...(HF_TOKEN ? { Authorization: `Bearer ${HF_TOKEN}` } : {}),
};

const PIPELINE_LABELS = {
  "text-generation": "Text generation",
  "text2text-generation": "Text generation",
  "image-text-to-text": "Multimodal",
  "any-to-any": "Multimodal",
  "text-to-image": "Image generation",
  "image-to-image": "Image generation",
  "text-to-video": "Video",
  "text-to-audio": "Audio",
  "text-to-speech": "Audio",
  "automatic-speech-recognition": "Audio",
  "feature-extraction": "Embeddings",
  "sentence-similarity": "Embeddings",
  "text-classification": "Classification",
  "image-classification": "Vision",
  "object-detection": "Vision",
};

function pipelineLabel(tag) {
  if (!tag) return "";
  return PIPELINE_LABELS[tag] ?? tag.replace(/-/g, " ");
}

async function hf(path) {
  const response = await fetch(`https://huggingface.co/api/${path}`, { headers: HF_HEADERS });
  if (!response.ok) throw new Error(`Hugging Face ${path} -> HTTP ${response.status}`);
  return response.json();
}

function normalizeHub(item, type) {
  if (!item || typeof item.id !== "string" || item.private) return null;
  const [first, ...rest] = item.id.split("/");
  const author = item.author ?? (rest.length ? first : undefined);
  const title = rest.length ? rest.join("/") : item.id;
  const tags = (item.tags ?? []).filter((tag) => !tag.includes(":")).slice(0, 8);
  const isSpace = type === "spaces";

  const descriptor =
    type === "datasets"
      ? "Dataset"
      : isSpace
        ? `${(item.sdk ?? "web").replace(/\b\w/g, (c) => c.toUpperCase())} Space`
        : item.pipeline_tag
          ? `${pipelineLabel(item.pipeline_tag)} model`
          : "Model";
  const clean =
    `${descriptor}${author ? ` by ${author}` : ""}` +
    (type === "models" && item.library_name ? `, built with ${item.library_name}` : "") +
    ".";

  return {
    id: item.id,
    source: "huggingface",
    kind: isSpace ? "space" : type === "datasets" ? "dataset" : "model",
    category: "huggingface",
    title,
    ...(author ? { owner: author } : {}),
    description: clean,
    url: `https://huggingface.co/${type === "models" ? "" : type + "/"}${item.id}`,
    tags,
    ...(typeof item.downloads === "number" ? { downloads: item.downloads } : {}),
    ...(typeof item.likes === "number" ? { likes: item.likes } : {}),
    ...(type === "models" && item.pipeline_tag ? { pipeline: item.pipeline_tag } : {}),
    ...(type === "models" && item.library_name ? { library: item.library_name } : {}),
    ...(isSpace && item.sdk ? { library: item.sdk } : {}),
    ...(isSpace && (item.runtime?.hardware?.current || item.runtime?.stage)
      ? { runtime: item.runtime?.hardware?.current ?? item.runtime?.stage }
      : {}),
    ...(item.lastModified ? { updated: item.lastModified } : {}),
    ...(item.createdAt ? { created: item.createdAt } : {}),
  };
}

async function collectHub(type, file, label, sorts) {
  const items = [];
  const seen = new Set();
  for (const sort of sorts) {
    process.stdout.write(`  huggingface ${type}: sort=${sort}\n`);
    try {
      const data = await hf(`${type}?limit=40&sort=${sort}&direction=-1`);
      for (const raw of data ?? []) {
        const item = normalizeHub(raw, type);
        if (!item || seen.has(item.id)) continue;
        seen.add(item.id);
        items.push(item);
      }
    } catch (error) {
      console.warn(`    skipped: ${error.message}`);
    }
    await sleep(600);
  }
  return { items, label };
}

/* ---------------------------------------------------------------- writing */

function validate(items) {
  return items.filter(
    (item) =>
      item &&
      typeof item.id === "string" &&
      item.id.length > 0 &&
      typeof item.title === "string" &&
      typeof item.description === "string" &&
      typeof item.url === "string" &&
      /^https:\/\//.test(item.url),
  );
}

async function readExisting(file) {
  try {
    return JSON.parse(await readFile(join(DATA_DIR, file), "utf8"));
  } catch {
    return null;
  }
}

async function writeSnapshot(file, { items, label }, extra = {}) {
  const clean = validate(items);
  const previous = await readExisting(file);
  const previousItems = previous?.items ?? [];

  // Real growth signal: star delta since the last committed snapshot. Only when we
  // actually have a previous snapshot for the same record.
  const starsById = new Map(previousItems.map((item) => [item.id, item.stars]));
  for (const item of clean) {
    const before = starsById.get(item.id);
    if (typeof before === "number" && typeof item.stars === "number" && item.stars >= before) {
      item.starsDelta = item.stars - before;
    }
  }

  const same =
    previous &&
    JSON.stringify(previous.items) === JSON.stringify(clean) &&
    previous.__label === label;
  if (same) {
    console.log(`  = ${file} unchanged`);
    return false;
  }

  const payload = {
    __label: label,
    generatedAt: NOW,
    source: file.startsWith("huggingface-") ? "huggingface-hub-api" : "github-rest-api",
    note:
      file.startsWith("huggingface-")
        ? "Public metrics snapshot from https://huggingface.co/api. Not every Hub resource is publicly accessible; missing fields are omitted."
        : "Public repository metadata snapshot from the GitHub REST API. starsDelta is measured against the previous committed snapshot.",
    ...extra,
    items: clean,
  };
  await writeFile(join(DATA_DIR, file), JSON.stringify(payload, null, 2) + "\n", "utf8");
  console.log(`  ✓ ${file}: ${clean.length} items`);
  return true;
}

/**
 * One star snapshot per day, capped at 90 days. Growth is only ever computed
 * from these committed files — never estimated. A failed collection run with no
 * stars leaves the previous history untouched.
 */
async function writeHistory(github) {
  const stars = {};
  for (const snapshot of github.values()) {
    for (const item of snapshot.items ?? []) {
      if (typeof item.stars === "number") stars[item.id] = item.stars;
    }
  }
  if (Object.keys(stars).length === 0) {
    console.log("  ! history.json skipped: no star counts collected");
    return false;
  }

  const existing = await readExisting("history.json");
  const snapshots = Array.isArray(existing?.snapshots) ? existing.snapshots : [];
  const today = NOW.slice(0, 10);
  const next = [...snapshots.filter((snapshot) => snapshot.date !== today), { date: today, stars }]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-90);

  if (JSON.stringify(snapshots) === JSON.stringify(next)) {
    console.log("  = history.json unchanged");
    return false;
  }

  const payload = {
    generatedAt: NOW,
    note: "Daily GitHub star counts. Used only to measure growth between two committed snapshots.",
    snapshots: next,
  };
  await writeFile(join(DATA_DIR, "history.json"), JSON.stringify(payload, null, 2) + "\n", "utf8");
  console.log(`  ✓ history.json: ${next.length} snapshot(s)`);
  return true;
}

async function main() {
  await mkdir(DATA_DIR, { recursive: true });
  if (!GH_TOKEN) console.warn("! GITHUB_TOKEN is not set: unauthenticated GitHub search is limited to 10 requests/minute.");
  if (!HF_TOKEN) console.warn("! HF_TOKEN is not set: using the anonymous Hugging Face rate limit.");

  console.log("Collecting GitHub repositories…");
  const github = await collectGitHub();

  console.log("Collecting Hugging Face Hub resources…");
  const hub = {
    "huggingface-models.json": await collectHub("models", "", "models", ["downloads", "likes", "lastModified"]),
    "huggingface-datasets.json": await collectHub("datasets", "", "datasets", ["downloads", "likes"]),
    "huggingface-spaces.json": await collectHub("spaces", "", "spaces", ["likes", "lastModified"]),
  };

  let changed = 0;
  for (const [file, snapshot] of [...github.entries(), ...Object.entries(hub)]) {
    if (await writeSnapshot(file, snapshot)) changed++;
  }

  if (await writeHistory(github)) changed++;
  console.log(`\nDone. ${changed} file(s) updated.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
