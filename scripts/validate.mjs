#!/usr/bin/env node
/**
 * Validates every committed snapshot. Run locally with `node scripts/validate.mjs`
 * and in CI before the collector's changes are committed.
 *
 * Handles three shapes: resource snapshots (`items[]`), alternatives (`groups[]`),
 * and the health/history files written by scripts/linkcheck.mjs and collect.mjs.
 */
import { readdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const DATA_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "data");
const REQUIRED = ["id", "title", "url", "source", "category", "kind"];
const SOURCES = new Set([
  "github",
  "huggingface",
  "curated",
  "flathub",
  "fdroid",
  "itch",
  "freetogame",
  "cheapshark",
  "winget",
  "homebrew",
  "steam",
  "playstation",
  "gog",
  "apple",
  "ps4",
  "ps5",
]);
const CATEGORIES = new Set([
  "prompts",
  "skills",
  "tools",
  "ai",
  "hacking",
  "scripts",
  "apps",
  "opensource",
  "huggingface",
  "developers",
  "games",
  "ps4",
  "ps5",
]);
const KINDS = new Set([
  "repo",
  "model",
  "dataset",
  "space",
  "prompt",
  "skill",
  "agent",
  "mcp",
  "tool",
  "app",
  "game",
  "script",
  "resource",
]);
const PLATFORMS = new Set(["windows", "macos", "linux", "android", "ios", "web", "self-hosted", "ps4", "ps5"]);
const CONSOLE_CATEGORIES = new Set(["exploits-hosts", "payloads", "homebrew-apps", "tools", "homebrew-games"]);

const problems = [];
let total = 0;
let files = 0;
let statsTotal = null;

