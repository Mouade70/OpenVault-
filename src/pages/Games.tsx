import { ArrowRight, BadgePercent, Download, Gamepad2, Search, ShieldCheck } from "lucide-react";
import { useMemo, useState } from "react";
import {
  isFreeResource,
  isOnSale,
  PriceRow,
  priced,
  savingsPercent,
  SOURCE_LABELS,
} from "../components/ResourceCard";
import { EmptyState } from "../components/States";
import { useData } from "../data/DataContext";
import { useI18n } from "../i18n";
import { useSeo } from "../lib/hooks";
import { detailPath, href } from "../lib/router";
import { searchWithin } from "../lib/search";
import type { Resource } from "../lib/types";

/**
 * Games catalogue. Open-source games (Flathub + F-Droid), indie games
 * (itch.io), free-to-play titles (FreeToGame) and current store deals
 * (CheapShark) in one list, each labelled with its source. Package and
 * purchase links stay on the source's own server; nothing is
 * redistributed here.
 */

const SOURCES = [
  { id: "all", label: "All sources" },
  { id: "flathub", label: "Flathub" },
  { id: "fdroid", label: "F-Droid" },
  { id: "itch", label: "itch.io" },
  { id: "freetogame", label: "FreeToGame" },
  { id: "cheapshark", label: "Deals" },
  { id: "steam", label: "Steam" },
  { id: "gog", label: "GOG" },
  { id: "apple", label: "iOS App Store" },
  { id: "playstation", label: "PlayStation" },
] as const;

const PLATFORMS = [
  { id: "all", label: "All platforms" },
  { id: "pc", label: "PC" },
  { id: "android", label: "Android" },
  { id: "ios", label: "iOS" },
  { id: "ps4", label: "PS4" },
  { id: "ps5", label: "PS5" },
] as const;
type PlatformFilter = (typeof PLATFORMS)[number]["id"];
function matchesPlatform(g: Resource, platform: PlatformFilter): boolean {
  const pl = (g.platforms ?? []) as string[];
  switch (platform) {
    case "all":
      return true;
    case "pc":
      return !pl.some((entry) => ["ps4", "ps5", "ios", "android"].includes(entry));
    default:
      // Cross-gen PlayStation titles carry both ps4 and ps5.
      return pl.includes(platform);
  }
}

type SourceFilter = (typeof SOURCES)[number]["id"];
type PriceFilter = "all" | "free" | "sale";
type SortMode = "installs" | "savings" | "price" | "title" | "rating";

