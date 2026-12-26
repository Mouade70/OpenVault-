#!/usr/bin/env node
/**
 * OpenVault data collector.
 *
 * Pulls public metadata from the GitHub REST API, the Hugging Face Hub API,
 * itch.io RSS feeds, the FreeToGame catalog, CheapShark deals, the Steam
 * storefront, the PlayStation Store (PS4 + PS5), the F-Droid index (Android),
 * Apple's iTunes charts/lookup (iOS), the GOG catalog, winget-pkgs
 * manifests and the Homebrew Cask API; validates +
 * normalizes every record,
 * and writes the JSON snapshots the static site reads at runtime. The
 * games/apps sources are keyless; no API key ever reaches the browser.
 *
 * Usage:
 *   GITHUB_TOKEN=... node scripts/collect.mjs
 *   node scripts/collect.mjs --only=itch,freetogame,cheapshark,steam,playstation,playstation-ps5,android,ios,gog,winget,homebrew
 *
 * A source that fails (or returns far fewer records than the committed
 * snapshot) never overwrites good data: the previous snapshot is kept and
 * the failure is logged. CheapShark bot-blocks some networks; with no
 * previous snapshot it writes an empty file whose note says so.
 *
 * Tokens are read from the environment only. They are never written to disk.
 * Optional: HF_TOKEN raises Hugging Face rate limits, GH_TOKEN is an alias.
 */
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { deriveIcon, githubAvatarIcon, resolveHubAvatars } from "./fill-icons.mjs";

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
  const url = `https://api.github.com${path}${params ? `?${new URLSearchParams(params)}` : ""}`;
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
  const owner = repo.owner?.login ?? repo.full_name.split("/")[0];
  // Card icon: the owner's avatar. The API's avatar_url is already resolved;
  // github.com/<owner>.png is the same avatar when it is absent.
  const avatarUrl = typeof repo.owner?.avatar_url === "string" ? repo.owner.avatar_url : undefined;
  const icon = avatarUrl
    ? `${avatarUrl}${avatarUrl.includes("?") ? "&" : "?"}s=128`
    : githubAvatarIcon(owner);
  return {
    id: repo.full_name,
    source: "github",
    kind: "repo",
    category,
    title: repo.name,
    owner,
    description: (repo.description || "").trim() || "No description provided by the repository owner.",
    url: repo.html_url,
    ...(icon ? { icon } : {}),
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
  // Card icon: each owner's real Hub avatar (one lookup per unique owner).
  // Owners without an avatar stay iconless; no generic logo is substituted.
  const hubAvatarByOwner = await resolveHubAvatars(
    items.map((item) => item.owner),
    HF_TOKEN ? { Authorization: `Bearer ${HF_TOKEN}` } : {},
  );
  for (const item of items) {
    const derived = deriveIcon(item, { hubAvatarByOwner });
    if (derived) item.icon = derived.icon;
  }
  return { items, label };
}

/* ------------------------------------------------------- games & app stores */

// Descriptive UA: CheapShark (and polite APIs generally) ask callers to
// identify themselves instead of impersonating a browser.
const COLLECTOR_UA = "OpenVault/1.0 (open-source discovery; +https://github.com/Mouade70/OpenVault-)";

async function fetchExternal(url, { timeoutMs = 30_000, headers = {} } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      headers: { "User-Agent": COLLECTOR_UA, ...headers },
      signal: controller.signal,
      redirect: "follow",
    });
  } catch (error) {
    throw new Error(`${url} -> ${error.name === "AbortError" ? `timed out after ${timeoutMs}ms` : error.message}`);
  } finally {
    clearTimeout(timer);
  }
}

async function fetchExternalText(url, options) {
  const response = await fetchExternal(url, options);
  if (!response.ok) throw new Error(`${url} -> HTTP ${response.status}`);
  return response.text();
}

async function fetchExternalJson(url, options) {
  const response = await fetchExternal(url, { ...options, headers: { Accept: "application/json", ...options?.headers } });
  if (!response.ok) throw new Error(`${url} -> HTTP ${response.status}`);
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    // A bot-check interstitial (e.g. Cloudflare) returns HTML with HTTP 200/403;
    // never treat that as data.
    throw new Error(`${url} -> response was not JSON (bot check or upstream error page)`);
  }
}

const NAMED_ENTITIES = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…",
  mdash: "—", ndash: "–", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”",
  copy: "©", reg: "®", trade: "™",
};

function decodeEntities(text) {
  return String(text ?? "")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&([a-z]+);/gi, (match, name) => NAMED_ENTITIES[name.toLowerCase()] ?? match);
}

/**
 * Plain-text cleanup for titles/descriptions from external feeds: decode
 * entities, strip markup and emoji (product UI uses real icons, not emoji),
 * collapse whitespace, and cap length at a word boundary.
 */
function cleanText(value, maxLength = 300) {
  let text = decodeEntities(value)
    .replace(/<[^>]*>/g, " ")
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\uFE0F\u200D\u20E3]/gu, "")
    .replace(/[\u200B-\u200F\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length > maxLength) {
    text = text.slice(0, maxLength).replace(/\s+\S*$/, "").trim() + "…";
  }
  return text;
}