function checkResource(item, where, seen) {
  for (const key of REQUIRED) {
    if (!item[key]) problems.push(`${where}: missing "${key}"`);
  }
  if (!/^https:\/\//.test(item.url ?? "")) problems.push(`${where}: url must be https`);
  if (item.source && !SOURCES.has(item.source)) problems.push(`${where}: unknown source "${item.source}"`);
  if (item.category && !CATEGORIES.has(item.category)) problems.push(`${where}: unknown category "${item.category}"`);
  if (item.kind && !KINDS.has(item.kind)) problems.push(`${where}: unknown kind "${item.kind}"`);
  for (const platform of item.platforms ?? []) {
    if (!PLATFORMS.has(platform)) problems.push(`${where}: unknown platform "${platform}"`);
  }
  // PS4/PS5 homebrew grouping + firmware note, when present.
  for (const key of ["ps4Category", "ps5Category"]) {
    if (item[key] !== undefined && !CONSOLE_CATEGORIES.has(item[key])) {
      problems.push(`${where}: unknown ${key} "${item[key]}"`);
    }
  }
  if (item.firmware !== undefined && !(typeof item.firmware === "string" && item.firmware.length > 0)) {
    problems.push(`${where}: firmware must be a non-empty string`);
  }
  // Optional numeric fields from the games/deals sources: when present they
  // must be real numbers in range, never strings or estimates.
  for (const key of ["price", "normalPrice"]) {
    if (item[key] !== undefined && !(typeof item[key] === "number" && Number.isFinite(item[key]) && item[key] >= 0)) {
      problems.push(`${where}: ${key} must be a non-negative number`);
    }
  }
  if (item.savings !== undefined && !(typeof item.savings === "number" && item.savings >= 0 && item.savings <= 100)) {
    problems.push(`${where}: savings must be a number between 0 and 100`);
  }
  if (item.dealRating !== undefined && !(typeof item.dealRating === "number" && item.dealRating >= 0 && item.dealRating <= 10)) {
    problems.push(`${where}: dealRating must be a number between 0 and 10`);
  }
  // Rating scales differ per source (5-star stores, Metacritic 0-100,
  // Steam percent); the label in ratingText carries the scale.
  if (item.rating !== undefined && !(typeof item.rating === "number" && Number.isFinite(item.rating) && item.rating >= 0 && item.rating <= 100)) {
    problems.push(`${where}: rating must be a number between 0 and 100`);
  }
  if (item.ratingCount !== undefined && !(Number.isInteger(item.ratingCount) && item.ratingCount >= 0)) {
    problems.push(`${where}: ratingCount must be a non-negative integer`);
  }
  for (const key of ["storeName", "genre", "ratingText"]) {
    if (item[key] !== undefined && !(typeof item[key] === "string" && item[key].length > 0)) {
      problems.push(`${where}: ${key} must be a non-empty string`);
    }
  }
  // Icons are derived or published as https for every source now.
  if (item.icon !== undefined && !/^https:\/\//.test(item.icon)) {
    problems.push(`${where}: icon must be https`);
  }
  // New games/apps sources only publish https links; older snapshots contain
  // some http homepages, so this check is scoped to the new sources.
  if (["itch", "freetogame", "cheapshark", "winget", "homebrew", "steam", "playstation", "gog", "apple", "fdroid"].includes(item.source)) {
    for (const key of ["homepage", "download"]) {
      if (item[key] !== undefined && !/^https:\/\//.test(item[key])) {
        problems.push(`${where}: ${key} must be https`);
      }
    }
  }
  if (seen) {
    if (seen.has(item.id)) problems.push(`${where}: duplicate id "${item.id}"`);
    seen.add(item.id);
  }
  total++;
}

const entries = (await readdir(DATA_DIR)).filter((file) => file.endsWith(".json")).sort();
if (entries.length === 0) problems.push("public/data contains no JSON files");

for (const file of entries) {
  let data;
  try {
    data = JSON.parse(await readFile(join(DATA_DIR, file), "utf8"));
  } catch (error) {
    problems.push(`${file}: invalid JSON (${error.message})`);
    continue;
  }
  files++;

  if (file === "stats.json") {
    // Shields.io endpoint badge written by collect.mjs; checked against the
    // counted total after the loop so the README badge can never drift.
    if (data.schemaVersion !== 1 || data.label !== "records" || typeof data.message !== "string") {
      problems.push("stats.json: not a shields.io endpoint payload");
    }
    if (!Number.isInteger(data.totalRecords) || data.totalRecords < 0) {
      problems.push("stats.json: totalRecords must be a non-negative integer");
    } else {
      statsTotal = data.totalRecords;
    }
    console.log(`${file.padEnd(28)} badge`);
    continue;
  }

  if (Array.isArray(data.groups)) {
    data.groups.forEach((group, index) => {
      const where = `${file}.groups[${index}]`;
      for (const key of ["id", "target", "targetUrl", "targetNote", "category"]) {
        if (!group[key]) problems.push(`${where}: missing "${key}"`);
      }
      if (!/^https:\/\//.test(group.targetUrl ?? "")) problems.push(`${where}: targetUrl must be https`);
      if (!Array.isArray(group.alternatives) || group.alternatives.length === 0) {
        problems.push(`${where}: alternatives must be a non-empty array`);
        return;
      }
      group.alternatives.forEach((item, altIndex) => checkResource(item, `${where}.alternatives[${altIndex}]`));
    });
    console.log(`${file.padEnd(28)} ${String(data.groups.length).padStart(4)} groups`);
    continue;
  }

  if (Array.isArray(data.snapshots)) {
    if (!data.generatedAt) problems.push(`${file}: missing generatedAt`);
    data.snapshots.forEach((snapshot, index) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(snapshot.date ?? "")) {
        problems.push(`${file}.snapshots[${index}]: date must be YYYY-MM-DD`);
      }
      if (!snapshot.stars || typeof snapshot.stars !== "object") {
        problems.push(`${file}.snapshots[${index}]: stars must be an object`);
      }
    });
    console.log(`${file.padEnd(28)} ${String(data.snapshots.length).padStart(4)} snapshots`);
    continue;
  }

  if (Array.isArray(data.entries)) {
    if (!data.generatedAt) problems.push(`${file}: missing generatedAt`);
    data.entries.forEach((entry, index) => {
      const where = `${file}.entries[${index}]`;
      if (!/^https:\/\//.test(entry.url ?? "")) problems.push(`${where}: url must be https`);
      if (typeof entry.ok !== "boolean") problems.push(`${where}: ok must be a boolean`);
      if (!entry.checkedAt) problems.push(`${where}: missing checkedAt`);
    });
    console.log(`${file.padEnd(28)} ${String(data.entries.length).padStart(4)} links`);
    continue;
  }

  if (!Array.isArray(data.items)) {
    problems.push(`${file}: unrecognised shape (expected items[], groups[], entries[] or snapshots[])`);
    continue;
  }
  if (!data.generatedAt) problems.push(`${file}: missing generatedAt`);

  const seen = new Set();
  data.items.forEach((item, index) => checkResource(item, `${file}[${index}]`, seen));
  // games-deals.json may legitimately be empty: CheapShark bot-blocks some
  // networks, and the collector then writes an empty snapshot whose note
  // says so instead of inventing deals. Every other file must have records.
  if (data.items.length === 0 && !(file === "games-deals.json" && typeof data.note === "string" && data.note.length > 0)) {
    problems.push(`${file}: no records`);
  }
  console.log(`${file.padEnd(28)} ${String(data.items.length).padStart(4)} records`);
}

if (total === 0) problems.push("no records collected at all");
if (statsTotal !== null && statsTotal !== total) {
  problems.push(`stats.json: badge says ${statsTotal} records but snapshots hold ${total} (rerun collect)`);
}

if (problems.length) {
  console.error(`\n✗ ${problems.length} problem(s):`);
  for (const problem of problems.slice(0, 50)) console.error(`  - ${problem}`);
  process.exit(1);
}
console.log(`\n✓ ${total} records across ${files} files`);
