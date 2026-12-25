#!/usr/bin/env node
/**
 * Static link checker. Reads every committed snapshot, calls each unique https
 * URL once, and writes public/data/health.json.
 *
 * Reachability only: a 200 says nothing about safety, quality or licensing.
 * A run that fails more than half its checks keeps the previous file, so a
 * blocked CI runner cannot wipe a valid health report.
 */
import { readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DATA_DIR = join(ROOT, "public", "data");
const LIMIT = Number(process.env.LINKCHECK_LIMIT || 400);
const CONCURRENCY = 6;
const TIMEOUT = 8000;
const NOW = new Date().toISOString();

async function collectUrls() {
  const files = (await readdir(DATA_DIR)).filter((file) => file.endsWith(".json") && file !== "health.json");
  const urls = new Set();

  for (const file of files) {
    let data;
    try {
      data = JSON.parse(await readFile(join(DATA_DIR, file), "utf8"));
    } catch {
      continue;
    }
    const add = (value) => {
      if (typeof value !== "string" || !/^https:\/\//.test(value)) return;
      urls.add(value);
    };
    for (const item of data.items ?? []) add(item.url);
    for (const group of data.groups ?? []) {
      add(group.targetUrl);
      for (const item of group.alternatives ?? []) add(item.url);
    }
  }

  return [...urls].sort().slice(0, LIMIT);
}

async function check(url) {
  const attempt = async (method) => {
    const response = await fetch(url, {
      method,
      redirect: "follow",
      signal: AbortSignal.timeout(TIMEOUT),
      headers: method === "GET" ? { Accept: "text/html,*/*", Range: "bytes=0-512" } : { Accept: "*/*", "User-Agent": "OpenVault-LinkCheck/1.0" },
    });
    return response;
  };

  try {
    let response = await attempt("HEAD");
    if ([403, 405, 501].includes(response.status)) response = await attempt("GET");
    return { url, status: response.status, ok: response.status < 400, checkedAt: NOW };
  } catch (error) {
    return { url, status: null, ok: false, checkedAt: NOW, note: error.name === "TimeoutError" ? "timeout" : "network error" };
  }
}

async function main() {
  const urls = await collectUrls();
  if (urls.length === 0) {
    console.error("No URLs found; leaving health.json untouched.");
    process.exit(1);
  }

  console.log(`Checking ${urls.length} links (${CONCURRENCY} at a time)…`);
  const entries = [];
  let index = 0;

  async function worker() {
    while (index < urls.length) {
      const url = urls[index++];
      entries.push(await check(url));
      if (entries.length % 25 === 0) process.stdout.write(`  ${entries.length}/${urls.length}\n`);
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  entries.sort((a, b) => a.url.localeCompare(b.url));

  const failed = entries.filter((entry) => !entry.ok).length;
  if (failed > entries.length / 2) {
    console.error(`✗ ${failed}/${entries.length} checks failed. Keeping the previous health.json (likely a network or CI problem).`);
    process.exit(1);
  }

  const payload = {
    generatedAt: NOW,
    checked: entries.length,
    note: "Reachability at one moment, produced by scripts/linkcheck.mjs. Not a security, quality or licence audit.",
    entries,
  };
  await writeFile(join(DATA_DIR, "health.json"), JSON.stringify(payload, null, 2) + "\n", "utf8");
  console.log(`✓ health.json: ${entries.length} links, ${failed} failed`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
