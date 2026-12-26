import { Search, Store } from "lucide-react";
import { FilterBar } from "../components/FilterBar";
import { useEffect, useMemo, useRef, useState } from "react";
import { AppRow, chunk, FeaturedHero, Shelf, ShowMore, StoreSkeleton } from "../components/StoreUI";
import { EmptyState } from "../components/States";
import { useData } from "../data/DataContext";
import { useI18n } from "../i18n";
import { useSeo } from "../lib/hooks";
import { href } from "../lib/router";
import { searchWithin } from "../lib/search";
import type { Platform } from "../lib/types";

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
  const [visible, setVisible] = useState(60);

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

  useEffect(() => setVisible(60), [query, platform, group, source]);
  const catalogueRef = useRef<HTMLDivElement>(null);
  const showShelves = !query.trim() && platform === "all" && group === "all" && source === "all" && !loading;
  const hero = useMemo(
    () =>
      apps.find((app) => app.icon && app.screenshots?.length) ??
      apps.find((app) => app.icon) ??
      apps.find((app) => app.source === "curated" && app.store?.includes("design")) ??
      apps[0],
    [apps],
  );
  const groupShelves = useMemo(
    () =>
      groups
        .filter(([, count]) => count >= 6)
        .slice(0, 4)
        .map(([id]) => ({
          id,
          label: GROUP_LABELS[id] ?? id,
          items: apps.filter((app) => app.store?.includes(id)).slice(0, 12),
        })),
    [apps, groups],
  );
  const goCatalogue = (apply: () => void) => () => {
    apply();
    requestAnimationFrame(() =>
      catalogueRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  };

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

      <FilterBar>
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
      </FilterBar>

      {showShelves && hero && (
        <>
          <FeaturedHero resource={hero} eyebrow="Featured app" />
          {groupShelves.map((shelf) => (
            <Shelf
              key={shelf.id}
              title={shelf.label}
              subtitle="Open-source picks, honestly labelled by source"
              seeAll={{ onClick: goCatalogue(() => setGroup(shelf.id)) }}
            >
              {chunk(shelf.items, 3).map((column, index) => (
                <div className="shelf-rows" key={index}>
                  {column.map((app) => (
                    <AppRow key={`${app.source}:${app.id}`} resource={app} />
                  ))}
                </div>
              ))}
            </Shelf>
          ))}
        </>
      )}

      <div ref={catalogueRef} className="catalogue-head">
        <h2 className="shelf-title">{showShelves ? "All apps" : "Results"}</h2>
      </div>
      <p className="small faint" style={{ marginBottom: 14 }}>
        {filtered.length} {filtered.length === 1 ? "application" : "applications"}
      </p>

      {loading ? (
        <StoreSkeleton variant="app" count={6} />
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
        <>
          <div className="app-grid">
            {filtered.slice(0, visible).map((app) => (
              <AppRow key={`${app.source}:${app.id}`} resource={app} card />
            ))}
          </div>
          <ShowMore shown={Math.min(visible, filtered.length)} total={filtered.length} noun="apps" onMore={() => setVisible((v) => v + 60)} />
        </>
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
