#!/usr/bin/env node
/**
 * Icon backfill for the committed snapshots in public/data/.
 *
 * Many sources publish no icon of their own (GitHub repos, winget/Homebrew
 * manifests, curated app lists, some F-Droid games whose index entry has no
 * icon). For those, an icon is derived — never invented — from data already
 * in the record, in this order:
 *
 *   1. the same game's real Flathub icon from games.json (exact title match)
 *   2. Hugging Face: the owner's real avatar, resolved through the Hub API
 *      (api/organizations/<owner>/avatar, then api/users/<owner>/avatar)
 *   3. apps (winget / Homebrew / curated app-store & alternatives): the
 *      product homepage's favicon via Google's favicon service (host + path,
 *      so mozilla.org/firefox yields the Firefox icon, not Mozilla's), or the
 *      GitHub owner avatar when the homepage is a GitHub repo
 *   4. F-Droid games with no index icon: the source repo's GitHub owner
 *      avatar, else the homepage favicon (GitLab homepages resolve the
 *      owner's real GitLab avatar through its public API)
 *   5. GitHub repos/agents/MCP servers: https://github.com/<owner>.png
 *
 * Records with no derivable icon (OpenVault's own prompt library) are left
 * without one; the UI monogram fallback covers those.
 *
 * scripts/collect.mjs imports deriveIcon() so fresh collections keep icons.
 * Run directly (`node scripts/fill-icons.mjs`) to backfill the committed
 * snapshots, e.g. after editing a curated file by hand. Existing icons are
 * never overwritten, and each file's formatting (minified vs pretty) is kept.
 */
import { readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const DATA_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "data");
const UA = "OpenVault/1.0 (open-source discovery; +https://github.com/Mouade70/OpenVault-)";

/** GitHub owner avatar; ?size=128 keeps cards light. No API key needed. */
export function githubAvatarIcon(owner) {
  return owner ? `https://github.com/${encodeURIComponent(owner)}.png?size=128` : undefined;
}

/**
 * Site favicon at 128px via Google's favicon service. Host + path (capped)
 * because product pages under a shared host (google.com/chrome,
 * mozilla.org/firefox, jetbrains.com/toolbox-app) carry their own icon;
 * unknown paths fall back to the host favicon.
 */
export function faviconIcon(rawUrl) {
  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    return undefined;
  }
  if (!/^https?:$/.test(url.protocol) || !url.hostname.includes(".")) return undefined;
  const path = url.pathname.replace(/\/+$/, "");
  const domain = path && path.length <= 60 ? `${url.hostname}${path}` : url.hostname;
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`;
}

function githubOwnerOf(rawUrl) {
  const match = String(rawUrl ?? "").match(/^https:\/\/github\.com\/([^/?#]+)\/([^/?#]+)/);
  // github.com/apps/<slug> is GitHub's own app directory, not a repo owner.
  return match && match[1] !== "apps" ? match[1] : undefined;
}

function gitlabUserOf(rawUrl) {
  const match = String(rawUrl ?? "").match(/^https:\/\/gitlab\.com\/([^/?#]+)\//);
  return match ? match[1] : undefined;
}

/**
 * Winget packages whose manifest publishes no homepage. The favicon domain
 * is the product's own site (Blender's is also the app-store record's URL).
 */
const NO_HOMEPAGE_FAVICONS = {
  "BlenderFoundation.Blender": "https://www.blender.org/",
  "Adobe.Acrobat.Reader.64-bit": "https://get.adobe.com/reader/",
};

/**
 * Derive an icon for one record. `context` carries the resolved lookups:
 * { flathubIconByTitle: Map, hubAvatarByOwner: Map, gitlabAvatarByUser: Map }.
 * Returns { icon, method } or null when nothing honest can be derived.
 */
export function deriveIcon(item, context = {}) {
  if (!item || item.icon) return null;
  const { flathubIconByTitle, hubAvatarByOwner, gitlabAvatarByUser } = context;

  // Same game, real store icon already in the dataset (SuperTuxKart, OpenTTD).
  if (item.kind === "game" && flathubIconByTitle?.has(item.title?.toLowerCase())) {
    return { icon: flathubIconByTitle.get(item.title.toLowerCase()), method: "flathub-same-title" };
  }

  if (item.source === "huggingface") {
    const icon = hubAvatarByOwner?.get(item.owner);
    return icon ? { icon, method: "huggingface-owner-avatar" } : null;
  }

  // Apps: the product's own site beats a repo-owner avatar (GIMP's favicon
  // is Wilber; the GNOME avatar is not the app icon). Winget/Homebrew record
  // URLs point at the package registry, never at the product, so only the
  // homepage (or a curated record's product URL) is used.
  if (item.source === "winget" || item.source === "homebrew" || item.kind === "app") {
    const registryUrl = /formulae\.brew\.sh|microsoft\/winget-pkgs/.test(item.url ?? "");
    const target = item.homepage ?? (registryUrl ? undefined : item.url);
    const owner = githubOwnerOf(target);
    if (owner) return { icon: githubAvatarIcon(owner), method: "github-avatar-homepage" };
    const favicon = faviconIcon(target ?? NO_HOMEPAGE_FAVICONS[item.id]);
    return favicon ? { icon: favicon, method: "homepage-favicon" } : null;
  }

  // F-Droid games whose index entry carries no icon (F-Droid itself shows a
  // default placeholder for these): source repo owner, else homepage.
  if (item.source === "fdroid") {
    const repoOwner = typeof item.repo === "string" ? item.repo.split("/")[0] : undefined;
    if (repoOwner) return { icon: githubAvatarIcon(repoOwner), method: "github-avatar-repo" };
    const owner = githubOwnerOf(item.homepage);
    if (owner) return { icon: githubAvatarIcon(owner), method: "github-avatar-homepage" };
    const gitlabUser = gitlabUserOf(item.homepage);
    if (gitlabUser && gitlabAvatarByUser?.has(gitlabUser)) {
      return { icon: gitlabAvatarByUser.get(gitlabUser), method: "gitlab-owner-avatar" };
    }
    const favicon = faviconIcon(item.homepage);
    return favicon ? { icon: favicon, method: "homepage-favicon" } : null;
  }

  // GitHub repos and curated GitHub-hosted records (agents, MCP servers).
  const owner = githubOwnerOf(item.url);
  if (owner) return { icon: githubAvatarIcon(owner), method: "github-avatar" };

  // OpenVault's own prompts and anything else without a product site or
  // repo: leave iconless for the UI monogram fallback.
  return null;
}

async function fetchJson(url, headers = {}) {
  const response = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json", ...headers } });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

/** Small concurrency pool so avatar lookups stay polite. */
async function mapPool(values, limit, worker) {
  const results = new Map();
  let index = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, values.length) }, async () => {
      while (index < values.length) {
        const value = values[index++];
        results.set(value, await worker(value));
      }
    }),
  );
  return results;
}

/**
 * Resolve Hugging Face owner avatars. Owners are organizations or users;
 * both avatar endpoints return { avatarUrl } (null when the owner never set
 * one — those records stay iconless rather than getting a generic logo).
 */
export async function resolveHubAvatars(owners, headers = {}) {
  const resolved = await mapPool([...new Set(owners.filter(Boolean))], 6, async (owner) => {
    for (const kind of ["organizations", "users"]) {
      try {
        const data = await fetchJson(
          `https://huggingface.co/api/${kind}/${encodeURIComponent(owner)}/avatar`,
          headers,
        );
        if (typeof data?.avatarUrl === "string" && data.avatarUrl.startsWith("https://")) {
          return data.avatarUrl;
        }
        return undefined; // Known owner, no avatar set.
      } catch {
        // Not this kind of account; try the other.
      }
    }
    return undefined;
  });
  return new Map([...resolved].filter(([, icon]) => icon));
}

