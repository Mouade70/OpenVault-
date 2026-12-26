<div align="center">

<img src="docs/banner.svg" alt="OpenVault — Discover. Explore. Build. Merry Christmas and Happy Holidays." width="100%" />

# OpenVault

**One search box for GitHub repositories, Hugging Face models, prompts, agent skills, apps and games.**

An open-source discovery platform for developers, AI builders, researchers and security learners,
dressed in iOS 26 Liquid Glass. Static site. No database, no server runtime, no accounts,
no paid services, no API secrets in the browser.

[![License: MIT](https://img.shields.io/badge/license-MIT-0d9488.svg)](LICENSE)
[![React 19](https://img.shields.io/badge/React-19-0b1220.svg?logo=react&logoColor=61dafb)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-0b1220.svg?logo=typescript&logoColor=3178c6)](https://www.typescriptlang.org)
[![Vite 7](https://img.shields.io/badge/Vite-7-0b1220.svg?logo=vite&logoColor=646cff)](https://vite.dev)
[![Liquid Glass](https://img.shields.io/badge/iOS%2026-Liquid%20Glass-0d9488.svg)](#design)
[![PWA](https://img.shields.io/badge/PWA-offline--ready-0d9488.svg)](#pwa)
[![i18n](https://img.shields.io/badge/i18n-EN%20%C2%B7%20FR%20%C2%B7%20Arabic%20RTL-0b1220.svg)](#features)
[![Live demo](https://img.shields.io/badge/live%20demo-Vercel-000000.svg?logo=vercel&logoColor=white)](https://openvault-orcin.vercel.app)
[![GitHub stars](https://img.shields.io/github/stars/Mouade70/OpenVault-?style=flat&color=0d9488)](https://github.com/Mouade70/OpenVault-/stargazers)
[![Last commit](https://img.shields.io/github/last-commit/Mouade70/OpenVault-?color=0b1220)](https://github.com/Mouade70/OpenVault-/commits/main)
[![Records](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2FMouade70%2FOpenVault-%2Fmain%2Fpublic%2Fdata%2Fstats.json)](public/data/stats.json)

[Live demo](https://openvault-orcin.vercel.app) · [Features](#features) · [Screenshots](#screenshots) · [Design](#design) · [How it works](#how-it-works) · [Quick start](#quick-start) · [Data pipeline](#data-pipeline) · [Roadmap](#roadmap) · [Contributing](#contributing)

</div>

---

<div align="center">

<img src="docs/icons/wreath.svg" width="30" alt="" />&nbsp;&nbsp;<img src="docs/icons/tree.svg" width="30" alt="" />&nbsp;&nbsp;<img src="docs/icons/bell.svg" width="30" alt="" />

### Merry Christmas and Happy Holidays

*Season's greetings from OpenVault. May your builds be green, your searches be instant,
and your holidays be calm and bright. Thank you for exploring open source with us this year —
here is to discovering even more together in the new one.*

The app itself wears a quiet Christmas layer in season (1 December – 6 January): a garland with
ornaments, string lights, a greeting banner and a tree on the homepage. It can be toggled anytime
from the holiday decorations button in the header.

</div>

---

## Why OpenVault?

Useful open-source work is scattered: repositories on GitHub, models and Spaces on Hugging Face,
prompts in gists, agent skills in READMEs, apps and games across a dozen stores. OpenVault puts a
single, fast, privacy-respecting search surface over all of it — **1,760 records** today, counted
live by the badge above — and keeps working offline.

- **Discover** — fuzzy local search over the full catalogue, plus explicit live GitHub / Hugging Face search.
- **Explore** — AI capability areas, an App Store-style storefront, 633 games, PlayStation hubs,
  trending radar, alternatives to proprietary tools.
- **Build** — save resources to a private local vault, compare candidates, copy prompts, and use
  twelve local utilities.

No account is required, nothing you save leaves your browser, and every number shown is labelled
with where it came from.

---

## Screenshots

Fresh screenshots of the current published app (Christmas edition, iOS 26 Liquid Glass) — real
captures, not mockups. Cover art loads from each source's CDN in your browser; in the capture
environment some covers fall back to their gradient placeholders.

| Home | Games |
| :---: | :---: |
| <img src="docs/screenshots/home.svg" alt="OpenVault home with Christmas garland, tree and Liquid Glass search" width="100%" /> | <img src="docs/screenshots/games.svg" alt="OpenVault Games catalogue, 633 titles" width="100%" /> |
| **App Store** | **PlayStation** |
| <img src="docs/screenshots/store.svg" alt="OpenVault App Store storefront" width="100%" /> | <img src="docs/screenshots/playstation.svg" alt="OpenVault PlayStation hub, PS4 and PS5" width="100%" /> |
| **Detail — GitHub-flavoured Markdown** | **Mobile** |
| <img src="docs/screenshots/detail-markdown.svg" alt="OpenVault detail page with rendered Markdown prompt text" width="100%" /> | <img src="docs/screenshots/home-mobile.svg" alt="OpenVault home on mobile" width="240" /> |

<p align="center">
  <img src="docs/screenshots/home-ar-dark-mobile.svg" alt="OpenVault home in Arabic RTL, dark theme, on mobile" width="280" />
  <br />
  <sub>Arabic RTL, dark theme, floating Liquid Glass tab bar — brand names stay in English.</sub>
</p>

---

## Features

| | Area | What it does |
| :---: | --- | --- |
| <img src="docs/icons/search.svg" width="22" alt="" /> | **Global search** | Fuse.js fuzzy search over the full local catalogue (live record count in the badge above), weighted title / owner / description / tags, instant suggestions, Arabic-aware folding, recent queries, plus explicit live GitHub and Hugging Face search. |
| <img src="docs/icons/glass.svg" width="22" alt="" /> | **iOS 26 Liquid Glass** | A full redesign on the [`@creativoma/liquid-glass`](https://www.npmjs.com/package/@creativoma/liquid-glass) React library: real edge refraction on the floating header, tab bar and hero search, glass sidebar, command palette, sheets, segmented controls and buttons over a teal / blue / amber colour field. Light and dark themes, reduced-transparency and reduced-motion fallbacks. |
| <img src="docs/icons/sparkles.svg" width="22" alt="" /> | **AI Discovery** | 12 capability areas computed from the index, a model explorer with pipeline filters, and agent / MCP listings. |
| <img src="docs/icons/store.svg" width="22" alt="" /> | **App Store** | App Store-style storefront with uniform covers, full untruncated names, rating stars, price pills and GET buttons: 161 applications — curated open-source apps plus winget (Windows) and Homebrew Cask (macOS) catalogues with direct installer downloads and install commands. |
| <img src="docs/icons/gamepad.svg" width="22" alt="" /> | **Games** | 633 games: open-source titles from Flathub and F-Droid, indie games from itch.io, free-to-play picks from FreeToGame (with story and system requirements), Steam and GOG titles with ratings and story, Android games from F-Droid, iOS chart games from the App Store, and store deals via CheapShark — with source, price and rating filters. A PlayStation section (PS4/PS5 switcher) lists 63 official PS4 games (19 free to play) plus 35 legitimate PS4 homebrew projects, and 78 official PS5 games (22 free to play) plus 25 legitimate PS5 homebrew projects — etaHEN, payloads, apps and tools — all with cover art, US store prices and firmware filters (official links only, no pirated games). |
| <img src="docs/icons/markdown.svg" width="22" alt="" /> | **Markdown rendering** | Detail pages render READMEs and prompt text as GitHub-flavoured Markdown — headings, tables, task lists, alerts, syntax-highlighted code with copy buttons, collapsible sections and badges — sanitised with DOMPurify, with relative links and images resolved back to GitHub, and a Rendered / Raw toggle. |
| <img src="docs/icons/vault.svg" width="22" alt="" /> | **Personal Vault** | Bookmarks, collections, private notes, personal tags, recently viewed, download and search history, JSON export and validating merge import — all in `localStorage`. |
| <img src="docs/icons/trending.svg" width="22" alt="" /> | **Trending radar** | Daily / weekly / monthly star growth, shown only when two committed snapshots overlap; otherwise honestly labelled popularity. |
| <img src="docs/icons/scale.svg" width="22" alt="" /> | **Compare & Alternatives** | Compare two or three resources on collected fields only, with shareable links; 19 curated proprietary → open-source alternative groups (30 alternatives). |
| <img src="docs/icons/message.svg" width="22" alt="" /> | **Prompt workspace** | Original prompts with rendered Markdown, copy, private edited copies saved to the vault, Write / Preview editing, and character / word / token estimates. No model is called. |
| <img src="docs/icons/wrench.svg" width="22" alt="" /> | **Toolkit** | Twelve local utilities: hash (Web Crypto), Base64, URL, JSON, JWT decode, timestamps, UUID v4, line diff, case, slug, regex, colour. Everything runs locally. |
| <img src="docs/icons/heart-pulse.svg" width="22" alt="" /> | **Health** | Link checks, archived flags, missing-licence list and duplicate-title review. Clearly not a safety audit. |
| <img src="docs/icons/languages.svg" width="22" alt="" /> | **i18n + RTL** | English, French and Arabic with right-to-left layout and a persisted language choice. Self-hosted Inter + IBM Plex Sans Arabic fonts (offline-friendly), tabular numbers for prices and ratings, and brand names protected from machine translation. |
| <img src="docs/icons/offline.svg" width="22" alt="" /> | **PWA offline** | Installable shell, offline badge, update notice, cached data snapshots, and a build-stamped service worker so new deploys purge old caches. |
| <img src="docs/icons/shield.svg" width="22" alt="" /> | **Honest by design** | Metrics labelled with snapshot dates, missing values shown as `—`, growth and similarity labelled as calculated or curated, and a live record-count badge generated from the data itself so it never goes stale. |

Plus: a `Ctrl/⌘ K` command palette, collapsed mobile filter bars that open as an opaque sheet
instead of covering the screen, a download center with real release sizes (no fake progress bars),
project intelligence with similar projects, and accessibility built in (skip link, focus-visible
rings, dialog focus trap, reduced-motion support).

---

## Design

OpenVault follows Apple's iOS 26 design language, adapted for the web:

- **Liquid Glass material** via `@creativoma/liquid-glass` (MIT, zero dependencies): SVG
  displacement with opt-in edge refraction on floating chrome — header pill, bottom tab bar,
  hero search — and a stronger-tint glass for the sidebar, command palette and sheets. Long lists
  use bounded CSS glass so Android stays smooth.
- **Colour field, not flat grey:** a teal / blue / amber / green mesh sits behind the glass so
  refraction actually reads, in both light and dark themes.
- **Typography:** self-hosted Inter Variable for Latin and IBM Plex Sans Arabic for Arabic,
  large iOS-style titles, tabular numbers for prices, ratings and stats.
- **Storefront rules:** uniform covers, full untruncated names, an image on every app and game
  card, rating stars and price pills.
- **Calm Christmas layer** in season (garland, ornaments, lights, banner, homepage tree),
  toggleable, with safe-area-aware spacing so nothing overlaps the floating bars.
- **Real SVG icons everywhere** — no emoji in the interface.

---

## Sources

Every record is labelled with its source. Snapshots live in `public/data/` and refresh through
GitHub Actions; the Sources page in the app documents each method and its limits.

| Source | What it brings |
| --- | --- |
| GitHub | Repositories, trending, skills, scripts, prompts |
| Hugging Face | Models, Spaces, datasets |
| Flathub / F-Droid | Open-source apps and games (Linux / Android) |
| itch.io | Indie games |
| FreeToGame | Free-to-play games with story and requirements |
| Steam / GOG | Games with ratings and story synopses |
| CheapShark | Store deals (fills in on the scheduled collect run) |
| PlayStation Store (US) | Official PS4 / PS5 games, covers, USD prices, free-to-play picks |
| Homebrew (official project pages) | Legitimate PS4 / PS5 homebrew with firmware notes |
| App Store | iOS chart games |
| winget / Homebrew Cask | Windows and macOS apps with direct installers and install commands |
| Curated | Hand-picked apps, prompts, collections and alternatives |

---

## Routes

Hash routing is used so the static site works on GitHub Pages without rewrites. Only `/` is
independently indexable by search engines.

| Route | Page |
| --- | --- |
| `/` | Home: hero, global search, stats, discovery sections, collections |
| `/explore` | Category index with live counts |
| `/search` | Local Fuse search + live GitHub / Hugging Face results |
| `/trending` | Star growth (from `history.json`), popularity, rising repos |
| `/ai` | AI discovery: 12 capability areas + model explorer + agent stack |
| `/store` | App Store: 161 applications, category / source / platform filters |
| `/games` | Games: 633 titles from Flathub, F-Droid, itch.io, FreeToGame, Steam, GOG and more |
| `/playstation` (`/ps5`, `/ps4`) | PlayStation hub with PS4/PS5 switcher: official games with prices and free-to-play picks (PS5: 78 games, 22 free; PS4: 63 games, 19 free) plus legitimate homebrew with firmware filters (PS5: 25 projects; PS4: 35) |
| `/collections` | Editorial collections as filters over the catalog, plus your own |
| `/sources` | Every data source, its method, limits and attribution |
| `/prompts` | Prompt & agent workspace: library + local playground |
| `/toolkit` | Twelve local utilities |
| `/downloads` | Source ZIP, releases, clone commands, honest download history |
| `/compare` | Two or three resources, metadata-only comparison |
| `/alternatives` | Curated proprietary → open-source mappings |
| `/health` | Link checks, archived repos, missing licences, duplicate titles |
| `/vault` (`/saved`) | Bookmarks, collections, notes, tags, downloads, export/import |
| `/github`, `/huggingface` | Live-source explorers with pagination |
| `/skills`, `/tools`, `/hacking`, `/scripts`, `/apps`, `/open-source`, `/developers` | Category pages |
| `/r/:source/:id` | Detail: metadata, releases, rendered Markdown README, note, tags, similar |
| `/about`, `/submit`, `/privacy`, `/terms` | Static pages (English) |

---

## How it works

OpenVault is a **static site with a data pipeline**, not a server application:

1. **Collect.** Scheduled GitHub Actions run Node scripts that query public APIs and catalogues
   and normalise the results into JSON snapshots under `public/data/`.
2. **Validate.** Every snapshot is shape-checked before it is committed, including icon URLs and
   the live record count in `public/data/stats.json`. A failed or empty upstream response never
   overwrites a valid file.
3. **Serve.** The React app loads those committed snapshots — no database, no runtime API keys,
   nothing to leak from the browser.
4. **Search locally.** Fuse.js indexes the records in the browser for instant fuzzy search with
   Arabic-aware text folding. Live GitHub / Hugging Face search is an explicit, separate action and
   is anonymous and rate-limited; results fall back to the labelled snapshots.
5. **Keep it personal, locally.** Bookmarks, collections, notes, tags and history live in
   `localStorage` in your browser only. Export/import is a validated JSON file you control.
6. **Stay available offline.** A build-stamped service worker caches the app shell and data
   snapshots and purges old caches on every deploy, so the installed PWA opens and searches
   without a connection. Cross-origin API calls are never cached.

### Architecture

```mermaid
flowchart LR
    subgraph Sources["Public sources"]
        GH["GitHub REST API"]
        HF["Hugging Face Hub API"]
        ST["Stores and catalogues"]
    end
    subgraph CI["GitHub Actions"]
        COL["scripts/collect.mjs"]
        VAL["scripts/validate.mjs"]
        LNK["scripts/linkcheck.mjs"]
    end
    subgraph Repo["Repository"]
        DATA["public/data/*.json snapshots"]
    end
    subgraph Browser["Browser (PWA)"]
        APP["React 19 + TypeScript app"]
        FUSE["Fuse.js local index"]
        VAULT["Personal Vault (localStorage)"]
        SW["Service worker cache"]
    end
    GH --> COL
    HF --> COL
    ST --> COL
    COL --> VAL --> DATA
    LNK --> DATA
    DATA --> APP
    APP --> FUSE
    APP --> VAULT
    SW --- APP
    APP -. "explicit live search (anonymous)" .-> GH
    APP -. "explicit live search (anonymous)" .-> HF
```

### Diagnosis of a search, end to end

```mermaid
sequenceDiagram
    participant U as User
    participant App as OpenVault app
    participant Snap as Committed snapshots
    participant Live as GitHub / HF APIs
    U->>App: Type a query
    App->>Snap: Fuzzy match (Fuse.js, weighted fields)
    Snap-->>App: Ranked local records + snapshot date
    App-->>U: Instant results, labelled by source
    U->>App: Request live results
    App->>Live: Anonymous API search
    alt Rate limited or offline
        Live-->>App: Error / no response
        App-->>U: Snapshot results with honest date label
    else OK
        Live-->>App: Fresh records
        App-->>U: Live results, clearly marked
    end
```

---

## Tech stack

| Layer | Choice |
| --- | --- |
| Frontend | React 19, TypeScript, Vite 7 |
| Design | iOS 26 Liquid Glass via `@creativoma/liquid-glass`, hand-written CSS system, light + dark, RTL |
| Fonts | Inter Variable + IBM Plex Sans Arabic, self-hosted via Fontsource |
| Search | Fuse.js (client-side fuzzy index) |
| Markdown | marked (GFM) + DOMPurify + highlight.js, lazy-loaded |
| Motion / icons | Framer Motion, Lucide |
| Data | Committed JSON snapshots in `public/data/`, refreshed by GitHub Actions |
| Hosting | Vercel (production), GitHub Pages (hash routing), PWA offline shell |
| Tooling | Node 20+, `tsc --noEmit` typecheck |

---

## Quick start

Clone the repository and install dependencies:

```bash
git clone https://github.com/Mouade70/OpenVault-.git
cd OpenVault-
```

```bash
npm install
npm run dev          # http://localhost:5173
```

### Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Typecheck, then production build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run validate` | Validate every committed JSON snapshot (and the live record count) |
| `npm run collect` | Refresh snapshots (needs `GITHUB_TOKEN` for a useful rate limit) |
| `npm run linkcheck` | Write `public/data/health.json` (reachability only) |

Requires Node 20+.

---

## Project structure

```text
openvault/
├── .github/workflows/     # collect, health and deploy automation
├── docs/                  # README banner, icons and real screenshots
├── public/
│   ├── data/              # committed JSON snapshots (the index) + stats.json
│   ├── manifest.webmanifest
│   └── sw.js              # PWA service worker (build-stamped)
├── scripts/
│   ├── collect.mjs        # public sources → snapshots + stats.json
│   ├── validate.mjs       # snapshot contract validation
│   └── linkcheck.mjs      # link reachability → health.json
├── src/
│   ├── components/        # cards, palette, layout, Glass, FilterBar, Markdown, Christmas
│   ├── data/              # categories, site config, data context
│   ├── i18n/              # EN / FR / AR + RTL
│   ├── lib/               # search, providers, store, router, markdown, health
│   ├── pages/             # one component per route
│   ├── App.tsx
│   └── main.tsx
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## Data pipeline

Three scripts, all Node built-ins:

1. **`scripts/collect.mjs`** — public sources → normalized records. Never overwrites a valid file
   with an empty or invalid response; writes `starsDelta` only between two snapshots of the same
   repository; appends one `history.json` star snapshot per day, capped at 90 days; rewrites
   `stats.json` so the README record badge is always live. No history is invented.
2. **`scripts/validate.mjs`** — validates `items[]`, `groups[]`, `entries[]` and `snapshots[]`
   shapes, URLs, kinds, sources, categories, platforms and icon URLs, and fails if the record
   count drifts from `stats.json`. Run in CI before committing.
3. **`scripts/linkcheck.mjs`** — HEAD/GET each unique `https` URL and writes `health.json`. A run
   with more than 50% failures keeps the previous file.

Auxiliary files (`alternatives.json`, `health.json`, `history.json`) are not part of the main
resource index; they load through `loadAux()`.

### Workflows

| File | Trigger | Does |
| --- | --- | --- |
| `.github/workflows/collect.yml` | every 6 h, manual | collect → validate → commit `public/data` |
| `.github/workflows/health.yml` | weekly, manual | link check → validate → commit `health.json` |
| `.github/workflows/deploy.yml` | push to `main`, manual | build with resolved base path → GitHub Pages |

---

## Configuration

| Setting | Where | Notes |
| --- | --- | --- |
| `OPENVAULT_GITHUB_TOKEN` | Actions secret | Collection rate limit. Never in the bundle. |
| `OPENVAULT_HF_TOKEN` | Actions secret | Hugging Face collection. Never in the bundle. |
| `BASE_PATH` | Build env | `/` for Vercel and `<user>.github.io`, `/<repo>/` otherwise; resolved by `deploy.yml`. |
| Canonical / OG domain | `index.html`, `public/sitemap.xml`, `public/robots.txt`, `src/data/site.ts` | Set before public launch; `repo` in `site.ts` enables the issue-based submit flow. |

> **Security note:** tokens pasted into a chat during development must be rotated. Commits made by
> the built-in `GITHUB_TOKEN` do not trigger `deploy.yml`, so data changes appear on the next deploy
> run or a manual dispatch.

---

## PWA

- `public/manifest.webmanifest` — standalone display; scope and start URL relative to the deploy base.
- `public/sw.js` — navigation network-first with cached shell, same-origin assets cache-first, data
  network-first with snapshot fallback. The cache version is build-stamped, so each deploy purges
  the previous cache instead of serving a stale shell. Cross-origin API calls are never cached.
- Registration happens only in production builds; the dev server is never shadowed by a stale worker.
- Icons are SVG (`any maskable`). Raster 192/512 PNGs are deferred; some older installers prefer them.

---

## Privacy and security

- **No accounts, no tracking backend, no secrets in the browser.** Collection tokens exist only as
  GitHub Actions secrets.
- Vault data stays in `localStorage`. Import validates the `app: "openvault"` marker and sanitises URLs.
- All external links use `rel="noopener noreferrer"`.
- README and prompt Markdown is rendered through marked + DOMPurify sanitisation — never injected
  as raw HTML — with a Raw view always available.
- Downloads are ordinary user-started links; nothing auto-executes and nothing is mirrored.
- Checksums are shown only when a publisher provides them; OpenVault does not vouch for them.
- Health data is reachability at one moment, not a safety audit or endorsement.

---

## Deployment

**Live demo:** [openvault-orcin.vercel.app](https://openvault-orcin.vercel.app) (Vercel project `openvault`).

> Deploying `main` keeps the published design: the Christmas layer, Games catalogue, Liquid Glass
> redesign and filter fixes all live in `src/`. Connect once in the Vercel dashboard: project
> `openvault` → Settings → Git → Connect Git Repository → `Mouade70/OpenVault-`. Vercel needs
> `BASE_PATH=/` (the default); GitHub Pages resolves `/OpenVault-/` in `deploy.yml`.

### GitHub Pages

1. Push the repository to GitHub. `deploy.yml` resolves `BASE_PATH` automatically.
2. Settings → Pages → Source: **GitHub Actions**.
3. Add `OPENVAULT_GITHUB_TOKEN` and `OPENVAULT_HF_TOKEN` repository secrets.
4. Set your domain in `index.html`, `public/sitemap.xml`, `public/robots.txt` and `src/data/site.ts`.
5. Optionally run **Collect resource data** and **Check resource links** once manually to populate
   `history.json` (growth needs two days) and `health.json`.

Local subpath check:

```bash
BASE_PATH=/openvault/ npm run build
```

---

## Roadmap

**Shipped (V3):** discovery, search, live source explorers, AI hub, App Store storefront, downloads,
compare, alternatives, prompts, toolkit, vault, health, trending growth, detail intelligence,
command palette, i18n with RTL, themes, PWA shell, three workflows, strict validation, games
catalogue (633 records), itch.io / FreeToGame / Steam / GOG / PlayStation Store / App Store /
CheapShark / winget / Homebrew sources, PS4 + PS5 official games and homebrew sections, direct
installer downloads, Collections and Sources pages, GitHub-flavoured Markdown rendering, a full
iOS 26 Liquid Glass redesign, Inter + IBM Plex Sans Arabic typography, collapsed mobile filters,
a live record-count badge, and a calm seasonal Christmas layer (1 December – 6 January, toggleable).

**Next:**

- Raster PWA icons (192/512 PNG) and a maskable safe-zone asset.
- Route-level code splitting for the main bundle.
- Locale-prefixed routes (`/fr/…`) instead of a stored preference only.
- Per-app release prefetch on the Store grid, within rate limits.
- A UI end-to-end test suite alongside `validate` and `tsc`.

**Deliberately not planned:** fabricated download progress, server-side accounts, or presenting
calculated metrics as upstream facts.

---

## Known limits

- Live GitHub/HF calls are anonymous and rate-limited; the UI falls back to committed snapshots and
  labels older numbers with the snapshot date.
- `history.json` only becomes meaningful after two daily collection runs.
- `health.json` records reachability at one moment; redirects, bot walls and transient 5xx responses
  can mark a healthy page as failed, and the page says so.
- Hash routing caps SEO to the root document.

---

## Contributing

Contributions are welcome — curated resources, translations, accessibility fixes and data-quality
improvements especially.

1. Fork the repository and create a feature branch.
2. Keep changes honest: label calculated or curated data, never invent metrics or history.
3. Run `npm run typecheck` and `npm run validate` before opening a pull request.
4. Describe what changed and how you verified it.

Please do not commit tokens, personal data, or binaries of third-party projects.

---

## Author

Built by **[Mouade70](https://github.com/Mouade70)** — a student developer building real, working,
open-source products.

<div align="center">

<img src="docs/icons/tree.svg" width="26" alt="" />

*Merry Christmas, Happy Holidays, and happy building.*

</div>

## License

[MIT](LICENSE) © 2026 OpenVault contributors.

Metadata belongs to the original authors and projects. OpenVault does not host or redistribute
binaries, and nothing here is a security endorsement.
