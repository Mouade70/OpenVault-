import { ArrowRight, Download, Gamepad2, Search, ShieldCheck } from "lucide-react";
import { useMemo, useState } from "react";
import { EmptyState } from "../components/States";
import { useData } from "../data/DataContext";
import { useI18n } from "../i18n";
import { useSeo } from "../lib/hooks";
import { detailPath, href } from "../lib/router";
import { searchWithin } from "../lib/search";
import type { Resource } from "../lib/types";

/**
 * Games catalogue, ported from the live Vercel edition. Data is the
 * committed public/data/games.json snapshot (Flathub + F-Droid); package
 * links stay on the source's own server, nothing is redistributed here.
 */

const SOURCES = [
  { id: "all", label: "All sources" },
  { id: "flathub", label: "Flathub (Linux)" },
  { id: "fdroid", label: "F-Droid (Android)" },
] as const;

type SourceFilter = (typeof SOURCES)[number]["id"];
type SortMode = "installs" | "title";

function GameCard({ resource }: { resource: Resource }) {
  return (
    <article className="card store-card">
      <div className="store-head">
        {resource.icon ? (
          <img
            src={resource.icon}
            alt=""
            width={44}
            height={44}
            loading="lazy"
            style={{ borderRadius: 10, flexShrink: 0 }}
          />
        ) : (
          <span className="app-icon" aria-hidden="true">
            <Gamepad2 size={20} />
          </span>
        )}
        <div className="store-head-text">
          <h3 className="store-name">
            <a href={href(detailPath(resource.source, resource.id))}>{resource.title}</a>
          </h3>
          <p className="store-dev">{resource.owner ?? "Open source"}</p>
        </div>
      </div>
      <p className="card-desc">{resource.description}</p>
      <div className="platform-chips">
        <span className="platform-chip">{resource.source === "flathub" ? "Flathub" : "F-Droid"}</span>
        {(resource.platforms ?? []).map((platform) => (
          <span className="platform-chip" key={platform}>
            {platform}
          </span>
        ))}
        {(resource.store ?? []).slice(0, 2).map((genre) => (
          <span className="platform-chip" key={genre}>
            {genre}
          </span>
        ))}
      </div>
      <div className="card-meta">
        {resource.license && (
          <span className="metric" title="License">
            <ShieldCheck /> {resource.license}
          </span>
        )}
        {typeof resource.installs === "number" && (
          <span className="metric" title="Installs last month, as reported by Flathub">
            <Download /> {resource.installs.toLocaleString()}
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

export function GamesPage() {
  useSeo(
    "Games — OpenVault",
    "Open-source games from F-Droid and Flathub, with install counts and direct package links. Everything links to the source; nothing is redistributed here.",
  );
  const { items, loading } = useData();
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [source, setSource] = useState<SourceFilter>("all");
  const [sort, setSort] = useState<SortMode>("installs");

  const games = useMemo(() => items.filter((item) => item.kind === "game"), [items]);

  const filtered = useMemo(() => {
    let list = query.trim() ? searchWithin(games, query, 300) : [...games];
    if (source !== "all") list = list.filter((game) => game.source === source);
    if (sort === "installs") {
      list.sort((a, b) => (b.installs ?? -1) - (a.installs ?? -1) || a.title.localeCompare(b.title));
    } else {
      list.sort((a, b) => a.title.localeCompare(b.title));
    }
    return list;
  }, [games, query, source, sort]);

  return (
    <div className="container page">
      <div className="stack gap-2" style={{ marginBottom: 22 }}>
        <p className="eyebrow">Open source, honestly listed</p>
        <h1 className="h1">{t("nav.games")}</h1>
        <p className="lede">
          {games.length} open-source games from Flathub and F-Droid, with install counts where the source
          publishes them and direct package links on the source&apos;s own server. OpenVault links to the
          source; it never redistributes packages.
        </p>
      </div>

      <div className="toolbar">
        <div className="field">
          <Search size={15} aria-hidden="true" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search games, genres…"
            aria-label="Search games"
          />
        </div>
        <div className="toolbar-row">
          <select
            className="select"
            value={source}
            onChange={(event) => setSource(event.target.value as SourceFilter)}
            aria-label="Game source"
          >
            {SOURCES.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.label}
              </option>
            ))}
          </select>
          <select
            className="select"
            value={sort}
            onChange={(event) => setSort(event.target.value as SortMode)}
            aria-label="Sort games"
          >
            <option value="installs">Most installed</option>
            <option value="title">Title A–Z</option>
          </select>
        </div>
      </div>

      <p className="small faint" style={{ marginBottom: 14 }}>
        {filtered.length} {filtered.length === 1 ? "game" : "games"}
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
                setSource("all");
              }}
            >
              {t("action.clear")}
            </button>
          }
        />
      ) : (
        <div className="grid">
          {filtered.map((game) => (
            <GameCard key={`${game.source}:${game.id}`} resource={game} />
          ))}
        </div>
      )}

      <div className="notice" style={{ marginTop: 26 }}>
        <Gamepad2 size={15} />
        <div>
          Metadata (including Flathub installs last month) comes from each source; packages stay on the
          source&apos;s own server. Always confirm the licence on the publisher&apos;s page before installing.
        </div>
      </div>
    </div>
  );
}