function slugify(value) {
  return cleanText(value, 80).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

function httpsOrUndefined(value) {
  return typeof value === "string" && /^https:\/\//i.test(value.trim()) ? value.trim() : undefined;
}

function isoOrUndefined(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

/* itch.io — public RSS feeds, no key. Newest + top-rated, deduped by game URL. */

const ITCH_PLATFORM_NAMES = new Set(["windows", "macos", "linux", "android", "ios", "html5", "web"]);
const ITCH_PLATFORM_MAP = { windows: "windows", osx: "macos", macos: "macos", linux: "linux", android: "android", ios: "ios", html: "web" };

function rssTag(block, tag) {
  const match = block.match(new RegExp(`<${tag}>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${tag}>`));
  return match ? match[1].trim() : "";
}

function parseItchFeed(xml, feedTag) {
  const items = [];
  for (const [, block] of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const link = rssTag(block, "link");
    const title = cleanText(rssTag(block, "plainTitle"), 120);
    if (!/^https:\/\/[^/]+\.itch\.io\//.test(link) || !title) continue;

    const owner = new URL(link).hostname.replace(/\.itch\.io$/, "");
    const slug = new URL(link).pathname.replace(/^\/+|\/+$/g, "");
    // Bracketed title suffixes look like: [Free] [Visual Novel] [Windows] [macOS]
    const brackets = [...decodeEntities(rssTag(block, "title")).matchAll(/\[([^\]]+)\]/g)].map((m) => m[1].trim());
    const genre = brackets.find(
      (bracket) => !/^free$/i.test(bracket) && !/%\s*off$/i.test(bracket) && !ITCH_PLATFORM_NAMES.has(bracket.toLowerCase()),
    );

    const platforms = [];
    const platformBlock = block.match(/<platforms>([\s\S]*?)<\/platforms>/)?.[1] ?? "";
    for (const [, name] of platformBlock.matchAll(/<(\w+)>/g)) {
      const mapped = ITCH_PLATFORM_MAP[name.toLowerCase()];
      if (mapped && !platforms.includes(mapped)) platforms.push(mapped);
    }
    // The RSS <platforms> element often lists only "html"; the bracketed
    // title suffix carries the downloadable platforms, so merge both.
    for (const bracket of brackets) {
      const mapped = ITCH_PLATFORM_MAP[bracket.toLowerCase()];
      if (mapped && !platforms.includes(mapped)) platforms.push(mapped);
    }

    const currency = rssTag(block, "currency") || "USD";
    const price = currency === "USD" ? Number.parseFloat(rssTag(block, "price").replace(/[^0-9.]/g, "")) : NaN;
    const image = httpsOrUndefined(rssTag(block, "imageurl"));
    const description =
      cleanText(rssTag(block, "description")) ||
      `${genre ? `${genre} game` : "Game"} on itch.io by ${owner}.`;

    items.push({
      id: `${owner}/${slug}`,
      source: "itch",
      kind: "game",
      category: "games",
      title,
      owner,
      description,
      url: link,
      tags: [...new Set([genre ? slugify(genre) : null, feedTag, price === 0 ? "free" : null].filter(Boolean))],
      ...(genre ? { genre, store: [slugify(genre)] } : {}),
      ...(Number.isFinite(price) ? { price } : {}),
      ...(platforms.length ? { platforms } : {}),
      ...(image ? { icon: image, screenshots: [image] } : {}),
      ...(isoOrUndefined(rssTag(block, "createDate")) ? { created: isoOrUndefined(rssTag(block, "createDate")) } : {}),
      ...(isoOrUndefined(rssTag(block, "updateDate")) ? { updated: isoOrUndefined(rssTag(block, "updateDate")) } : {}),
    });
  }
  return items;
}

async function collectItch() {
  const feeds = [
    { url: "https://itch.io/games/top-rated.xml", tag: "top-rated" },
    { url: "https://itch.io/games/top-rated.xml?page=2", tag: "top-rated" },
    { url: "https://itch.io/games/newest.xml", tag: "newest" },
  ];
  const items = [];
  const seen = new Set();
  for (const feed of feeds) {
    process.stdout.write(`  itch: ${feed.url}\n`);
    const xml = await fetchExternalText(feed.url, { headers: { Accept: "application/rss+xml, application/xml" } });
    for (const item of parseItchFeed(xml, feed.tag)) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      items.push(item);
    }
  }
  if (items.length === 0) throw new Error("itch.io feeds returned no usable games");
  return {
    items: items.slice(0, 90),
    label: "itch.io games",
    source: "https://itch.io/games/top-rated.xml (+ page 2) + https://itch.io/games/newest.xml",
    note: "Games from itch.io's public top-rated (two pages) and newest RSS feeds (top-rated first, deduped, capped at 90). Titles, prices, genres and platforms are as published by each developer on itch.io; links go to the game's itch.io page.",
  };
}

/* FreeToGame — public catalog API, no key. Sorted by popularity upstream. */

async function collectFreeToGame() {
  const url = "https://www.freetogame.com/api/games?sort-by=popularity";
  process.stdout.write(`  freetogame: ${url}\n`);
  const data = await fetchExternalJson(url);
  if (!Array.isArray(data)) throw new Error("FreeToGame catalog was not a list");

  const items = [];
  for (const game of data.slice(0, 120)) {
    const title = cleanText(game.title, 120);
    const profile = httpsOrUndefined(game.freetogame_profile_url);
    if (!title || !profile || game.id === undefined) continue;
    const platforms = [];
    if (/windows/i.test(game.platform ?? "")) platforms.push("windows");
    if (/web browser/i.test(game.platform ?? "")) platforms.push("web");
    const genre = cleanText(game.genre, 60) || undefined;
    const thumbnail = httpsOrUndefined(game.thumbnail);
    const released = /^\d{4}-\d{2}-\d{2}$/.test(game.release_date ?? "") && !game.release_date.startsWith("0000")
      ? isoOrUndefined(`${game.release_date}T00:00:00Z`)
      : undefined;
    items.push({
      id: String(game.id),
      source: "freetogame",
      kind: "game",
      category: "games",
      title,
      ...(cleanText(game.developer, 80) ? { owner: cleanText(game.developer, 80) } : {}),
      description: cleanText(game.short_description) || `${genre ?? "Free-to-play"} game catalogued by FreeToGame.`,
      url: profile,
      tags: [...new Set([genre ? slugify(genre) : null, "free-to-play"].filter(Boolean))],
      ...(genre ? { genre, store: [slugify(genre)] } : {}),
      price: 0,
      ...(platforms.length ? { platforms } : {}),
      ...(thumbnail ? { icon: thumbnail, screenshots: [thumbnail] } : {}),
      ...(released ? { created: released } : {}),
    });
  }
  if (items.length === 0) throw new Error("FreeToGame catalog returned no usable games");

  // Detail pass for the top games: long description (story/overview),
  // screenshots and minimum system requirements. FreeToGame publishes no
  // rating, so none is added. Best-effort per game; failures keep the
  // catalog record as-is.
  let enriched = 0;
  for (const item of items.slice(0, 40)) {
    try {
      const detail = await fetchExternalJson(`https://www.freetogame.com/api/game?id=${encodeURIComponent(item.id)}`);
      const story = cleanText(detail.description, 1500);
      if (story && story !== item.description) item.story = story;
      const shots = (Array.isArray(detail.screenshots) ? detail.screenshots : [])
        .map((shot) => httpsOrUndefined(shot?.image))
        .filter(Boolean)
        .slice(0, 6);
      if (shots.length) item.screenshots = [...new Set([...(item.screenshots ?? []), ...shots])].slice(0, 7);
      const rawRequirements = detail.minimum_system_requirements;
      if (rawRequirements && typeof rawRequirements === "object") {
        const requirements = {};
        for (const key of ["os", "processor", "memory", "graphics", "storage"]) {
          const value = cleanText(rawRequirements[key], 160);
          if (value) requirements[key] = value;
        }
        if (Object.keys(requirements).length) item.requirements = requirements;
      }
      if (item.story || item.requirements) enriched++;
    } catch (error) {
      console.warn(`    freetogame detail ${item.id} skipped: ${error.message}`);
    }
    await sleep(150);
  }
  process.stdout.write(`  freetogame: detail-enriched ${enriched}/${Math.min(items.length, 40)} top games (story/requirements)\n`);

  return {
    items,
    label: "free-to-play games",
    source: "https://www.freetogame.com/api/games?sort-by=popularity",
    note: "Top 120 free-to-play games by popularity from the FreeToGame catalog (https://www.freetogame.com). Metadata is FreeToGame's; links go to each game's FreeToGame profile. Price 0 means free to play, not free of in-game purchases. The top games also carry FreeToGame's long description as story, extra screenshots and minimum system requirements; FreeToGame publishes no rating, so none is shown.",
  };
}

/* CheapShark — public deals API, no key. Bot-blocks some networks: callers
 * keep the previous snapshot when this throws. */

async function collectCheapShark() {
  const storeNames = new Map();
  try {
    const stores = await fetchExternalJson("https://www.cheapshark.com/api/1.0/stores");
    for (const store of Array.isArray(stores) ? stores : []) {
      if (store.isActive && store.storeName) storeNames.set(String(store.storeID), cleanText(store.storeName, 60));
    }
  } catch (error) {
    console.warn(`    cheapshark stores lookup skipped: ${error.message}`);
  }

  const url = "https://www.cheapshark.com/api/1.0/deals?pageSize=60&sortBy=Deal%20Rating&desc=1&onSale=1";
  process.stdout.write(`  cheapshark: ${url}\n`);
  const data = await fetchExternalJson(url);
  if (!Array.isArray(data)) throw new Error("CheapShark deals response was not a list");

  const items = [];
  const seen = new Set();
  for (const deal of data) {
    const title = cleanText(deal.title, 120);
    if (!title || !deal.dealID || seen.has(deal.dealID)) continue;
    seen.add(deal.dealID);
    const price = Number.parseFloat(deal.salePrice);
    const normalPrice = Number.parseFloat(deal.normalPrice);
    const savings = Number.parseFloat(deal.savings);
    const dealRating = Number.parseFloat(deal.dealRating);
    // CheapShark rating fields: steamRatingPercent is 0-100, metacriticScore
    // is 0 when Metacritic has no score — 0 means "unknown", never a rating.
    const rating = Number.parseFloat(deal.steamRatingPercent);
    const ratingText = cleanText(deal.steamRatingText, 60) || undefined;
    const metacritic = Number.parseFloat(deal.metacriticScore);
    const storeName = storeNames.get(String(deal.storeID));
    const thumb = httpsOrUndefined(deal.thumb);
    const money = (value) => `$${value.toFixed(2)}`;
    const description =
      Number.isFinite(price) && Number.isFinite(normalPrice) && Number.isFinite(savings)
        ? `${Math.round(savings)}% off${storeName ? ` at ${storeName}` : ""}: ${money(price)} instead of ${money(normalPrice)}${Number.isFinite(dealRating) ? ` (CheapShark deal rating ${dealRating}/10)` : ""}. Prices change fast; check the store before buying.`
        : `Game deal tracked by CheapShark${storeName ? ` at ${storeName}` : ""}. Prices change fast; check the store before buying.`;
    items.push({
      id: String(deal.dealID),
      source: "cheapshark",
      kind: "game",
      category: "games",
      title,
      description,
      url: `https://www.cheapshark.com/redirect?dealID=${encodeURIComponent(deal.dealID)}`,
      tags: ["deal", ...(Number.isFinite(savings) && savings >= 90 ? ["deep-discount"] : [])],
      ...(Number.isFinite(price) ? { price } : {}),
      ...(Number.isFinite(normalPrice) ? { normalPrice } : {}),
      ...(Number.isFinite(savings) ? { savings: Math.round(savings * 10) / 10 } : {}),
      ...(Number.isFinite(dealRating) ? { dealRating } : {}),
      ...(Number.isFinite(rating) && rating > 0 ? { rating } : {}),
      ...(ratingText ? { ratingText } : {}),
      ...(Number.isFinite(metacritic) && metacritic > 0 ? { metacritic } : {}),
      ...(storeName ? { storeName } : {}),
      ...(deal.steamAppID ? { homepage: `https://store.steampowered.com/app/${deal.steamAppID}` } : {}),
      ...(thumb ? { icon: thumb, screenshots: [thumb] } : {}),
      ...(Number(deal.releaseDate) > 0 ? { created: new Date(Number(deal.releaseDate) * 1000).toISOString() } : {}),
      ...(Number(deal.lastChange) > 0 ? { updated: new Date(Number(deal.lastChange) * 1000).toISOString() } : {}),
    });
  }
  if (items.length === 0) throw new Error("CheapShark returned no usable deals");
  return {
    items: items.slice(0, 60),
    label: "game deals",
    source: "https://www.cheapshark.com/api/1.0/deals",
    note: "Current game deals from CheapShark (https://www.cheapshark.com), sorted by CheapShark's deal rating. Prices, savings and ratings are CheapShark's snapshot at collection time and change fast; links go through CheapShark to the store. rating/ratingText are the Steam user rating CheapShark reports; metacritic is the Metacritic score when one exists.",
  };
}

/* Steam — keyless storefront endpoints. featuredcategories picks the apps
 * (specials, then top sellers, then new releases); appdetails fills each one.
 * appdetails is fetched one app at a time (the multi-app form returns a
 * reduced field set) and paced to stay well under Steam's rate limit.
 * rating is the Metacritic score when Steam lists one; ratingCount is
 * Steam's recommendations total. Neither is estimated. */

async function collectSteam() {
  const featuredUrl = "https://store.steampowered.com/api/featuredcategories?cc=us&l=en";
  process.stdout.write(`  steam: ${featuredUrl}\n`);
  const featured = await fetchExternalJson(featuredUrl);

  const candidates = [];
  const seen = new Set();
  for (const section of ["specials", "top_sellers", "new_releases"]) {
    for (const entry of featured?.[section]?.items ?? []) {
      const appId = Number(entry?.id);
      if (!Number.isInteger(appId) || appId <= 0 || seen.has(appId)) continue;
      seen.add(appId);
      candidates.push(appId);
    }
  }
  if (candidates.length === 0) throw new Error("Steam featuredcategories returned no apps");

  const items = [];
  let attempts = 0;
  for (const appId of candidates) {
    if (items.length >= 36 || attempts >= 60) break;
    attempts++;
    try {
      const payload = await fetchExternalJson(
        `https://store.steampowered.com/api/appdetails?appids=${appId}&cc=us&l=en`,
      );
      const app = payload?.[String(appId)]?.data;
      // Featured lists also carry hardware (Steam Deck/Machine) and DLC;
      // only actual games belong in this snapshot. Adult-only titles
      // (Steam content descriptor 4, common in new releases) are curated
      // out; mature-rated mainstream games do not carry that descriptor.
      if (!app || app.type !== "game") continue;
      if ((app.content_descriptors?.ids ?? []).includes(4)) continue;
      const title = cleanText(app.name, 120);
      if (!title) continue;

      const story = cleanText(app.short_description, 600) || undefined;
      const genres = (Array.isArray(app.genres) ? app.genres : [])
        .map((genre) => cleanText(genre?.description, 60))
        .filter(Boolean);
      const priceOverview = app.price_overview;
      const price = app.is_free ? 0 : Number.isFinite(priceOverview?.final) ? priceOverview.final / 100 : undefined;
      const normalPrice =
        Number.isFinite(priceOverview?.initial) && priceOverview.initial > (priceOverview.final ?? 0)
          ? priceOverview.initial / 100
          : undefined;
      const savings =
        Number.isFinite(priceOverview?.discount_percent) && priceOverview.discount_percent > 0
          ? priceOverview.discount_percent
          : undefined;
      const metacritic = Number(app.metacritic?.score);
      const ratingCount = Number(app.recommendations?.total);
      const header = httpsOrUndefined(app.header_image);
      const screenshots = (Array.isArray(app.screenshots) ? app.screenshots : [])
        .map((shot) => httpsOrUndefined(shot?.path_full))
        .filter(Boolean)
        .slice(0, 6);
      const platforms = [];
      if (app.platforms?.windows) platforms.push("windows");
      if (app.platforms?.mac) platforms.push("macos");
      if (app.platforms?.linux) platforms.push("linux");
      const released =
        app.release_date && !app.release_date.coming_soon ? isoOrUndefined(app.release_date.date) : undefined;
      const homepage = httpsOrUndefined(app.website);

      items.push({
        id: String(appId),
        source: "steam",
        kind: "game",
        category: "games",
        title,
        ...(cleanText(app.developers?.[0], 80) ? { owner: cleanText(app.developers[0], 80) } : {}),
        description: story ? cleanText(story, 300) : `${genres[0] ?? "Game"} on Steam.`,
        ...(story ? { story } : {}),
        url: `https://store.steampowered.com/app/${appId}`,
        ...(homepage ? { homepage } : {}),
        tags: [...new Set([...genres.map((genre) => slugify(genre)).filter(Boolean), ...(price === 0 ? ["free"] : [])])],
        ...(genres[0] ? { genre: genres[0], store: genres.map((genre) => slugify(genre)).filter(Boolean) } : {}),
        ...(price !== undefined ? { price } : {}),
        ...(normalPrice !== undefined ? { normalPrice } : {}),
        ...(savings !== undefined ? { savings } : {}),
        ...(Number.isFinite(metacritic) && metacritic > 0 ? { rating: metacritic, ratingText: `Metacritic ${metacritic}` } : {}),
        ...(Number.isFinite(ratingCount) && ratingCount > 0 ? { ratingCount } : {}),
        ...(platforms.length ? { platforms } : {}),
        ...(header ? { icon: header } : {}),
        ...(screenshots.length ? { screenshots } : header ? { screenshots: [header] } : {}),
        ...(released ? { created: released } : {}),
      });
    } catch (error) {
      console.warn(`    steam app ${appId} skipped: ${error.message}`);
    }
    await sleep(300);
  }
  process.stdout.write(`  steam: ${items.length} games from ${attempts} featured apps checked\n`);
  if (items.length === 0) throw new Error("Steam appdetails returned no usable games");
  return {
    items,
    label: "Steam featured games",
    source: "https://store.steampowered.com/api/featuredcategories + https://store.steampowered.com/api/appdetails",
    note: "Featured Steam games (specials, top sellers and new releases, US store, English; hardware, DLC and adult-only titles curated out) from Steam's public storefront endpoints. Prices are USD at collection time and change fast. story is Steam's short description; rating is the Metacritic score Steam lists (absent when there is none) and ratingCount is Steam's recommendations total. Links go to each game's Steam store page.",
  };
}

/* PlayStation Store (PS4 + PS5) — Sony's public chihiro storefront API,
 * no key. The ALLGAMES container sorted by name/price is mostly obscure
 * titles, demos and PS Plus catalogue entries priced "Free", so this
 * collector instead searches a curated list of well-known games per
 * console (tumbler search, US store, English) and keeps only exact-name
 * Full Game/Bundle products playable on that console — either listed for
 * it or carrying its entitlement (CUSA for PS4, PPSA for PS5), which is
 * how cross-gen "PS4 & PS5" products appear. A detail pass per game reads
 * the real "Game" SKU price (the default SKU is sometimes a free demo),
 * the store star rating and the long description. Many PS5-only standard
 * editions have no chihiro SKU at all (the container endpoint answers
 * 204), so for those the price/rating fall back to the product page's
 * JSON-LD block, accepted only when its sku matches the product id.
 * Prices are USD at collection time and may be sale prices; neither
 * source publishes the pre-sale price, so none is shown. */

// Entries are search terms, or [search term, exact store name] when the
// store sells the game under an edition name (Director's Cut, Complete
// Edition, …) or its search chokes on punctuation in the title.
const PS4_TITLES = [
  // Free-to-play / free on the US store.
  "Fortnite Battle Royale", "Apex Legends", "Rocket League", "Yu-Gi-Oh! Master Duel",
  "Fall Guys", "Destiny 2", "Warframe", "Path of Exile", "Brawlhalla",
  "Paladins", "Dauntless", "The Sims 4", ["Overwatch", "Overwatch"], "eFootball",
  "Crossout Remastered", "Enlisted", "Vigor", "Roller Champions",
  "Capcom Arcade 2nd Stadium", "Fantasy Strike",
  // Paid PS4 staples.
  "God of War", "God of War Ragnarök", "Bloodborne",
  ["Miles Morales", "Marvel's Spider-Man: Miles Morales"], "The Last of Us Part II",
  ["Ghost of Tsushima", "Ghost of Tsushima DIRECTOR'S CUT"],
  ["Horizon Zero Dawn", "Horizon Zero Dawn: Complete Edition"],
  "Horizon Forbidden West",
  ["Uncharted 4", "UNCHARTED 4: A Thief's End"],
  "Red Dead Redemption 2",
  ["Grand Theft Auto V", "Grand Theft Auto V (PS4 & PS5)"],
  ["The Witcher 3: Wild Hunt", "The Witcher 3: Wild Hunt — Remastered"],
  "ELDEN RING",
  ["Persona 5 Royal", "Persona5 Royal Ultimate Edition"],
  ["Crisis Core", "CRISIS CORE -FINAL FANTASY VII- REUNION"], "Resident Evil 2",
  ["Sekiro", "Sekiro: Shadows Die Twice - Game of the Year Edition"],
  "Death Stranding", "Days Gone",
  ["Detroit Become Human", "Detroit: Become Human"],
  ["NieR Automata", "NieR: Automata Game of the YoRHa Edition"],
  "INSIDE", "Celeste",
  "Hades", "Stardew Valley", "Dreams",
  ["Terraria", "Terraria – PlayStation4 Edition"], "Cuphead",
  ["DOOM Eternal", "DOOM Eternal Standard Edition"], "Cyberpunk 2077",
  "FARCRY 6",
  "Far Cry 5", "Dark Souls III", ["Yakuza Like a Dragon", "Yakuza: Like a Dragon"],
  ["Control", "Control: Ultimate Edition"],
  "It Takes Two", ["Ratchet and Clank", "Ratchet & Clank"],
  "inFAMOUS Second Son",
  "Mortal Kombat 11",
  "Monster Hunter Rise",
  ["Devil May Cry 5", "Devil May Cry 5 + Vergil"], "Nioh",
  "Dead Cells", "Slay the Spire",
];


// Same entry format as PS4_TITLES. Search terms avoid apostrophes and
// other punctuation the tumbler search chokes on; the exact store name
// is given whenever it differs from the search term.
const PS5_TITLES = [
  // Free-to-play / free on the US store.
  "Fortnite Battle Royale", "Apex Legends", "Fall Guys", "Destiny 2",
  "Warframe", "Genshin Impact", ["Honkai Star Rail", "Honkai: Star Rail"],
  "Zenless Zone Zero", "Marvel Rivals", "The First Descendant",
  "Wuthering Waves", "Infinity Nikki", ["The Finals", "THE FINALS"],
  "Roblox", "Stumble Guys", ["Naraka Bladepoint", "NARAKA: BLADEPOINT"],
  "Where Winds Meet", "Delta Force", "FragPunk", "Overwatch", "eFootball",
  "Path of Exile", "Rocket League", "Brawlhalla",
  // Paid PS5 staples.
  ["Astro Bot", "ASTRO BOT"],
  ["Miles Morales", "Marvel's Spider-Man: Miles Morales"],
  ["Marvel Spider-Man 2", "Marvel's Spider-Man 2"],
  "God of War Ragnarök", "Horizon Forbidden West",
  "Horizon Zero Dawn Remastered",
  ["Ghost of Tsushima", "Ghost of Tsushima DIRECTOR'S CUT"],
  ["Ghost of Yotei", "Ghost of Yōtei Complete Edition"],
  ["Last of Us Part I", "The Last of Us Part I"],
  ["Last of Us Part II Remastered", "The Last of Us Part II Remastered"],
  "Gran Turismo 7", ["Demons Souls", "Demon's Souls"], "Returnal",
  ["Ratchet and Clank Rift Apart", "Ratchet & Clank: Rift Apart"],
  ["Sackboy", "Sackboy: A Big Adventure"],
  ["Helldivers 2", "HELLDIVERS 2"], "Stellar Blade", "Rise of the Ronin",
  ["Baldurs Gate 3", "Baldur's Gate 3"], "ELDEN RING", "ELDEN RING NIGHTREIGN",
  "Cyberpunk 2077",
  ["The Witcher 3: Wild Hunt", "The Witcher 3: Wild Hunt — Remastered"],
  ["Grand Theft Auto V", "Grand Theft Auto V (PS4 & PS5)"],
  ["Hogwarts Legacy", "Hogwarts Legacy PS5 Version"],
  "Diablo IV", ["Star Wars Jedi Survivor", "STAR WARS Jedi: Survivor"],
  "Dead Space", "SILENT HILL 2", "Alan Wake 2",
  ["Black Myth Wukong", "Black Myth: Wukong"],
  ["Clair Obscur", "Clair Obscur: Expedition 33"], "Split Fiction",
  ["Indiana Jones", "Indiana Jones and the Great Circle"],
  ["DOOM The Dark Ages", "DOOM: The Dark Ages"],
  ["Metaphor ReFantazio", "Metaphor: ReFantazio"],
  "Mortal Kombat 1", ["Tekken 8", "TEKKEN 8"], "Street Fighter 6",
  ["EA Sports FC 26", "EA SPORTS FC 26 Standard Edition"],
  "NBA 2K26", "F1 25",
  ["Space Marine 2", "Warhammer 40,000: Space Marine 2"],
  ["Death Stranding 2", "DEATH STRANDING 2: ON THE BEACH"],
  "Lies of P",
  ["Like a Dragon Infinite Wealth", "Like a Dragon: Infinite Wealth"],
  "Persona 3 Reload", "Persona 5 Royal",
  ["Dragon Age The Veilguard", "Dragon Age: The Veilguard"],
  "Star Wars Outlaws", "Balatro", ["Dave the Diver", "DAVE THE DIVER"],
  "Hades", ["Kena Bridge of Spirits", "Kena: Bridge of Spirits"], "Sifu",
  ["Sonic x Shadow Generations", "SONIC X SHADOW GENERATIONS"],
  ["Dragon Ball Sparking Zero", "DRAGON BALL: Sparking! ZERO"],
  ["Granblue Fantasy Relink", "Granblue Fantasy: Relink Standard Edition"],
  "Final Fantasy VII Rebirth",
  ["Assassins Creed Shadows", "Assassin's Creed Shadows"],
  "Resident Evil 4", ["Armored Core VI", "ARMORED CORE VI FIRES OF RUBICON"],
];

function normalizePsName(value) {
  return cleanText(value, 160)
    .replace(/[™®©]/g, "")
    .replace(/[’‘]/g, "'")
    .replace(/[–—]/g, "-")
    .replace(/\s*\(?-?\s*PS4\s*&\s*PS5\)?$/i, "")
    .replace(/\s+for\s+PS[45]$/i, "")
    .replace(/\s*\(F2P\)$/i, "")
    .replace(/\s+PS[45]$/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function psGenreLabel(raw) {
  const value = cleanText(raw, 60);
  if (!value) return undefined;
  if (/^role_playing_games$/i.test(value)) return "Role-playing";
  return value
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

/** Store description minus the PS5 backwards-compatibility boilerplate. */
function psDescription(longDesc, maxLength) {
  const text = cleanText(longDesc, 4000)
    .replace(/This product entitles you to download both[^.]*\.\s*/i, "")
    .split(/(?<=[.!?])\s+/)
    .filter(
      (sentence) =>
        !/to play this game on ps5|system software|playstation\.com\/bc|features available on ps4 may be absent/i.test(sentence),
    )
    .join(" ")
    .trim();
  return text ? cleanText(text, maxLength) : "";
}

/**
 * Fallback for PS5-only products chihiro has no SKU for: read the store
 * product page's JSON-LD block (accepted only when its sku is exactly
 * this product) plus the star rating embedded in the page. A product
 * with no JSON-LD price and a "Free" discounted price is free to play;
 * a paid product always carries its USD price in JSON-LD, even when
 * PlayStation Plus lists it as "Included".
 */
async function psProductPage(productId) {
  const html = await fetchExternalText(`https://store.playstation.com/en-us/product/${productId}`);
  const block = html.match(/<script id="mfe-jsonld-tags"[^>]*>([\s\S]*?)<\/script>/)?.[1];
  let jsonld = null;
  try {
    jsonld = block ? JSON.parse(block) : null;
  } catch {
    jsonld = null;
  }
  if (!jsonld || jsonld.sku !== productId) return null;
  const ratingMatch = html.match(/"averageRating":([\d.]+),"totalRatingsCount":(\d+)/);
  const price = jsonld.offers?.price;
  return {
    price:
      typeof price === "number" && Number.isFinite(price)
        ? price
        : html.match(/"discountedPrice":"([^"]+)"/)?.[1] === "Free"
          ? 0
          : undefined,
    description: cleanText(jsonld.description, 300),
    image: httpsOrUndefined(jsonld.image),
    rating: ratingMatch ? Number.parseFloat(ratingMatch[1]) : undefined,
    ratingCount: ratingMatch ? Number.parseInt(ratingMatch[2], 10) : undefined,
  };
}

async function collectPlayStation(consoleId = "ps4") {
  const isPs5 = consoleId === "ps5";
  const label = isPs5 ? "PS5" : "PS4";
  const titles = isPs5 ? PS5_TITLES : PS4_TITLES;
  const platformPattern = isPs5 ? /^ps5/i : /^ps4/i;
  const entitlementPattern = isPs5 ? /-PPSA\d+_/ : /-CUSA\d+_/;
  const items = [];
  const seen = new Set();
  let skipped = 0;
  for (const entry of titles) {
    const [title, expectedName] = Array.isArray(entry) ? entry : [entry, entry];
    try {
      const searchUrl =
        `https://store.playstation.com/store/api/chihiro/00_09_000/tumbler/US/en/999/${encodeURIComponent(title)}` +
        `?size=50&bucket=games`;
      const search = await fetchExternalJson(searchUrl);
      const wanted = normalizePsName(expectedName);
      const candidates = (Array.isArray(search.links) ? search.links : []).filter((link) => {
        if (normalizePsName(link.name) !== wanted) return false;
        if (!["Full Game", "Bundle"].includes(link.game_contentType)) return false;
        const platforms = (link.playable_platform ?? []).map((platform) => cleanText(platform, 20));
        const onConsole = platforms.some((platform) => platformPattern.test(platform));
        const entitlement = (link.default_sku?.entitlements ?? []).some((entry) =>
          entitlementPattern.test(entry?.id ?? ""),
        );
        if (!onConsole && !entitlement) return false;
        // PS5-only standard editions often carry no default SKU in
        // search results; their price comes from the detail pass or
        // the product page, so a missing price is not a rejection.
        return Number.isFinite(link.default_sku?.price) || isPs5;
      });
      // Prefer a product anyone can buy over an entitlement-only one
      // (e.g. Cyberpunk 2077's PS4 listing is free only with the PS5
      // bundle entitlement; the cross-gen product carries the real
      // price), then a plain Full Game over a bundle, then a product
      // listed for this console, then one that already shows a price.
      candidates.sort((a, b) => {
        const score = (link) =>
          ((link.default_sku?.eligibilities ?? []).length > 0 ? 4 : 0) +
          (link.game_contentType === "Full Game" ? 0 : 2) +
          ((link.playable_platform ?? []).some((platform) => platformPattern.test(cleanText(platform, 20))) ? 0 : 1) +
          (Number.isFinite(link.default_sku?.price) ? 0 : 1);
        return score(a) - score(b);
      });
      const pick = candidates[0];
      if (!pick || seen.has(pick.id)) {
        skipped++;
        console.warn(`    playstation-${consoleId} "${title}" skipped: no exact ${label} Full Game/Bundle product`);
        continue;
      }

      // The container endpoint answers 204 (empty) for many PS5-only
      // products; that is a missing detail pass, not a failure.
      let detail = {};
      try {
        detail = await fetchExternalJson(
          `https://store.playstation.com/store/api/chihiro/00_09_000/container/US/en/999/${encodeURIComponent(pick.id)}`,
        );
      } catch {
        detail = {};
      }
      const skus = Array.isArray(detail.skus) ? detail.skus : [];
      // Some products list a free upgrade/entitlement "Game" SKU next to
      // the purchasable one (Horizon Zero Dawn: Complete Edition); the
      // highest-priced Game SKU is the purchase price. True free-to-play
      // games only have free Game SKUs, so they stay 0.
      // A zero-priced "Game" SKU gated by eligibilities is a game trial
      // or PlayStation Plus claim, not a free game (Stellar Blade, Alan
      // Wake 2); ignoring it lets the product-page price take over.
      const purchasable = (entry) =>
        Number.isFinite(entry?.price) && !(entry.price === 0 && (entry.eligibilities ?? []).length > 0);
      const gameSkus = skus
        .filter((entry) => /^game$/i.test(cleanText(entry.name, 40)) && purchasable(entry))
        .sort((a, b) => b.price - a.price);
      const sku =
        gameSkus[0] ??
        (detail.default_sku &&
        purchasable(detail.default_sku) &&
        !/demo|trial/i.test(cleanText(detail.default_sku.name, 40))
          ? detail.default_sku
          : undefined);
      let price = sku && Number.isFinite(sku.price) ? sku.price / 100 : undefined;
      let page = null;
      if (price === undefined) {
        page = await psProductPage(pick.id).catch(() => null);
        price = page?.price;
      }
      if (price === undefined) {
        skipped++;
        console.warn(`    playstation-${consoleId} "${title}" skipped: no purchasable Game SKU (demo/trial only)`);
        continue;
      }
      seen.add(pick.id);

      const displayTitle = cleanText(detail.name ?? pick.name, 140)
        .replace(/[™®©]/g, "")
        .replace(/\s*\(?-?\s*PS4\s*&\s*PS5\)?$/i, "")
        .replace(/\s+for\s+PS[45]$/i, "")
        .replace(/\s*\(F2P\)$/i, "")
        .replace(/\s+PS5 Version$/i, "")
        .replace(/\s+PS[45]$/i, "")
        .trim();
      const entitlementIds = (pick.default_sku?.entitlements ?? []).map((entry) => entry?.id ?? "");
      const crossGen =
        /PS4\s*&\s*PS5/i.test(detail.name ?? pick.name ?? "") ||
        (entitlementIds.some((id) => /-CUSA\d+_/.test(id)) &&
          entitlementIds.some((id) => /-PPSA\d+_/.test(id)));
      const genres = (detail.metadata?.genre?.values ?? pick.metadata?.genre?.values ?? [])
        .map(psGenreLabel)
        .filter(Boolean);
      const story = psDescription(detail.long_desc, 1200) || undefined;
      const description =
        psDescription(detail.long_desc, 300) ||
        page?.description ||
        `${genres[0] ?? label} game on the PlayStation Store${cleanText(detail.provider_name ?? pick.provider_name, 80) ? ` by ${cleanText(detail.provider_name ?? pick.provider_name, 80)}` : ""}.`;
      const images = Array.isArray(detail.images) ? detail.images : pick.images ?? [];
      const cover =
        httpsOrUndefined(images.find((image) => image.type === 10)?.url) ??
        httpsOrUndefined(images[0]?.url) ??
        page?.image;
      const screenshots = (Array.isArray(detail.mediaList?.screenshots) ? detail.mediaList.screenshots : [])
        .map((shot) => httpsOrUndefined(shot?.url))
        .filter(Boolean)
        .slice(0, 6);
      const rating = Number.parseFloat(detail.star_rating?.score) || page?.rating;
      const ratingCount = Number.parseInt(detail.star_rating?.total, 10) || page?.ratingCount;

      items.push({
        id: pick.id,
        source: "playstation",
        kind: "game",
        category: consoleId,
        title: displayTitle || title,
        ...(cleanText(detail.provider_name ?? pick.provider_name, 80)
          ? { owner: cleanText(detail.provider_name ?? pick.provider_name, 80) }
          : {}),
        description,
        ...(story && story !== description ? { story } : {}),
        url: `https://store.playstation.com/en-us/product/${pick.id}`,
        tags: [
          ...new Set(
            [
              consoleId,
              price === 0 ? "free-to-play" : null,
              crossGen ? "ps4-ps5" : null,
              ...genres.map((genre) => slugify(genre)),
            ].filter(Boolean),
          ),
        ],
        ...(genres[0] ? { genre: genres[0], store: genres.map((genre) => slugify(genre)).filter(Boolean) } : {}),
        price,
        ...(Number.isFinite(rating) && rating > 0
          ? { rating, ratingText: `${rating}/5 on PlayStation Store` }
          : {}),
        ...(Number.isFinite(ratingCount) && ratingCount > 0 ? { ratingCount } : {}),
        platforms: crossGen ? ["ps4", "ps5"] : [consoleId],
        ...(cover ? { icon: cover } : {}),
        ...(screenshots.length ? { screenshots } : cover ? { screenshots: [cover] } : {}),
        ...(isoOrUndefined(detail.release_date ?? pick.release_date)
          ? { created: isoOrUndefined(detail.release_date ?? pick.release_date) }
          : {}),
      });
    } catch (error) {
      skipped++;
      console.warn(`    playstation-${consoleId} "${title}" skipped: ${error.message}`);
    }
    await sleep(250);
  }
  const free = items.filter((item) => item.price === 0).length;
  process.stdout.write(`  playstation-${consoleId}: ${items.length} ${label} games (${free} free, ${items.length - free} paid, ${skipped} skipped)\n`);
  if (items.length === 0) throw new Error(`PlayStation Store ${label} collection produced no games`);
  return {
    items,
    label: `official ${label} games (PlayStation Store)`,
    source: "https://store.playstation.com/store/api/chihiro/00_09_000 (tumbler search + container detail, US store)",
    note: `Official ${label} games from the PlayStation Store US storefront (en-US, USD) via Sony's public chihiro API: a curated list of well-known titles, each verified as an exact-name Full Game/Bundle playable on ${label} (cross-gen PS4 & PS5 products included and tagged ps4-ps5). Cover art, genre, publisher, release date and the store star rating (rating, out of 5; ratingCount is the number of store ratings) are Sony's. price is the current USD price of the game's own SKU at collection time and may be a sale price; chihiro publishes no pre-sale price, so none is shown.${isPs5 ? " PS5-only standard editions that chihiro lists without a SKU take their USD price and rating from the product page's JSON-LD block, matched by product id." : ""} Price 0 means free to download/play on the US store, not free of in-game purchases. Links go to each game's PlayStation Store page. This snapshot: ${free} free, ${items.length - free} paid.`,
  };
}
/* Android games — F-Droid's public repo index, no key. The index is a bulk
 * file (~80MB with every app's metadata); it is filtered down to game
 * categories here and never committed. A curated set of well-known open
 * source games comes first, then the most recently updated other games
 * (at most two per author, so one prolific publisher cannot flood the
 * list). FreeToGame has no mobile/Android platform in its public API
 * (platform=mobile returns 404), so it contributes nothing here.
 * Everything on F-Droid is free; price 0 says exactly that. */

const FDROID_GAME_CATEGORIES = new Set([
  "Action Game", "Board Game", "Card Game", "Casual Game",
  "Educational Game", "Party Game", "Platformer Game", "Puzzle Game",
  "Role-Playing Game", "Shooter Game", "Sport Game", "Strategy Game",
  "Word Game",
]);

const FDROID_CURATED_GAMES = [
  "com.shatteredpixel.shatteredpixeldungeon", "io.anuke.mindustry",
  "org.supertuxkart.stk", "org.openttd.fdroid", "net.minetest.minetest",
  "com.unciv.app", "com.github.thewierdnut.endless_mobile",
  "org.develz.crawl", "name.boyle.chris.sgtpuzzles", "org.lichess.mobileV2",
  "net.nullsum.freedoom", "org.secuso.privacyfriendly2048",
  "org.moire.opensudoku", "jwtc.android.chess", "dev.lonami.klooni",
  "com.agateau.tinywheels.android", "com.joeld.minesweeper",
  "org.billthefarmer.crossword", "org.eehouse.android.xw4",
  "com.dozingcatsoftware.bouncy", "me.mgerdes.open_golf",
  "red.drugi.snakes", "me.lecaro.breakout", "io.gitlab.derjosef.jigsaw",
  "com.clavierhaus.gnubg",
];

async function collectAndroid() {
  const url = "https://f-droid.org/repo/index-v1.json";
  process.stdout.write(`  android: ${url} (bulk index, filtered to game categories)\n`);
  const data = await fetchExternalJson(url, { timeoutMs: 180_000 });
  const apps = Array.isArray(data.apps) ? data.apps : [];
  const packages = data.packages && typeof data.packages === "object" ? data.packages : {};
  if (apps.length === 0) throw new Error("F-Droid index contained no apps");

  const localized = (app) =>
    app.localized?.["en-US"] ?? app.localized?.en ?? Object.values(app.localized ?? {})[0] ?? {};
  const gameCategories = (app) =>
    (Array.isArray(app.categories) ? app.categories : []).filter((category) =>
      FDROID_GAME_CATEGORIES.has(category),
    );
  const byPackage = new Map(apps.map((app) => [app.packageName, app]));

  const picked = [];
  const seen = new Set();
  for (const packageName of FDROID_CURATED_GAMES) {
    const app = byPackage.get(packageName);
    if (!app || gameCategories(app).length === 0) {
      console.warn(`    android curated ${packageName} skipped: not a game in the F-Droid index`);
      continue;
    }
    seen.add(packageName);
    picked.push(app);
  }
  const perAuthor = new Map();
  const recent = apps
    .filter(
      (app) =>
        !seen.has(app.packageName) &&
        gameCategories(app).length > 0 &&
        app.icon &&
        (localized(app).summary || localized(app).description) &&
        localized(app).phoneScreenshots?.length,
    )
    .sort((a, b) => (b.lastUpdated ?? 0) - (a.lastUpdated ?? 0));
  for (const app of recent) {
    if (picked.length >= 56) break;
    const author = cleanText(app.authorName, 80) || app.packageName;
    if ((perAuthor.get(author) ?? 0) >= 2) continue;
    perAuthor.set(author, (perAuthor.get(author) ?? 0) + 1);
    seen.add(app.packageName);
    picked.push(app);
  }

  const items = [];
  for (const app of picked) {
    const meta = localized(app);
    const title = cleanText(meta.name, 120);
    if (!title || !app.packageName) continue;
    const categories = gameCategories(app);
    const genre = categories[0]?.replace(/\s+Game$/i, "") || undefined;
    const description =
      cleanText(meta.summary) ||
      cleanText(meta.description) ||
      `${genre ?? "Open-source"} game for Android on F-Droid.`;
    const story = cleanText(meta.description, 1200) || undefined;
    // Some index entries (several curated games) carry no icon at all and
    // F-Droid shows a default placeholder for them; derive one from the
    // source repo / homepage instead of publishing an imageless card.
    const homepageForIcon = httpsOrUndefined(app.webSite) ?? httpsOrUndefined(app.sourceCode);
    const icon = app.icon
      ? `https://f-droid.org/repo/icons-640/${app.icon}`
      : deriveIcon({ source: "fdroid", kind: "game", title, homepage: homepageForIcon })?.icon;
    const screenshots = (Array.isArray(meta.phoneScreenshots) ? meta.phoneScreenshots : [])
      .map((file) => `https://f-droid.org/repo/${app.packageName}/en-US/phoneScreenshots/${file}`)
      .slice(0, 6);
    const apk = (Array.isArray(packages[app.packageName]) ? packages[app.packageName] : []).find(
      (entry) => String(entry.versionCode) === String(app.suggestedVersionCode) && entry.apkName,
    );
    const homepage = httpsOrUndefined(app.webSite) ?? httpsOrUndefined(app.sourceCode);
    const version = cleanText(app.suggestedVersionName, 60) || undefined;
    items.push({
      id: app.packageName,
      source: "fdroid",
      kind: "game",
      category: "games",
      title,
      ...(cleanText(app.authorName, 80) ? { owner: cleanText(app.authorName, 80) } : {}),
      description,
      ...(story && story !== description ? { story } : {}),
      url: `https://f-droid.org/packages/${app.packageName}/`,
      ...(homepage ? { homepage } : {}),
      tags: [
        ...new Set(
          ["android", "f-droid", "open-source", "free", ...categories.map((category) => slugify(category.replace(/\s+Game$/i, "")))].filter(Boolean),
        ),
      ],
      ...(genre ? { genre, store: categories.map((category) => slugify(category.replace(/\s+Game$/i, ""))).filter(Boolean) } : {}),
      price: 0,
      ...(cleanText(app.license, 80) ? { license: cleanText(app.license, 80) } : {}),
      platforms: ["android"],
      ...(icon ? { icon } : {}),
      ...(screenshots.length ? { screenshots } : {}),
      ...(apk ? { download: `https://f-droid.org/repo/${apk.apkName}` } : {}),
      ...(version ? { version } : {}),
      ...(Number.isFinite(app.added) ? { created: new Date(app.added).toISOString() } : {}),
      ...(Number.isFinite(app.lastUpdated) ? { updated: new Date(app.lastUpdated).toISOString() } : {}),
    });
  }
  process.stdout.write(`  android: ${items.length} F-Droid games (${Math.min(picked.length, FDROID_CURATED_GAMES.length)} curated first)\n`);
  if (items.length === 0) throw new Error("F-Droid collection produced no games");
  return {
    items,
    label: "Android games (F-Droid)",
    source: "https://f-droid.org/repo/index-v1.json",
    note: "Free and open-source Android games from F-Droid (https://f-droid.org): a curated set of well-known titles first, then the most recently updated other games in F-Droid's game categories (at most two per author). Names, summaries, screenshots, licences and versions are F-Droid's, as are icons where the index publishes one; games whose index entry has no icon get the source repo owner's avatar or the homepage favicon instead. download is the suggested version's APK on f-droid.org. Price 0 means free on F-Droid. F-Droid publishes no ratings or download counts, so none are shown. FreeToGame's public API has no mobile/Android platform, so no FreeToGame games are included.",
  };
}

/* iOS games — Apple keyless endpoints: the iTunes RSS top charts for the
 * Games genre (US store) pick the titles and their chart order, then one
 * batched iTunes Lookup request fills artwork, price, rating and
 * screenshots. No API key; Apple asks for at most ~20 calls/minute, and
 * this collector makes three. */

async function collectIos() {
  const charts = [
    { url: "https://itunes.apple.com/us/rss/topfreeapplications/limit=50/genre=6014/json", tag: "top-free", take: 28 },
    { url: "https://itunes.apple.com/us/rss/toppaidapplications/limit=50/genre=6014/json", tag: "top-paid", take: 28 },
  ];
  const charted = [];
  const seen = new Set();
  for (const chart of charts) {
    process.stdout.write(`  ios: ${chart.url}\n`);
    const data = await fetchExternalJson(chart.url);
    const entries = Array.isArray(data.feed?.entry) ? data.feed.entry : [];
    let taken = 0;
    for (const entry of entries) {
      if (taken >= chart.take) break;
      const id = entry.id?.attributes?.["im:id"];
      if (!id || seen.has(String(id))) continue;
      if (entry.category?.attributes?.term && entry.category.attributes.term !== "Games") continue;
      seen.add(String(id));
      charted.push({ id: String(id), tag: chart.tag });
      taken++;
    }
  }
  if (charted.length === 0) throw new Error("Apple top charts returned no games");

  const lookupUrl = `https://itunes.apple.com/lookup?id=${charted.map((entry) => entry.id).join(",")}&country=US`;
  process.stdout.write(`  ios: lookup ${charted.length} charted games\n`);
  const lookup = await fetchExternalJson(lookupUrl);
  const byId = new Map(
    (Array.isArray(lookup.results) ? lookup.results : []).map((result) => [String(result.trackId), result]),
  );

  const items = [];
  for (const { id, tag } of charted) {
    const app = byId.get(id);
    if (!app) continue;
    const title = cleanText(app.trackName, 140);
    const url = httpsOrUndefined(app.trackViewUrl);
    if (!title || !url) continue;
    const genres = (Array.isArray(app.genres) ? app.genres : [])
      .map((genre) => cleanText(genre, 60))
      .filter((genre) => genre && genre !== "Games");
    const genre = genres[0] ?? "Games";
    const price = app.currency === "USD" && Number.isFinite(app.price) ? app.price : undefined;
    const rating = Number.isFinite(app.averageUserRating)
      ? Math.round(app.averageUserRating * 100) / 100
      : undefined;
    const description =
      cleanText(app.description) || `${genre} game for iOS on the App Store.`;
    const story = cleanText(app.description, 1200) || undefined;
    const icon = httpsOrUndefined(app.artworkUrl512) ?? httpsOrUndefined(app.artworkUrl100);
    const screenshots = (Array.isArray(app.screenshotUrls) ? app.screenshotUrls : [])
      .map((shot) => httpsOrUndefined(shot))
      .filter(Boolean)
      .slice(0, 6);
    const version = cleanText(app.version, 60) || undefined;
    items.push({
      id,
      source: "apple",
      kind: "game",
      category: "games",
      title,
      ...(cleanText(app.sellerName ?? app.artistName, 80)
        ? { owner: cleanText(app.sellerName ?? app.artistName, 80) }
        : {}),
      description,
      ...(story && story !== description ? { story } : {}),
      url,
      tags: [...new Set(["ios", tag, price === 0 ? "free" : null, slugify(genre)].filter(Boolean))],
      genre,
      store: [slugify(genre)],
      ...(price !== undefined ? { price } : {}),
      ...(rating !== undefined && rating > 0
        ? { rating, ratingText: `${rating}/5 on the App Store` }
        : {}),
      ...(Number.isFinite(app.userRatingCount) && app.userRatingCount > 0
        ? { ratingCount: app.userRatingCount }
        : {}),
      platforms: ["ios"],
      ...(icon ? { icon } : {}),
      ...(screenshots.length ? { screenshots } : {}),
      ...(version ? { version } : {}),
      ...(isoOrUndefined(app.releaseDate) ? { created: isoOrUndefined(app.releaseDate) } : {}),
      ...(isoOrUndefined(app.currentVersionReleaseDate)
        ? { updated: isoOrUndefined(app.currentVersionReleaseDate) }
        : {}),
    });
  }
  const free = items.filter((item) => item.price === 0).length;
  process.stdout.write(`  ios: ${items.length} games (${free} free, ${items.length - free} paid)\n`);
  if (items.length === 0) throw new Error("Apple lookup returned no usable games");
  return {
    items,
    label: "iOS games (App Store charts)",
    source: "https://itunes.apple.com/us/rss/topfreeapplications + toppaidapplications (genre=6014) + https://itunes.apple.com/lookup",
    note: `iOS games from Apple's US App Store top-free and top-paid Games charts (genre 6014), in chart order, enriched through the iTunes Lookup API. Artwork, screenshots, genre, seller and version are Apple's; price is USD at collection time (0 = free to download, not free of in-app purchases); rating is the App Store average user rating out of 5 and ratingCount the number of ratings behind it. Links go to each game's App Store page. This snapshot: ${free} free, ${items.length - free} paid.`,
  };
}

/* GOG — public catalog API, no key. Bestselling games plus the bestselling
 * free games (demos filtered out). The catalog publishes no description,
 * so the description is composed from its own genre/developer fields and
 * says so in the snapshot note; covers, screenshots, prices and the
 * review rating are GOG's. */

async function collectGog() {
  const queries = [
    {
      url: "https://catalog.gog.com/v1/catalog?limit=48&order=desc%3Abestselling&productType=in%3Agame",
      take: 44,
      freeOnly: false,
    },
    {
      url: "https://catalog.gog.com/v1/catalog?limit=96&order=desc%3Abestselling&productType=in%3Agame&price=between%3A0%2C0",
      take: 12,
      freeOnly: true,
    },
  ];
  const items = [];
  const seen = new Set();
  for (const query of queries) {
    process.stdout.write(`  gog: ${query.url}\n`);
    const data = await fetchExternalJson(query.url);
    const products = Array.isArray(data.products) ? data.products : [];
    let taken = 0;
    for (const product of products) {
      if (taken >= query.take) break;
      const title = cleanText(product.title, 140);
      const url = httpsOrUndefined(product.storeLink);
      if (!title || !url || !product.id || seen.has(String(product.id))) continue;
      if (/\b(demo|trial)\b/i.test(title)) continue;
      const finalAmount = Number.parseFloat(product.price?.finalMoney?.amount);
      const baseAmount = Number.parseFloat(product.price?.baseMoney?.amount);
      const price =
        product.price?.finalMoney?.currency === "USD" && Number.isFinite(finalAmount)
          ? finalAmount
          : undefined;
      if (query.freeOnly && price !== 0) continue;
      seen.add(String(product.id));
      taken++;

      const genres = (Array.isArray(product.genres) ? product.genres : [])
        .map((genre) => cleanText(genre?.name, 60))
        .filter(Boolean);
      const genre = genres[0] ?? undefined;
      const developer = cleanText(product.developers?.[0], 80) || cleanText(product.publishers?.[0], 80);
      const savings = Number.parseFloat(String(product.price?.discount ?? "").replace(/[^0-9.]/g, ""));
      // reviewsRating is GOG's average review score times ten (48 = 4.8/5).
      const rating =
        Number.isFinite(product.reviewsRating) && product.reviewsRating > 0
          ? Math.round(product.reviewsRating) / 10
          : undefined;
      const platforms = [];
      for (const os of product.operatingSystems ?? []) {
        const mapped = { windows: "windows", osx: "macos", macos: "macos", linux: "linux" }[String(os).toLowerCase()];
        if (mapped && !platforms.includes(mapped)) platforms.push(mapped);
      }
      const icon = httpsOrUndefined(product.coverVertical) ?? httpsOrUndefined(product.coverHorizontal);
      const screenshots = (Array.isArray(product.screenshots) ? product.screenshots : [])
        .map((shot) =>
          httpsOrUndefined(String(shot).replace("_{formatter}", "_product_card_v2_mobile_slider_639")),
        )
        .filter(Boolean)
        .slice(0, 6);
      const released = /^\d{4}\.\d{2}\.\d{2}$/.test(product.releaseDate ?? "")
        ? isoOrUndefined(`${product.releaseDate.replace(/\./g, "-")}T00:00:00Z`)
        : undefined;
      items.push({
        id: String(product.id),
        source: "gog",
        kind: "game",
        category: "games",
        title,
        ...(developer ? { owner: developer } : {}),
        description: `${genre ?? "PC"} game${developer ? ` by ${developer}` : ""}, sold DRM-free on GOG.`,
        url,
        tags: [
          ...new Set(
            ["gog", "drm-free", price === 0 ? "free" : null, ...genres.map((entry) => slugify(entry))].filter(Boolean),
          ),
        ],
        ...(genre ? { genre, store: genres.map((entry) => slugify(entry)).filter(Boolean) } : {}),
        ...(price !== undefined ? { price } : {}),
        ...(price !== undefined && Number.isFinite(baseAmount) && baseAmount > price
          ? { normalPrice: baseAmount }
          : {}),
        ...(Number.isFinite(savings) && savings > 0 ? { savings } : {}),
        ...(rating !== undefined ? { rating, ratingText: `${rating}/5 on GOG` } : {}),
        ...(Number.isFinite(product.reviewsCount) && product.reviewsCount > 0
          ? { ratingCount: product.reviewsCount }
          : {}),
        ...(platforms.length ? { platforms } : {}),
        ...(icon ? { icon } : {}),
        ...(screenshots.length ? { screenshots } : {}),
        ...(released ? { created: released } : {}),
      });
    }
  }
  const free = items.filter((item) => item.price === 0).length;
  process.stdout.write(`  gog: ${items.length} games (${free} free, ${items.length - free} paid)\n`);
  if (items.length === 0) throw new Error("GOG catalog returned no usable games");
  return {
    items,
    label: "GOG games (DRM-free)",
    source: "https://catalog.gog.com/v1/catalog?order=desc:bestselling&productType=in:game",
    note: `Bestselling games on GOG (https://www.gog.com) from its public catalog API, plus its bestselling free games with demos filtered out. Covers, screenshots, genres, platforms and prices (USD at collection time; normalPrice/savings when GOG reports a discount) are GOG's; rating is GOG's average review score out of 5 and ratingCount the number of reviews. The catalog publishes no description, so each description is composed from GOG's genre and developer fields. Links go to each game's GOG store page. This snapshot: ${free} free, ${items.length - free} paid.`,
  };
}

/* winget — curated popular packages from microsoft/winget-pkgs. One GitHub
 * API listing per package (latest version folder) + the raw locale manifest.
 * Uses GITHUB_TOKEN when set (CI); unauthenticated runs are rate-limited and
 * individual failures are skipped, never fatal to the whole snapshot. */

const WINGET_PACKAGES = [
  "Microsoft.VisualStudioCode", "Microsoft.WindowsTerminal", "Microsoft.PowerShell",
  "Google.Chrome", "Mozilla.Firefox",
  "Brave.Brave", "Opera.Opera", "Microsoft.Edge", "VideoLAN.VLC",
  "Spotify.Spotify", "Discord.Discord", "SlackTechnologies.Slack", "Zoom.Zoom",
  "Telegram.TelegramDesktop", "Anki.Anki", "Tailscale.Tailscale",
  "OBSProject.OBSStudio", "BlenderFoundation.Blender", "GIMP.GIMP",
  "Inkscape.Inkscape", "WireGuard.WireGuard", "TheDocumentFoundation.LibreOffice",
  "Mozilla.Thunderbird", "Bitwarden.Bitwarden", "AgileBits.1Password",
  "KeePassXCTeam.KeePassXC", "Git.Git", "GitHub.cli", "GitHub.GitHubDesktop",
  "Docker.DockerDesktop", "Postman.Postman", "Insomnia.Insomnia",
  "Notepad++.Notepad++", "Python.Python.3.13", "OpenJS.NodeJS.LTS",
  "JetBrains.IntelliJIDEA.Community", "Valve.Steam", "EpicGames.EpicGamesLauncher",
  "GOG.Galaxy", "qBittorrent.qBittorrent", "7zip.7zip", "RARLab.WinRAR",
  "SumatraPDF.SumatraPDF", "Adobe.Acrobat.Reader.64-bit", "Audacity.Audacity",
  "HandBrake.HandBrake", "ShareX.ShareX", "Figma.Figma", "Notion.Notion",
  "Obsidian.Obsidian",
];

function wingetManifestDir(packageId) {
  const segments = packageId.split(".");
  return `manifests/${segments[0][0].toLowerCase()}/${segments.join("/")}`;
}

function compareVersions(a, b) {
  const parts = (version) => version.split(/[^0-9A-Za-z]+/).filter(Boolean);
  const left = parts(a);
  const right = parts(b);
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    if (left[i] === undefined) return /^\d+$/.test(right[i]) ? -1 : 1;
    if (right[i] === undefined) return /^\d+$/.test(left[i]) ? 1 : -1;
    const leftNum = /^\d+$/.test(left[i]) ? Number(left[i]) : null;
    const rightNum = /^\d+$/.test(right[i]) ? Number(right[i]) : null;
    if (leftNum !== null && rightNum !== null && leftNum !== rightNum) return leftNum - rightNum;
    if (leftNum !== null && rightNum === null) return 1;
    if (leftNum === null && rightNum !== null) return -1;
    if (leftNum === null && left[i] !== right[i]) return left[i] < right[i] ? -1 : 1;
  }
  return 0;
}

/** Minimal YAML reader for the flat winget locale/singleton manifests. */
function parseWingetYaml(text) {
  const fields = {};
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].match(/^([A-Za-z][A-Za-z0-9]*):\s?(.*)$/);
    if (!match) continue;
    const [, key, rawValue] = match;
    const value = rawValue.trim();
    if (value === "|" || value === ">" || value === "|-" || value === ">-") {
      const block = [];
      while (i + 1 < lines.length && (/^\s+\S/.test(lines[i + 1]) || lines[i + 1].trim() === "")) {
        block.push(lines[++i].trim());
      }
      fields[key] = block.filter(Boolean).join(" ");
    } else if (value === "") {
      const list = [];
      while (i + 1 < lines.length && /^\s*-\s+/.test(lines[i + 1])) {
        list.push(lines[++i].replace(/^\s*-\s+/, "").trim());
      }
      if (list.length) fields[key] = list;
    } else {
      fields[key] = value.replace(/^'(.*)'$/, "$1").replace(/^"(.*)"$/, "$1");
    }
  }
  return fields;
}