export async function resolveGitlabAvatars(users) {
  const resolved = await mapPool([...new Set(users.filter(Boolean))], 4, async (user) => {
    try {
      const data = await fetchJson(`https://gitlab.com/api/v4/users?username=${encodeURIComponent(user)}`);
      const avatar = Array.isArray(data) ? data[0]?.avatar_url : undefined;
      return typeof avatar === "string" && avatar.startsWith("https://") ? avatar : undefined;
    } catch {
      return undefined;
    }
  });
  return new Map([...resolved].filter(([, icon]) => icon));
}

function recordsOf(data) {
  if (Array.isArray(data.items)) return data.items;
  if (Array.isArray(data.groups)) return data.groups.flatMap((group) => group.alternatives ?? []);
  return [];
}

async function main() {
  const files = (await readdir(DATA_DIR)).filter((file) => file.endsWith(".json")).sort();
  const snapshots = new Map();
  for (const file of files) {
    const raw = await readFile(join(DATA_DIR, file), "utf8");
    snapshots.set(file, { raw, data: JSON.parse(raw) });
  }

  const flathubIconByTitle = new Map();
  const hubOwners = [];
  const gitlabUsers = [];
  for (const { data } of snapshots.values()) {
    for (const item of recordsOf(data)) {
      if (item.source === "flathub" && item.icon) {
        flathubIconByTitle.set(item.title.toLowerCase(), item.icon);
      }
      if (!item.icon && item.source === "huggingface") hubOwners.push(item.owner);
      if (!item.icon && item.source === "fdroid") gitlabUsers.push(gitlabUserOf(item.homepage));
    }
  }

  console.log(`Resolving ${new Set(hubOwners).size} Hugging Face owner avatars…`);
  const hubAvatarByOwner = await resolveHubAvatars(hubOwners);
  console.log(`  ${hubAvatarByOwner.size} resolved, ${new Set(hubOwners).size - hubAvatarByOwner.size} without an avatar`);
  const gitlabAvatarByUser = await resolveGitlabAvatars(gitlabUsers);
  const context = { flathubIconByTitle, hubAvatarByOwner, gitlabAvatarByUser };

  const methods = new Map();
  const remaining = [];
  for (const [file, { raw, data }] of snapshots) {
    const records = recordsOf(data);
    const before = records.filter((item) => !item.icon).length;
    let filled = 0;
    for (const item of records) {
      const derived = deriveIcon(item, context);
      if (derived) {
        item.icon = derived.icon;
        methods.set(derived.method, (methods.get(derived.method) ?? 0) + 1);
        filled++;
      } else if (!item.icon) {
        remaining.push(`${file}: ${item.title} (${item.source}/${item.kind})`);
      }
    }
    if (filled > 0) {
      // Keep each file's committed formatting: minified snapshots stay
      // minified, pretty-printed ones stay pretty.
      const pretty = raw.trimStart().startsWith('{\n');
      const output = pretty ? JSON.stringify(data, null, 2) + "\n" : JSON.stringify(data) + "\n";
      await writeFile(join(DATA_DIR, file), output, "utf8");
    }
    console.log(
      `${file.padEnd(32)} ${String(records.length).padStart(4)} records  missing icon ${before} -> ${before - filled}`,
    );
  }

  console.log("\nFilled by method:");
  for (const [method, count] of [...methods].sort((a, b) => b[1] - a[1])) {
    console.log(`  ${method.padEnd(28)} ${count}`);
  }
  console.log(`\nStill iconless (${remaining.length}, UI monogram fallback):`);
  for (const line of remaining) console.log(`  ${line}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
