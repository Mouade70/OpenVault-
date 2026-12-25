import { ArrowRight, Search, ShieldCheck, Store } from "lucide-react";
import { useMemo, useState } from "react";
import { AppIcon } from "../components/AppIcon";
import { DownloadRow, priced, SOURCE_LABELS } from "../components/ResourceCard";
import { EmptyState } from "../components/States";
import { useData } from "../data/DataContext";
import { useI18n } from "../i18n";
import { useSeo } from "../lib/hooks";
import { detailPath, href } from "../lib/router";
import { searchWithin } from "../lib/search";
import type { Platform, Resource } from "../lib/types";

const PLATFORMS: { id: Platform; label: string }[] = [
  { id: "windows", label: "Windows" },
  { id: "macos", label: "macOS" },
  { id: "linux", label: "Linux" },
  { id: "android", label: "Android" },
  { id: "ios", label: "iOS" },
  { id: "web", label: "Web" },
  { id: "self-hosted", label: "Self-hosted" },
];

const GROUP_LABELS: Record<string, string> = {
  design: "Design & photo",
  video: "Video",
  audio: "Audio",
  dev: "Developer tools",
  productivity: "Productivity",
  security: "Security",
  utility: "Utilities",
  ai: "AI",
};

const SOURCE_FILTERS = [
  { id: "all", label: "All sources" },
  { id: "curated", label: "Curated" },
  { id: "winget", label: "winget (Windows)" },
  { id: "homebrew", label: "Homebrew (macOS)" },
  { id: "flathub", label: "Flathub (Linux)" },
  { id: "fdroid", label: "F-Droid (Android)" },
  { id: "github", label: "GitHub" },
] as const;

function StoreCard({ resource }: { resource: Resource }) {
  return (
    <article className="card store-card">
      <div className="store-head">
        <AppIcon resource={resource} />
        <div className="store-head-text">
          <h3 className="store-name">
            <a href={href(detailPath(resource.source, resource.id))}>{resource.title}</a>
          </h3>
          <p className="store-dev">{resource.owner ?? "Open source"}</p>
        </div>
      </div>
      <p className="card-desc">{resource.description}</p>
      <DownloadRow resource={resource} />
      <div className="platform-chips">
        <span className="platform-chip">{SOURCE_LABELS[resource.source as string] ?? resource.source}</span>
        {priced(resource).genre && <span className="platform-chip">{priced(resource).genre}</span>}
        {(resource.platforms ?? []).map((platform) => (
          <span className="platform-chip" key={platform}>
            {platform}
          </span>
        ))}
      </div>
      <div className="card-meta">
        {resource.license && (
          <span className="metric" title="License">
            <ShieldCheck /> {resource.license}
          </span>
        )}
        <span className="spacer" />
        <a className="section-link" href={href(detailPath(resource.source, resource.id))}>
          Details <ArrowRight size={12} />
        </a>
      </div>
    </article>
  );
}

export function StorePage() {
  useSeo(
    "App Store — OpenVault",
    "Open-source desktop, mobile and self-hosted applications, including winget (Windows) and Homebrew (macOS) packages. Everything links to the original project; nothing is redistributed here.",
  );
  const { items, loading } = useData();
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [platform, setPlatform] = useState<Platform | "all">("all");
  const [group, setGroup] = useState("all");
  const [source, setSource] = useState<string>("all");

  const apps = useMemo(() => items.filter((item) => item.kind === "app"), [items]);

  const groups = useMemo(() => {
    const counts = new Map<string, number>();
    for (const app of apps) for (const id of app.store ?? []) counts.set(id, (counts.get(id) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [apps]);

  const sourceCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const app of apps) map.set(app.source as string, (map.get(app.source as string) ?? 0) + 1);
    return map;
  }, [apps]);

  const filtered = useMemo(() => {
    let list = query.trim() ? searchWithin(apps, query, 300) : [...apps];
    if (source !== "all") list = list.filter((app) => (app.source as string) === source);
    if (platform !== "all") list = list.filter((app) => app.platforms?.includes(platform));
    if (group !== "all") list = list.filter((app) => app.store?.includes(group));
    return list.sort((a, b) => a.title.localeCompare(b.title));
  }, [apps, query, platform, group, source]);

  return (
    <div className="container page">
      <div className="stack gap-2" style={{ marginBottom: 22 }}>
        <p className="eyebrow">Open source, honestly listed</p>
        <h1 className="h1">{t("nav.store")}</h1>
        <p className="lede">
          {apps.length} applications: curated entries checked against their official download page, Windows
          packages from winget and macOS packages from Homebrew. OpenVault links to the source; it never
          redistributes binaries.
        </p>
      </div>

      <div className="toolbar">
        <div className="field">
          <Search size={15} aria-hidden="true" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search apps, tags, categories…"
            aria-label="Search applications"
          />
        </div>
        <div className="toolbar-row">
          <select
            className="select"
            value={group}
            onChange={(event) => setGroup(event.target.value)}
            aria-label="Application category"
          >
            <option value="all">All categories</option>
            {groups.map(([id, count]) => (
              <option key={id} value={id}>
                {GROUP_LABELS[id] ?? id} ({count})
              </option>
            ))}
          </select>
          <select
            className="select"
            value={source}
            onChange={(event) => setSource(event.target.value)}
            aria-label="Application source"
          >
            {SOURCE_FILTERS.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.label}
                {entry.id !== "all" ? ` (${sourceCounts.get(entry.id) ?? 0})` : ""}
              </option>
            ))}
          </select>
          <select
            className="select"
            value={platform}
            onChange={(event) => setPlatform(event.target.value as Platform | "all")}
            aria-label="Platform"
          >
            <option value="all">All platforms</option>
            {PLATFORMS.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <p className="small faint" style={{ marginBottom: 14 }}>
        {filtered.length} {filtered.length === 1 ? "application" : "applications"}
      </p>

      {loading ? (
        <div className="skeleton-grid" aria-busy="true">
          {Array.from({ length: 6 }, (_, index) => (
            <div className="skeleton" key={index} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title={t("state.noResults")}
          message={t("state.noResultsBody")}
          action={
            <button
              className="btn btn-sm"
              onClick={() => {
                setQuery("");
                setPlatform("all");
                setGroup("all");
                setSource("all");
              }}
            >
              {t("action.clear")}
            </button>
          }
        />
      ) : (
        <div className="grid">
          {filtered.map((app) => (
            <StoreCard key={`${app.source}:${app.id}`} resource={app} />
          ))}
        </div>
      )}

      <div className="notice" style={{ marginTop: 26 }}>
        <Store size={15} />
        <div>
          OpenVault does not host installers. winget and Homebrew entries install through those package
          managers from the publisher's own release; other download links point at the project's official site.
          Always confirm the licence and checksum on the publisher's page before installing.{" "}
          <a href={href("/sources")} style={{ textDecoration: "underline" }}>
            All data sources
          </a>
        </div>
      </div>
    </div>
  );
}
