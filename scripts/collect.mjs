#!/usr/bin/env node
/**
 * OpenVault data collector.
 *
 * Pulls public metadata from the GitHub REST API, the Hugging Face Hub API,
 * itch.io RSS feeds, the FreeToGame catalog, CheapShark deals, the Steam
 * storefront, winget-pkgs manifests and the Homebrew Cask API; validates +
 * normalizes every record,
 * and writes the JSON snapshots the static site reads at runtime. The
 * games/apps sources are keyless; no API key ever reaches the browser.
 *
 * Usage:
 *   GITHUB_TOKEN=... node scripts/collect.mjs
 *   node scripts/collect.mjs --only=itch,freetogame,cheapshark,steam,winget,homebrew
 *
 * A source that fails (or returns far fewer records than the committed
 * snapshot) never overwrites good data: the previous snapshot is kept and
 * the failure is logged. CheapShark bot-blocks some networks; with no
 * previous snapshot it writes an empty file whose note says so.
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
    items: items.slice(0, 60),
    label: "itch.io games",
    source: "https://itch.io/games/top-rated.xml + https://itch.io/games/newest.xml",
    note: "Games from itch.io's public top-rated and newest RSS feeds (top-rated first, deduped, capped at 60). Titles, prices, genres and platforms are as published by each developer on itch.io; links go to the game's itch.io page.",
  };
}

/* FreeToGame — public catalog API, no key. Sorted by popularity upstream. */

async function collectFreeToGame() {
  const url = "https://www.freetogame.com/api/games?sort-by=popularity";
  process.stdout.write(`  freetogame: ${url}\n`);
  const data = await fetchExternalJson(url);
  if (!Array.isArray(data)) throw new Error("FreeToGame catalog was not a list");

  const items = [];
  for (const game of data.slice(0, 80)) {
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
    note: "Top free-to-play games by popularity from the FreeToGame catalog (https://www.freetogame.com). Metadata is FreeToGame's; links go to each game's FreeToGame profile. Price 0 means free to play, not free of in-game purchases. The top games also carry FreeToGame's long description as story, extra screenshots and minimum system requirements; FreeToGame publishes no rating, so none is shown.",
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
    if (items.length >= 24 || attempts >= 40) break;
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
    note: "Curated popular Windows apps from the winget community repository (microsoft/winget-pkgs), latest manifest version at collection time. Names, publishers, descriptions and licences come from each package's own manifest; links go to the manifest folder. download is the direct https installer URL from the package's installer manifest (x64 preferred) when one is published; install is the winget command for the package.",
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
    items.push({
      id: token,
      source: "homebrew",
      kind: "app",
      category: "apps",
      title,
      description: cleanText(cask.desc) || `${title} for macOS, installable with Homebrew (brew install --cask ${token}).`,
      url: `https://formulae.brew.sh/cask/${encodeURIComponent(token)}`,
      ...(homepage ? { homepage } : {}),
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
    note: "Curated popular macOS apps from Homebrew Cask (https://formulae.brew.sh), filtered from the bulk cask API at collection time. Names, descriptions and versions are Homebrew's; links go to each cask's formulae.brew.sh page. download is the cask's direct https installer URL when Homebrew publishes one; install is the brew command for the cask.",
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

  console.log(`\nDone. ${changed} file(s) updated.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
