import {
  AppWindow,
  ArrowUpRight,
  BadgePercent,
  Boxes,
  Database,
  Gamepad2,
  Gift,
  Github,
  Info,
  Joystick,
  Package,
  Sparkles,
  Terminal,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { useMemo } from "react";
import { useData } from "../data/DataContext";
import { useI18n } from "../i18n";
import { useSeo } from "../lib/hooks";

/**
 * Data sources, ported from the live Vercel edition: every integrated
 * source with how it is collected, its limits and attribution, plus the
 * sources deliberately not integrated and why. Counts are the real number
 * of records from that source in the loaded catalog.
 */

interface SourceInfo {
  id: string;
  name: string;
  icon: LucideIcon;
  what: string;
  method: string;
  limits: string;
  attribution: string;
  url: string;
}

const SOURCES: SourceInfo[] = [
  {
    id: "github",
    name: "GitHub",
    icon: Github,
    what: "Repositories: tools, frameworks, skills, scripts and open-source projects.",
    method: "Committed JSON snapshots collected with the GitHub REST API, plus optional live search from your browser.",
    limits: "Unauthenticated API limits apply (search is the tightest). Star and fork counts are as of the snapshot, never extrapolated.",
    attribution: "Repository metadata and code belong to their owners; licences are shown per project.",
    url: "https://github.com",
  },
  {
    id: "huggingface",
    name: "Hugging Face",
    icon: Boxes,
    what: "Models, datasets and Spaces from the public Hub.",
    method: "Committed snapshots from the public Hub API, plus optional live search from your browser.",
    limits: "Download and like counts are as reported by the Hub at collection time. Gated models still require accepting terms on the Hub.",
    attribution: "Model cards, weights and datasets belong to their authors; check each licence before use.",
    url: "https://huggingface.co",
  },
  {
    id: "curated",
    name: "Curated by OpenVault",
    icon: Sparkles,
    what: "Hand-picked prompts, app-store entries and resources with checked platform and licence metadata.",
    method: "Edited by hand in this repository and reviewed against each project's official page.",
    limits: "No live metrics are claimed for curated entries; details can drift between reviews.",
    attribution: "Descriptions are OpenVault's own; the projects themselves belong to their authors.",
    url: "https://github.com",
  },
  {
    id: "flathub",
    name: "Flathub",
    icon: Gamepad2,
    what: "Open-source Linux games and apps with icons, screenshots and install counts.",
    method: "Snapshot of Flathub's public app metadata; package links stay on Flathub's servers.",
    limits: "Installs are last-month figures as reported by Flathub. OpenVault never redistributes Flatpak packages.",
    attribution: "App metadata and artwork belong to each publisher; Flathub is the distribution source.",
    url: "https://flathub.org",
  },
  {
    id: "fdroid",
    name: "F-Droid",
    icon: Gamepad2,
    what: "Free and open-source Android games and apps.",
    method: "Snapshot of the F-Droid repository index; APK links stay on f-droid.org.",
    limits: "Only apps in the main F-Droid repository are listed. OpenVault never redistributes APKs.",
    attribution: "Apps belong to their developers; F-Droid builds and signs the packages it distributes.",
    url: "https://f-droid.org",
  },
  {
    id: "itch",
    name: "itch.io",
    icon: Joystick,
    what: "Indie games published by their creators, free and paid.",
    method: "Committed snapshot of public itch.io listings; every entry links to the creator's own page.",
    limits: "Prices are set by creators and can change or be pay-what-you-want; confirm on itch.io before buying. Downloads happen on itch.io, never here.",
    attribution: "Games, artwork and prices belong to their creators; itch.io is the storefront.",
    url: "https://itch.io",
  },
  {
    id: "freetogame",
    name: "FreeToGame",
    icon: Gift,
    what: "Free-to-play games for PC and browser.",
    method: "Snapshot from the public FreeToGame API; entries link out to the game or publisher.",
    limits: "Free-to-play usually means optional in-game purchases. Availability can change by region and over time.",
    attribution: "Listings via FreeToGame; games and artwork belong to their publishers.",
    url: "https://www.freetogame.com",
  },
  {
    id: "cheapshark",
    name: "CheapShark deals",
    icon: BadgePercent,
    what: "Current game discounts across PC stores, with sale and normal prices and a deal rating.",
    method: "Snapshot from the public CheapShark API; buying happens at the store named on each deal.",
    limits: "Prices are in USD, change frequently and may expire between snapshots. Always confirm the final price at the store.",
    attribution: "Deal data via CheapShark; prices and artwork belong to the respective stores and publishers.",
    url: "https://www.cheapshark.com",
  },
  {
    id: "winget",
    name: "winget",
    icon: Package,
    what: "Windows applications installable with the Windows Package Manager.",
    method: "Snapshot of the community package manifests (microsoft/winget-pkgs); installers are served by each publisher.",
    limits: "Manifest versions can lag publisher releases. OpenVault does not host or mirror installers.",
    attribution: "Packages belong to their publishers; winget manifests are community-maintained under Microsoft's repository.",
    url: "https://github.com/microsoft/winget-pkgs",
  },
  {
    id: "homebrew",
    name: "Homebrew",
    icon: Terminal,
    what: "macOS applications (casks) and command-line tools (formulae).",
    method: "Snapshot of Homebrew's public package data; downloads come from each project's own release.",
    limits: "Cask versions track upstream releases and can lag. OpenVault does not host or mirror binaries.",
    attribution: "Packages belong to their authors; Homebrew definitions are community-maintained.",
    url: "https://formulae.brew.sh",
  },
];

const NOT_INTEGRATED: { name: string; reason: string }[] = [
  {
    name: "Steam store catalogue",
    reason: "No open catalogue API for third-party indexes; store data needs a partner key. Steam deals still appear here via CheapShark.",
  },
  {
    name: "Epic Games Store & GOG catalogue",
    reason: "Neither offers a public catalogue API for this use. Their discounts are covered through CheapShark deal data.",
  },
  {
    name: "Microsoft Store & Mac App Store",
    reason: "No open metadata API for independent indexes. Windows and macOS apps are covered through winget and Homebrew instead.",
  },
  {
    name: "Google Play & Apple App Store",
    reason: "Catalogue access is restricted to developer accounts and scraping would break their terms. Android open-source apps come from F-Droid.",
  },
  {
    name: "Snap Store",
    reason: "Store API use is tied to Canonical's terms and snapd clients; Flathub covers Linux desktop apps with open metadata.",
  },
  {
    name: "AUR (Arch User Repository)",
    reason: "Community build scripts need per-package safety review before recommending them; listing them unverified would be irresponsible.",
  },
  {
    name: "Chocolatey community repository",
    reason: "Redistribution and listing terms are restrictive, and winget already covers Windows packages with open manifests.",
  },
];

export function SourcesPage() {
  useSeo(
    "Data sources — OpenVault",
    "Every source OpenVault indexes, how it is collected, its limits and attribution, and the sources deliberately not integrated.",
  );
  const { items, loading, generatedAt } = useData();
  const { t } = useI18n();

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of items) map.set(item.source as string, (map.get(item.source as string) ?? 0) + 1);
    return map;
  }, [items]);

  return (
    <div className="container page">
      <div className="stack gap-2" style={{ marginBottom: 22 }}>
        <p className="eyebrow">Where the data comes from</p>
        <h1 className="h1">{t("nav.sources")}</h1>
        <p className="lede">
          OpenVault is a static index: snapshots are collected ahead of time and committed as JSON, so browsing
          sends no tracking requests. Below is every integrated source, how it is collected, its limits and who
          the metadata belongs to.
          {generatedAt ? ` Latest snapshot: ${new Date(generatedAt).toLocaleString()}.` : ""}
        </p>
      </div>

      <div className="notice" style={{ marginBottom: 20 }}>
        <Info size={15} aria-hidden="true" />
        <div>
          Counts are the real number of records from each source in the catalog loaded in this tab. A source
          showing zero is integrated in the UI but its snapshot has not landed yet — it is labelled, not hidden.
        </div>
      </div>

      <div className="grid-2">
        {SOURCES.map((source) => {
          const Icon = source.icon;
          const count = counts.get(source.id) ?? 0;
          return (
            <article className="source-panel" key={source.id}>
              <div className="row" style={{ justifyContent: "space-between", gap: 10 }}>
                <span className="row" style={{ gap: 8 }}>
                  <Icon size={18} aria-hidden="true" style={{ color: "var(--text-muted)" }} />
                  <h2 className="h3">{source.name}</h2>
                </span>
                <span className={`badge ${count > 0 ? "badge-good" : "badge-warn"}`}>
                  {loading ? "loading" : count > 0 ? `${count} in index` : "snapshot pending"}
                </span>
              </div>
              <p>{source.what}</p>
              <dl className="source-facts">
                <div>
                  <dt>Method</dt>
                  <dd>{source.method}</dd>
                </div>
                <div>
                  <dt>Limits</dt>
                  <dd>{source.limits}</dd>
                </div>
                <div>
                  <dt>Attribution</dt>
                  <dd>{source.attribution}</dd>
                </div>
              </dl>
              <a
                className="section-link"
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                style={{ alignSelf: "flex-start" }}
              >
                Visit source <ArrowUpRight size={13} />
              </a>
            </article>
          );
        })}
      </div>

      <section className="section" aria-label="Not integrated">
        <div className="section-head">
          <div>
            <h2 className="h2 row" style={{ gap: 8 }}>
              <XCircle size={18} aria-hidden="true" /> Not integrated, on purpose
            </h2>
            <p>Sources OpenVault does not index, and the honest reason for each.</p>
          </div>
        </div>
        <div className="stack gap-2">
          {NOT_INTEGRATED.map((entry) => (
            <div className="dl-item" key={entry.name}>
              <AppWindow size={15} aria-hidden="true" style={{ color: "var(--text-faint)", flex: "none" }} />
              <span className="dl-item-main">
                <span className="dl-title">{entry.name}</span>
                <span className="dl-sub" style={{ display: "block", marginTop: 2 }}>
                  {entry.reason}
                </span>
              </span>
            </div>
          ))}
        </div>
      </section>

      <div className="notice">
        <Database size={15} aria-hidden="true" />
        <div>
          OpenVault links to sources; it does not redistribute packages, games or model weights. Prices, versions
          and availability can change after a snapshot — the source page is always the final word.
        </div>
      </div>
    </div>
  );
}