/**
 * Direct installer URL from a winget installer (or singleton) manifest:
 * the first x64 entry, else neutral, else any https InstallerUrl. Only
 * https URLs are returned — an http installer link is dropped, never
 * upgraded by guessing. Returns undefined when the manifest has none.
 */
function parseWingetInstallerUrl(text) {
  const entries = [];
  let current = null;
  for (const line of String(text ?? "").split(/\r?\n/)) {
    const item = line.match(/^\s*-\s+Architecture:\s*(\S+)/);
    if (item) {
      current = { architecture: item[1].toLowerCase() };
      entries.push(current);
      continue;
    }
    const architecture = line.match(/^\s+Architecture:\s*(\S+)/);
    if (architecture && current) current.architecture = architecture[1].toLowerCase();
    const url = line.match(/^\s*-?\s*InstallerUrl:\s*(\S+)/);
    if (url) {
      if (!current) {
        current = { architecture: "neutral" };
        entries.push(current);
      }
      current.url = url[1].replace(/^'(.*)'$/, "$1").replace(/^"(.*)"$/, "$1");
    }
  }
  const usable = entries.filter((entry) => entry.url && /^https:\/\//i.test(entry.url));
  const pick =
    usable.find((entry) => entry.architecture === "x64") ??
    usable.find((entry) => entry.architecture === "neutral") ??
    usable[0];
  return pick?.url;
}

async function collectWinget() {
  const items = [];
  let failures = 0;
  for (const packageId of [...new Set(WINGET_PACKAGES)]) {
    const dir = wingetManifestDir(packageId);
    try {
      const listing = await fetchExternalJson(
        `https://api.github.com/repos/microsoft/winget-pkgs/contents/${dir.split("/").map(encodeURIComponent).join("/")}`,
        { headers: HEADERS },
      );
      const versions = (Array.isArray(listing) ? listing : [])
        .filter((entry) => entry.type === "dir" && /^\d/.test(entry.name))
        .map((entry) => entry.name)
        .sort(compareVersions);
      const version = versions[versions.length - 1];
      if (!version) throw new Error("no version folders");

      const rawBase = `https://raw.githubusercontent.com/microsoft/winget-pkgs/master/${dir}/${encodeURIComponent(version)}`;
      let yaml = null;
      let singleton = false;
      for (const file of [`${packageId}.locale.en-US.yaml`, `${packageId}.yaml`]) {
        try {
          yaml = await fetchExternalText(`${rawBase}/${encodeURIComponent(file)}`);
          singleton = file === `${packageId}.yaml`;
          break;
        } catch {
          // Try the next manifest shape.
        }
      }
      if (!yaml) throw new Error(`no locale/singleton manifest for ${version}`);
      const manifest = parseWingetYaml(yaml);

      // Direct installer link from the installer manifest (a singleton
      // manifest carries its installers inline). Best-effort: a missing or
      // http-only installer leaves the record without a download field.
      let download;
      try {
        const installerYaml = singleton
          ? yaml
          : await fetchExternalText(`${rawBase}/${encodeURIComponent(`${packageId}.installer.yaml`)}`);
        download = parseWingetInstallerUrl(installerYaml);
      } catch (error) {
        console.warn(`    winget ${packageId} installer manifest skipped: ${error.message}`);
      }

      const title = cleanText(manifest.PackageName, 120) || packageId.split(".").slice(1).join(" ");
      const description =
        cleanText(manifest.ShortDescription || manifest.Description) ||
        `${title} for Windows, installable with winget (winget install ${packageId}).`;
      const homepage = httpsOrUndefined(manifest.PackageUrl) ?? httpsOrUndefined(manifest.PublisherUrl);
      const license = cleanText(manifest.License, 80);
      const tags = (Array.isArray(manifest.Tags) ? manifest.Tags : [])
        .map((tag) => slugify(tag))
        .filter(Boolean)
        .slice(0, 8);
      // winget manifests publish no icon; derive the product homepage's
      // favicon (or GitHub owner avatar) so cards are never imageless.
      const icon = deriveIcon({ id: packageId, source: "winget", kind: "app", title, homepage })?.icon;
      items.push({
        id: packageId,
        source: "winget",
        kind: "app",
        category: "apps",
        title,
        owner: cleanText(manifest.Publisher, 80) || packageId.split(".")[0],
        description,
        url: `https://github.com/microsoft/winget-pkgs/tree/master/${dir}/${encodeURIComponent(version)}`,
        ...(homepage ? { homepage } : {}),
        ...(icon ? { icon } : {}),
        ...(download ? { download } : {}),
        install: `winget install ${packageId}`,
        version,
        tags: tags.length ? tags : ["windows"],
        ...(license && !/^unknown$/i.test(license) ? { license } : {}),
        platforms: ["windows"],
      });
    } catch (error) {
      failures++;
      console.warn(`    winget ${packageId} skipped: ${error.message}`);
    }
    await sleep(120);
  }
  process.stdout.write(`  winget: ${items.length}/${WINGET_PACKAGES.length} packages (${failures} skipped)\n`);
  if (items.length === 0) throw new Error("winget collection produced no packages");
  return {
    items,
    label: "Windows apps (winget)",
    source: "https://github.com/microsoft/winget-pkgs",
    note: "Curated popular Windows apps from the winget community repository (microsoft/winget-pkgs), latest manifest version at collection time. Names, publishers, descriptions and licences come from each package's own manifest; links go to the manifest folder. download is the direct https installer URL from the package's installer manifest (x64 preferred) when one is published; install is the winget command for the package. Manifests publish no icon, so icon is the product homepage's favicon (or the GitHub owner avatar when the homepage is a repo).",
  };
}

/* Homebrew Cask — curated popular casks. The bulk API file is ~20MB; it is
 * filtered down to the curated subset here and never committed. */

const HOMEBREW_CASKS = [
  "firefox", "google-chrome", "brave-browser", "tor-browser", "visual-studio-code",
  "zed", "sublime-text", "jetbrains-toolbox", "github", "iterm2", "warp", "ghostty",
  "docker-desktop", "orbstack", "postman", "insomnia", "tableplus",
  "dbeaver-community", "figma", "notion", "obsidian", "slack", "discord",
  "telegram", "whatsapp", "signal", "zoom", "microsoft-teams", "spotify",
  "vlc", "iina", "obs", "audacity", "handbrake-app", "blender", "gimp",
  "inkscape", "krita", "libreoffice", "thunderbird", "bitwarden",
  "1password", "keepassxc", "rectangle", "raycast", "alfred",
  "cleanshot", "little-snitch", "tailscale-app",
  "protonvpn", "nordvpn", "google-drive", "dropbox", "syncthing-app",
  "transmission", "localsend", "calibre", "anki", "steam",
  "epic-games", "gog-galaxy",
];

async function collectHomebrew() {
  const url = "https://formulae.brew.sh/api/cask.json";
  process.stdout.write(`  homebrew: ${url} (bulk file, filtered to ${HOMEBREW_CASKS.length} curated casks)\n`);
  const data = await fetchExternalJson(url, { timeoutMs: 120_000 });
  if (!Array.isArray(data)) throw new Error("Homebrew cask API was not a list");
  const byToken = new Map(data.map((cask) => [cask.token, cask]));

  const items = [];
  for (const token of [...new Set(HOMEBREW_CASKS)]) {
    const cask = byToken.get(token);
    if (!cask || cask.deprecated || cask.disabled) {
      console.warn(`    homebrew ${token} skipped: ${cask ? "deprecated/disabled" : "not in cask API"}`);
      continue;
    }
    const title = cleanText(Array.isArray(cask.name) ? cask.name[0] : cask.name, 120) || token;
    const homepage = httpsOrUndefined(cask.homepage);
    // cask.url is the direct installer download. A few casks still carry an
    // uninterpolated #{...} placeholder or an http URL; those are dropped
    // rather than published as broken/insecure links.
    const download =
      typeof cask.url === "string" && !cask.url.includes("#{") ? httpsOrUndefined(cask.url) : undefined;
    const version = cleanText(cask.version, 60) || undefined;
    // The cask API publishes no icon; derive the product homepage's favicon.
    const icon = deriveIcon({ id: token, source: "homebrew", kind: "app", title, homepage })?.icon;
    items.push({
      id: token,
      source: "homebrew",
      kind: "app",
      category: "apps",
      title,
      description: cleanText(cask.desc) || `${title} for macOS, installable with Homebrew (brew install --cask ${token}).`,
      url: `https://formulae.brew.sh/cask/${encodeURIComponent(token)}`,
      ...(homepage ? { homepage } : {}),
      ...(icon ? { icon } : {}),
      ...(download ? { download } : {}),
      install: `brew install --cask ${token}`,
      ...(version ? { version } : {}),
      tags: ["homebrew", "macos"],
      platforms: ["macos"],
    });
  }
  if (items.length === 0) throw new Error("Homebrew collection produced no casks");
  return {
    items,
    label: "macOS apps (Homebrew Cask)",
    source: "https://formulae.brew.sh/api/cask.json",
    note: "Curated popular macOS apps from Homebrew Cask (https://formulae.brew.sh), filtered from the bulk cask API at collection time. Names, descriptions and versions are Homebrew's; links go to each cask's formulae.brew.sh page. download is the cask's direct https installer URL when Homebrew publishes one; install is the brew command for the cask. The cask API publishes no icon, so icon is the product homepage's favicon.",
  };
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

async function writeSnapshot(file, { items, label, source, note }, extra = {}) {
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
    source: source ?? (file.startsWith("huggingface-") ? "huggingface-hub-api" : "github-rest-api"),
    note:
      note ??
      (file.startsWith("huggingface-")
        ? "Public metrics snapshot from https://huggingface.co/api. Not every Hub resource is publicly accessible; missing fields are omitted."
        : "Public repository metadata snapshot from the GitHub REST API. starsDelta is measured against the previous committed snapshot."),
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

/**
 * Games/apps sources with graceful failure: a failed or suspiciously small
 * collection keeps the previous committed snapshot instead of overwriting
 * good data with nothing. Only CheapShark may write an empty first snapshot
 * (it bot-blocks some networks), and its note says exactly that.
 */
const EXTERNAL_SOURCES = [
  { key: "itch", file: "games-itch.json", collect: collectItch },
  { key: "freetogame", file: "games-freetogame.json", collect: collectFreeToGame },
  {
    key: "cheapshark",
    file: "games-deals.json",
    collect: collectCheapShark,
    emptySnapshot: (reason) => ({
      items: [],
      label: "game deals",
      source: "https://www.cheapshark.com/api/1.0/deals",
      note: `No deals in this snapshot: CheapShark could not be collected from the collector's network (${reason}). CheapShark bot-blocks some networks with a browser check; the next successful collection run will fill this file. No deals are invented in the meantime.`,
    }),
  },
  { key: "steam", file: "games-steam.json", collect: collectSteam },
  { key: "playstation", file: "ps4-games.json", collect: () => collectPlayStation("ps4") },
  { key: "playstation-ps5", file: "ps5-games.json", collect: () => collectPlayStation("ps5") },
  { key: "android", file: "games-android.json", collect: collectAndroid },
  { key: "ios", file: "games-ios.json", collect: collectIos },
  { key: "gog", file: "games-gog.json", collect: collectGog },
  { key: "winget", file: "apps-winget.json", collect: collectWinget },
  { key: "homebrew", file: "apps-homebrew.json", collect: collectHomebrew },
];

async function collectExternalSource({ key, file, collect, emptySnapshot }) {
  console.log(`Collecting ${key}…`);
  const previousCount = (await readExisting(file))?.items?.length ?? 0;
  let snapshot;
  try {
    snapshot = await collect();
  } catch (error) {
    console.warn(`  ! ${key} failed: ${error.message}`);
    if (previousCount > 0) {
      console.warn(`  = ${file} kept previous snapshot (${previousCount} items)`);
      return false;
    }
    if (!emptySnapshot) return false;
    snapshot = emptySnapshot(error.message);
  }
  if (previousCount > 0 && snapshot.items.length < previousCount / 2) {
    console.warn(
      `  ! ${key} returned only ${snapshot.items.length} items vs ${previousCount} previously; keeping previous snapshot`,
    );
    return false;
  }
  return writeSnapshot(file, snapshot);
}

/**
 * Shields.io endpoint badge data (public/data/stats.json), rewritten on every
 * collect run so the README record count can never go stale by hand. The
 * count matches scripts/validate.mjs: every items[] record plus every
 * alternatives[] record in groups[] files.
 */
async function writeStats() {
  let total = 0;
  for (const file of (await readdir(DATA_DIR)).filter((name) => name.endsWith(".json") && name !== "stats.json")) {
    const data = JSON.parse(await readFile(join(DATA_DIR, file), "utf8"));
    if (Array.isArray(data.items)) total += data.items.length;
    if (Array.isArray(data.groups)) {
      for (const group of data.groups) total += group.alternatives?.length ?? 0;
    }
  }
  const payload = {
    schemaVersion: 1,
    label: "records",
    message: total.toLocaleString("en-US"),
    color: "0d9488",
    totalRecords: total,
    generatedAt: NOW,
  };
  const previous = await readExisting("stats.json");
  if (previous?.totalRecords === total) {
    console.log("  = stats.json unchanged");
    return false;
  }
  await writeFile(join(DATA_DIR, "stats.json"), JSON.stringify(payload, null, 2) + "\n", "utf8");
  console.log(`  ✓ stats.json: ${payload.message} records`);
  return true;
}

async function main() {
  await mkdir(DATA_DIR, { recursive: true });
  const onlyArg = process.argv.find((arg) => arg.startsWith("--only="))?.slice("--only=".length);
  const only = onlyArg ? new Set(onlyArg.split(",").map((key) => key.trim()).filter(Boolean)) : null;
  const wanted = (key) => !only || only.has(key);

  if (wanted("github") && !GH_TOKEN) console.warn("! GITHUB_TOKEN is not set: unauthenticated GitHub search is limited to 10 requests/minute.");
  if (wanted("huggingface") && !HF_TOKEN) console.warn("! HF_TOKEN is not set: using the anonymous Hugging Face rate limit.");
  if (wanted("winget") && !GH_TOKEN) console.warn("! GITHUB_TOKEN is not set: winget uses one GitHub API request per package and may hit the unauthenticated rate limit.");

  let changed = 0;

  if (wanted("github")) {
    console.log("Collecting GitHub repositories…");
    const github = await collectGitHub();
    for (const [file, snapshot] of github.entries()) {
      if (await writeSnapshot(file, snapshot)) changed++;
    }
    if (await writeHistory(github)) changed++;
  }

  if (wanted("huggingface")) {
    console.log("Collecting Hugging Face Hub resources…");
    const hub = {
      "huggingface-models.json": await collectHub("models", "", "models", ["downloads", "likes", "lastModified"]),
      "huggingface-datasets.json": await collectHub("datasets", "", "datasets", ["downloads", "likes"]),
      "huggingface-spaces.json": await collectHub("spaces", "", "spaces", ["likes", "lastModified"]),
    };
    for (const [file, snapshot] of Object.entries(hub)) {
      if (await writeSnapshot(file, snapshot)) changed++;
    }
  }

  for (const source of EXTERNAL_SOURCES) {
    if (wanted(source.key) && (await collectExternalSource(source))) changed++;
  }

  if (await writeStats()) changed++;

  console.log(`\nDone. ${changed} file(s) updated.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