function GameCard({ resource }: { resource: Resource }) {
  const item = priced(resource);
  const source = resource.source as string;
  return (
    <article className="card store-card game-card">
      {(resource.screenshots?.[0] ?? resource.icon) && (
        <img className="game-cover" src={resource.screenshots?.[0] ?? resource.icon} alt="" loading="lazy" />
      )}
      <div className="store-head">
        {resource.icon ? (
          <img
            src={resource.icon}
            alt=""
            width={44}
            height={44}
            loading="lazy"
            style={{ borderRadius: 10, flexShrink: 0, objectFit: "cover" }}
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
          <p className="store-dev">{resource.owner ?? SOURCE_LABELS[source] ?? "Game"}</p>
        </div>
        {isOnSale(resource) && (
          <span className="badge badge-good" title="Currently on sale">
            <BadgePercent size={12} /> -{savingsPercent(resource) ?? 0}%
          </span>
        )}
      </div>
      <p className="card-desc">{resource.story ?? resource.description}</p>
      <PriceRow resource={resource} showRating />
      <div className="platform-chips">
        <span className="platform-chip">{SOURCE_LABELS[source] ?? source}</span>
        {isFreeResource(resource) && typeof item.price !== "number" && (
          <span className="platform-chip">Free</span>
        )}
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
    "Open-source games from Flathub and F-Droid, indie games from itch.io, free-to-play titles and current store deals. Everything links to the source; nothing is redistributed here.",
  );
  const { items, loading } = useData();
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [source, setSource] = useState<SourceFilter>("all");
  const [price, setPrice] = useState<PriceFilter>("all");
  const [sort, setSort] = useState<SortMode>("installs");
  const [platform, setPlatform] = useState<PlatformFilter>("all");

  const games = useMemo(() => items.filter((item) => item.kind === "game"), [items]);

  const sourceCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const game of games) map.set(game.source as string, (map.get(game.source as string) ?? 0) + 1);
    return map;
  }, [games]);

  const filtered = useMemo(() => {
    let list = query.trim() ? searchWithin(games, query, 400) : [...games];
    if (source !== "all") list = list.filter((game) => (game.source as string) === source);
    if (platform !== "all") list = list.filter((game) => matchesPlatform(game, platform));
    if (price === "free") list = list.filter(isFreeResource);
    if (price === "sale") list = list.filter(isOnSale);
    const priceOf = (game: Resource) => priced(game).price ?? Number.POSITIVE_INFINITY;
    switch (sort) {
      case "savings":
        list.sort(
          (a, b) => (savingsPercent(b) ?? -1) - (savingsPercent(a) ?? -1) || a.title.localeCompare(b.title),
        );
        break;
      case "price":
        list.sort((a, b) => priceOf(a) - priceOf(b) || a.title.localeCompare(b.title));
        break;
      case "rating":
        list.sort(
          (a, b) =>
            (b.metacritic ?? b.rating ?? -1) - (a.metacritic ?? a.rating ?? -1) ||
            a.title.localeCompare(b.title),
        );
        break;
      case "title":
        list.sort((a, b) => a.title.localeCompare(b.title));
        break;
      default:
        list.sort((a, b) => (b.installs ?? -1) - (a.installs ?? -1) || a.title.localeCompare(b.title));
    }
    return list;
  }, [games, query, source, price, sort, platform]);

  const clear = () => {
    setQuery("");
    setSource("all");
    setPrice("all");
    setPlatform("all");
  };

  return (
    <div className="container page">
      <div className="stack gap-2" style={{ marginBottom: 22 }}>
        <p className="eyebrow">Open source, free-to-play and deals — honestly labelled</p>
        <h1 className="h1">{t("nav.games")}</h1>
        <p className="lede">
          {games.length} games: open-source titles from Flathub and F-Droid, indie games from itch.io,
          free-to-play picks from FreeToGame, Steam and GOG titles with ratings and story, official PS4 and PS5 games with prices, Android games from F-Droid, iOS chart games from the App Store, and current store deals via CheapShark. OpenVault links to the
          source; it never redistributes packages or sells games.
        </p>
        <p className="small">
          Console hubs:{" "}
          <a href={href("/ps4")} style={{ textDecoration: "underline" }}>
            PS4
          </a>{" "}
          ·{" "}
          <a href={href("/ps5")} style={{ textDecoration: "underline" }}>
            PS5
          </a>{" "}
          — official games, free-to-play picks and legitimate homebrew.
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
                {entry.id !== "all" ? ` (${sourceCounts.get(entry.id) ?? 0})` : ""}
              </option>
            ))}
          </select>
          <select
            className="select"
            value={platform}
            onChange={(event) => setPlatform(event.target.value as PlatformFilter)}
            aria-label="Platform"
          >
            {PLATFORMS.map((entry) => (
              <option key={entry.id} value={entry.id}>{entry.label}</option>
            ))}
          </select>
          <select
            className="select"
            value={price}
            onChange={(event) => setPrice(event.target.value as PriceFilter)}
            aria-label="Price filter"
          >
            <option value="all">All prices</option>
            <option value="free">Free</option>
            <option value="sale">On sale</option>
          </select>
          <select
            className="select"
            value={sort}
            onChange={(event) => setSort(event.target.value as SortMode)}
            aria-label="Sort games"
          >
            <option value="installs">Most installed</option>
            <option value="savings">Biggest savings</option>
            <option value="price">Price: low to high</option>
            <option value="rating">Top rated</option>
            <option value="title">Title A–Z</option>
          </select>
        </div>
      </div>

      <p className="small faint" style={{ marginBottom: 14 }}>
        {filtered.length} {filtered.length === 1 ? "game" : "games"}
        {price === "sale" ? " on sale" : price === "free" ? " free" : ""}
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
          message={
            source !== "all" && (sourceCounts.get(source) ?? 0) === 0
              ? "That source is integrated but its snapshot has not landed in the catalog yet."
              : t("state.noResultsBody")
          }
          action={
            <button className="btn btn-sm" onClick={clear}>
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
          Attribution: metadata and artwork belong to each publisher. Flathub installs are last-month figures
          as reported by Flathub; itch.io prices are set by creators; free-to-play listings come via
          FreeToGame; deal prices (USD), savings and ratings come via CheapShark and can change or expire —
          always confirm the final price and licence on the source or store page before installing or buying.{" "}
          <a href={href("/sources")} style={{ textDecoration: "underline" }}>
            All data sources
          </a>
        </div>
      </div>
    </div>
  );
}
