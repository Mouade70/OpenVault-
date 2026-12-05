# OpenVault V3

An open-source discovery platform for developers, AI builders, researchers and security learners. One
search box for GitHub repositories, Hugging Face models, datasets and Spaces, prompts, agent skills,
developer tools, scripts, apps and ethical security projects.

Static site. No database, no server runtime, no accounts, no paid services, no API secrets in the
browser.

- **Frontend:** React 19 + TypeScript + Vite 7, Fuse.js fuzzy search, Framer Motion, Lucide icons, one
  hand-written CSS design system (iOS-inspired liquid glass, light-first, dark theme, RTL).
- **Data:** JSON snapshots in `public/data/`, refreshed by GitHub Actions from public APIs.
- **Hosting:** GitHub Pages with hash routing. PWA offline shell via `public/sw.js`.

---

## Quick start

```bash
npm install
npm run dev          # http://localhost:5173
```

```bash
npm run typecheck    # tsc --noEmit
npm run build        # typecheck + production build into dist/
npm run preview      # serve the production build
npm run validate     # validate every committed JSON snapshot
npm run collect      # refresh snapshots (needs GITHUB_TOKEN for a useful rate limit)
npm run linkcheck    # write public/data/health.json (reachability only)
```

Requires Node 20+ (developed on Node 26).

---

## Routes

| Route | Page |
| --- | --- |
| `/` | Home: hero, global search, stats, eight discovery sections, collections |
| `/explore` | Category index with live counts |
| `/search` | Local Fuse search + live GitHub / Hugging Face results |
| `/trending` | Star growth (from `history.json`), popularity, rising repos |
| `/ai` | AI discovery: 12 capability areas + model explorer + agent stack |
| `/store` | App Store: 36 curated apps, category and platform filters |
| `/prompts` | Prompt & agent workspace: library + local playground |
| `/toolkit` | Twelve local utilities |
| `/downloads` | Source ZIP, releases, clone commands, honest download history |
| `/compare` | Two or three resources, metadata-only comparison |
| `/alternatives` | Curated proprietary → open-source mappings |
| `/health` | Link checks, archived repos, missing licences, duplicate titles |
| `/vault` (`/saved`) | Bookmarks, collections, notes, tags, downloads, export/import |
| `/github`, `/huggingface` | Live-source explorers with pagination |
| `/skills`, `/tools`, `/hacking`, `/scripts`, `/apps`, `/open-source`, `/developers` | Category pages |
| `/r/:source/:id` | Detail: metadata, releases, README preview, note, tags, similar |
| `/about`, `/submit`, `/privacy`, `/terms` | Static pages (English) |

`/prompts` and `/ai` are the V3 workspaces; the older category listings for those two ids remain
reachable through search. Hash routing means only `/` is independently indexable by search engines.

---

## Implemented features

| Area | What actually works |
| --- | --- |
| Global search | Fuse.js over 929 local records (weighted title/owner/description/tags), instant suggestions, Arabic-aware folding, recent queries, plus explicit live GitHub/HF search |
| Command palette | `Ctrl/⌘ K` or `/`: fuzzy resources, page jumps, theme switch, recent searches, full search fallback |
| AI Discovery | 12 capability tiles computed from the index, model explorer with pipeline filter, agent/MCP listings |
| App Store | Platform and category filters, GitHub avatar icons with monogram fallback, licence and platform metadata, detail page with live releases |
| Download Center | GitHub source ZIP, release assets with real sizes and counts, clone command copy, browser-only history (no fake progress bar) |
| Project Intelligence | Similar projects from shared tags/category, plain-text README preview, archived and health signals |
| Compare Center | Two or three records, only collected fields, differing values highlighted, shareable `?ids=` link |
| Personal Vault | Bookmarks, collections (create/rename/delete), private notes, personal tags, download and search history, JSON export, validating merge import |
| Alternatives | 19 curated groups / 30 alternatives, hand-checked, linked to the original project |
| Toolkit | Hash (Web Crypto), Base64, URL, JSON, JWT decode, timestamps, UUID v4, line diff, case, slug, regex, colour. Everything local |
| Prompt workspace | 14 original prompts, copy, private edited copy saved to the vault, character/word/token estimate. No model is called |
| Trending radar | Daily/weekly/monthly growth **only** when two committed snapshots overlap; otherwise labelled popularity |
| Health | CI link checker, archived flags, missing licence list, duplicate-title review table. Clearly not a safety audit |
| i18n | English / French / Arabic with RTL, persisted choice, translated shell, home, actions and states |
| Theme + PWA | Light/dark persistence, install prompt, offline badge, update notice, offline shell and data cache |
| Accessibility | Skip link, focus-visible rings, labelled controls, dialog focus trap, keyboard palette, reduced-motion support |

---

## Data pipeline

`public/data/` holds the committed snapshots. Three scripts, all Node built-ins:

1. **`scripts/collect.mjs`** — GitHub REST + Hugging Face Hub → normalized records.
   - Never overwrites a valid file with an empty or invalid response (`validate()` filters first).
   - Writes `starsDelta` only between two snapshots of the same repository.
   - Appends one **`history.json`** star snapshot per day, capped at 90 days. No history is invented.
2. **`scripts/validate.mjs`** — validates `items[]`, `groups[]`, `entries[]` and `snapshots[]` shapes,
   URLs, kinds, sources, categories and platforms. Run in CI before committing.
3. **`scripts/linkcheck.mjs`** — HEAD/GET each unique `https` URL, writes `health.json`. A run with
   more than 50% failures keeps the previous file.

Aux files (`alternatives.json`, `health.json`, `history.json`) are **not** part of the main resource
index; they load through `loadAux()`.

### Workflows

| File | Trigger | Does |
| --- | --- | --- |
| `.github/workflows/collect.yml` | every 6 h, manual | collect → validate → commit `public/data` |
| `.github/workflows/health.yml` | weekly, manual | link check → validate → commit `health.json` |
| `.github/workflows/deploy.yml` | push to `main`, manual | build with resolved base path → GitHub Pages |

Secrets (Actions only, never in the bundle): `OPENVAULT_GITHUB_TOKEN`, `OPENVAULT_HF_TOKEN`.

> **Security note:** tokens pasted into a chat during development must be rotated. Commits made by the
> built-in `GITHUB_TOKEN` do not trigger `deploy.yml`, so data changes appear on the next deploy run or
> a manual dispatch.

---

## PWA

- `public/manifest.webmanifest` — standalone display, scope and start URL relative to the deploy base.
- `public/sw.js` — navigation network-first with cached shell, same-origin assets cache-first, data
  network-first with snapshot fallback. Cross-origin API calls are never cached.
- Registration happens **only in production builds** (`main.tsx`); the dev server is never shadowed by
  a stale worker.
- Icons are SVG (`any maskable`). Raster 192/512 PNGs are deferred; some older installers prefer them.

---

## Security and honesty rules enforced in code

- All external links use `rel="noopener noreferrer"`.
- README and prompt content is decoded to **plain text** and rendered in `<pre>` — never injected as HTML.
- Downloads are ordinary links/windows started by the user; nothing auto-executes, nothing is mirrored.
- Checksums are shown only when a publisher provides them; OpenVault does not compute or vouch for them.
- Metrics come from committed API snapshots and are labelled with their date. Missing values render as
  `—`, never as zero.
- Growth, similarity, alternatives and duplicate grouping are labelled as calculated or curated rather
  than upstream facts.
- Vault data stays in `localStorage`. Import validates the `app: "openvault"` marker and sanitises URLs.

---

## Deployment

1. Push the repository to GitHub. `deploy.yml` resolves `BASE_PATH` automatically: `/` for
   `<user>.github.io`, `/<repo>/` otherwise.
2. Settings → Pages → Source: **GitHub Actions**.
3. Add `OPENVAULT_GITHUB_TOKEN` and `OPENVAULT_HF_TOKEN` repository secrets.
4. Set your domain in `index.html` (canonical/OG), `public/sitemap.xml`, `public/robots.txt` and
   `src/data/site.ts` (`repo` enables the issue-based submit flow).
5. Optional: run **Collect resource data** and **Check resource links** once manually to populate
   `history.json` (needs two days for growth) and `health.json`.

Local subpath check:

```bash
BASE_PATH=/openvault/ npm run build
```

---

## Implemented vs deferred

**Implemented:** discovery, search, live source explorers, AI hub, store, downloads, compare,
alternatives, prompts, toolkit, vault, health, trending growth, detail intelligence, command palette,
i18n with RTL, theme, PWA shell, three workflows, strict validation.

**Deferred (deliberately):**

- Locale-prefixed routes (`/fr/…`); language is a stored preference, not a URL.
- Raster PWA icons (192/512 PNG) and a maskable safe-zone asset.
- Media/asset download progress — the browser owns transfers; showing a percentage would be fabricated.
- Per-app release prefetch on the Store grid (detail pages fetch releases on demand to respect rate limits).
- Server-side full-text search; hash routing also caps SEO to the root document.
- A UI end-to-end test suite; `validate` covers the data contract, `tsc` covers types.
- Full content management for static prose; those pages remain English by design.

---

## Known limits

- Live GitHub/HF calls are anonymous and rate-limited; the UI falls back to committed snapshots and
  labels older numbers with the snapshot date.
- `history.json` only becomes meaningful after two daily collection runs.
- `health.json` records reachability at one moment. Redirects, bot walls and transient 5xx responses can
  mark a healthy page as failed; the page says so.
- The JS bundle is ~600 kB raw (~190 kB gzip), dominated by React and Framer Motion. Route-level code
  splitting is a reasonable next step.

---

Metadata belongs to the original authors and projects. OpenVault does not host or redistribute
binaries, and nothing here is a security endorsement. See `LICENSE`.
