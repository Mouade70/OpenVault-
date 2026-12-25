import { ArrowUpRight, Cpu, Gamepad2, Gift, Search, ShieldCheck, Star } from "lucide-react";
import { useMemo, useState } from "react";
import { formatPrice, PriceRow } from "../components/ResourceCard";
import { EmptyState, ErrorState, LoadingGrid } from "../components/States";
import { useI18n } from "../i18n";
import { useAsync, useSeo } from "../lib/hooks";
import { loadSnapshot } from "../lib/providers/local";
import { navigate } from "../lib/router";
import type { Resource } from "../lib/types";

/**
 * PlayStation hub (PS4 + PS5): official PlayStation Store games (cover
 * art, US prices, free-to-play) plus the legitimate homebrew catalogue
 * for each console — PS4 curated for 9.00 + GoldHEN, PS5 around etaHEN
 * and the payload ecosystem. Official games link to the PlayStation
 * Store; homebrew links to each project's official page. Nothing
 * pirated, nothing redistributed. Routes: #/ps4, #/ps5 and
 * #/playstation (PS5). Card styling reuses the existing ps4-* classes;
 * the only new class hooks are ps5-console-switcher / ps5-game-card /
 * ps5-cover, which intentionally have no CSS of their own yet.
 */

export type ConsoleId = "ps4" | "ps5";

export type ConsoleCategory =
  | "exploits-hosts"
  | "payloads"
  | "homebrew-apps"
  | "tools"
  | "homebrew-games";

/** Backwards-compatible aliases for the original PS4-only page. */
export type Ps4Category = ConsoleCategory;

export interface ConsoleResource extends Resource {
  firmware: string;
  ps4Category?: ConsoleCategory;
  ps5Category?: ConsoleCategory;
}

export type Ps4Resource = ConsoleResource;

const CATEGORIES: { id: ConsoleCategory | "all"; label: string }[] = [
  { id: "all", label: "All" },
  { id: "exploits-hosts", label: "Exploits & hosts" },
  { id: "payloads", label: "Payloads" },
  { id: "homebrew-apps", label: "Homebrew apps" },
  { id: "tools", label: "Tools" },
  { id: "homebrew-games", label: "Homebrew games" },
];

const CATEGORY_LABELS: Record<ConsoleCategory, string> = {
  "exploits-hosts": "Exploit / host",
  payloads: "Payload",
  "homebrew-apps": "Homebrew app",
  tools: "Tool",
  "homebrew-games": "Homebrew game",
};

type Tab = "official" | "free" | "homebrew";
type FirmwareFilter = "all" | "confirmed" | "confirmed-or-varies" | "older-only" | "varies";
type GameSort = "rating" | "price" | "title";

interface ConsoleConfig {
  label: string;
  officialFile: string;
  homebrewFile: string;
  homebrewTab: string;
  eyebrow: string;
  homebrewBlurb: string;
  searchHomebrew: string;
  /** Firmware the "confirmed" filter checks support for. */
  targetFirmware: number;
  targetLabel: string;
}

const CONSOLES: Record<ConsoleId, ConsoleConfig> = {
  ps4: {
    label: "PS4",
    officialFile: "ps4-games.json",
    homebrewFile: "ps4.json",
    homebrewTab: "Homebrew 9.00",
    eyebrow: "PlayStation 4 — official store + homebrew",
    homebrewBlurb: "legitimate homebrew projects curated for 9.00 + GoldHEN",
    searchHomebrew: "Search GoldHEN, FTP, Apollo…",
    targetFirmware: 9,
    targetLabel: "9.00",
  },
  ps5: {
    label: "PS5",
    officialFile: "ps5-games.json",
    homebrewFile: "ps5.json",
    homebrewTab: "Homebrew",
    eyebrow: "PlayStation 5 — official store + homebrew",
    homebrewBlurb:
      "legitimate homebrew projects — etaHEN, payloads, apps and tools, with firmware notes per project",
    searchHomebrew: "Search etaHEN, elfldr, Apollo…",
    targetFirmware: 10.01,
    targetLabel: "10.01",
  },
};

function firmwareRange(firmware: string): { min: number; max: number } | null {
  const parts = firmware.split("-").map((part) => Number.parseFloat(part));
  if (parts.some((part) => Number.isNaN(part))) return null;
  return { min: Math.min(...parts), max: Math.max(...parts) };
}

function supportsFirmware(item: ConsoleResource, target: number): boolean {
  if (item.firmware === "any") return true;
  const range = firmwareRange(item.firmware);
  return range !== null && range.min <= target && range.max >= target;
}

function matchesFirmware(item: ConsoleResource, filter: FirmwareFilter, target: number): boolean {
  switch (filter) {
    case "confirmed":
      return supportsFirmware(item, target);
    case "confirmed-or-varies":
      return supportsFirmware(item, target) || item.firmware === "varies";
    case "older-only": {
      const range = firmwareRange(item.firmware);
      return range !== null && range.max < target;
    }
    case "varies":
      return item.firmware === "varies";
    default:
      return true;
  }
}

function homebrewCategory(item: ConsoleResource): ConsoleCategory {
  return item.ps5Category ?? item.ps4Category ?? "tools";
}

function matchesQuery(item: Resource, needle: string): boolean {
  if (!needle) return true;
  const haystack = [item.title, item.owner ?? "", item.description, item.genre ?? "", ...(item.tags ?? [])]
    .join(" ")
    .toLowerCase();
  return needle.split(/\s+/).every((word) => haystack.includes(word));
}

function OfficialGameCard({ item, consoleId }: { item: Resource; consoleId: ConsoleId }) {
  const free = item.price === 0;
  return (
    <article className={`card store-card game-card ps4-game-card ${consoleId}-game-card`}>
      <div className="game-cover-wrap">
        {item.icon && (
          <img className={`game-cover ps4-cover ${consoleId}-cover`} src={item.icon} alt="" loading="lazy" />
        )}
        <span className={`ps4-price-badge ${free ? "is-free" : ""}`}>
          {free ? (
            <>
              <Gift size={12} /> Free
            </>
          ) : (
            formatPrice(item.price ?? 0)
          )}
        </span>
        {typeof item.rating === "number" && (
          <span className="ps4-rating-badge" title={item.ratingText}>
            <Star size={12} /> {item.rating.toFixed(2)}
          </span>
        )}
      </div>
      <div className="store-head-text">
        <h3 className="store-name">
          <a href={item.url} target="_blank" rel="noreferrer">
            {item.title}
          </a>
        </h3>
        <p className="store-dev">{item.owner ?? "PlayStation Store"}</p>
      </div>
      <p className="card-desc">{item.description}</p>
      <PriceRow resource={item} showRating />
      <div className="platform-chips">
        <span className="platform-chip">{CONSOLES[consoleId].label}</span>
        {item.genre && <span className="platform-chip">{item.genre}</span>}
        {free && <span className="platform-chip">Free to play</span>}
        {(item.tags ?? []).includes("ps4-ps5") && <span className="platform-chip">PS4 &amp; PS5</span>}
      </div>
      <div className="card-meta">
        <span className="spacer" />
        <a className="btn btn-sm" href={item.url} target="_blank" rel="noreferrer">
          PlayStation Store <ArrowUpRight size={13} />
        </a>
      </div>
    </article>
  );
}

function HomebrewCard({ item, consoleId }: { item: ConsoleResource; consoleId: ConsoleId }) {
  const config = CONSOLES[consoleId];
  const category = homebrewCategory(item);
  const confirmed = supportsFirmware(item, config.targetFirmware);
  return (
    <article className="card store-card game-card">
      {item.icon && <img className="game-cover ps4-hb-cover" src={item.icon} alt="" loading="lazy" />}
      <div className="store-head">
        <span className="app-icon" aria-hidden="true">
          {category === "homebrew-games" ? <Gamepad2 size={20} /> : <Cpu size={20} />}
        </span>
        <div className="store-head-text">
          <h3 className="store-name">
            <a href={item.url} target="_blank" rel="noreferrer">
              {item.title}
            </a>
          </h3>
          <p className="store-dev">{item.owner ?? `${config.label} homebrew`}</p>
        </div>
        <span className={`badge ${confirmed ? "badge-good" : item.firmware === "varies" ? "badge-warn" : ""}`}>
          {item.firmware === "any" ? "Any firmware" : item.firmware === "varies" ? "FW varies" : `FW ${item.firmware}`}
        </span>
      </div>
      <p className="card-desc">{item.description}</p>
      <div className="platform-chips">
        <span className="platform-chip">{CATEGORY_LABELS[category]}</span>
        {confirmed && item.firmware !== "any" && (
          <span className="platform-chip">Works on {config.targetLabel}</span>
        )}
        {(item.tags ?? [])
          .filter((tag) => tag !== "ps4" && tag !== "ps5" && tag !== "homebrew")
          .slice(0, 3)
          .map((tag) => (
            <span className="platform-chip" key={tag}>
              {tag}
            </span>
          ))}
      </div>
      <div className="card-meta">
        {item.license && (
          <span className="metric" title="License">
            <ShieldCheck /> {item.license}
          </span>
        )}
        <span className="spacer" />
        <a className="btn btn-sm" href={item.url} target="_blank" rel="noreferrer">
          Official page <ArrowUpRight size={13} />
        </a>
      </div>
    </article>
  );
}

export function PlayStationPage({ consoleId }: { consoleId: ConsoleId }) {
  const config = CONSOLES[consoleId];
  useSeo(
    `${config.label} Games & Homebrew — OpenVault`,
    `Official ${config.label} games with cover art, US PlayStation Store prices and free-to-play titles, plus legitimate ${config.label} homebrew with firmware notes. No pirated content.`,
  );
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>("official");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<ConsoleCategory | "all">("all");
  const [firmware, setFirmware] = useState<FirmwareFilter>("all");
  const [sort, setSort] = useState<GameSort>("rating");

  const { data, loading, error, reload } = useAsync(async () => {
    const [official, homebrew] = await Promise.all([
      loadSnapshot(config.officialFile),
      loadSnapshot(config.homebrewFile),
    ]);
    return {
      official: official.items as Resource[],
      homebrew: homebrew.items as ConsoleResource[],
    };
  }, [consoleId]);

  const official = useMemo(() => data?.official ?? [], [data]);
  const homebrew = useMemo(() => data?.homebrew ?? [], [data]);
  const freeGames = useMemo(() => official.filter((g) => g.price === 0), [official]);
  const needle = query.trim().toLowerCase();

  const shownGames = useMemo(() => {
    const list = [...(tab === "free" ? freeGames : official).filter((g) => matchesQuery(g, needle))];
    if (sort === "price") list.sort((a, b) => (a.price ?? 1e9) - (b.price ?? 1e9) || a.title.localeCompare(b.title));
    else if (sort === "title") list.sort((a, b) => a.title.localeCompare(b.title));
    else list.sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1) || (b.ratingCount ?? 0) - (a.ratingCount ?? 0));
    return list;
  }, [tab, official, freeGames, needle, sort]);

  const shownHomebrew = useMemo(
    () =>
      homebrew.filter(
        (item) =>
          (category === "all" || homebrewCategory(item) === category) &&
          matchesFirmware(item, firmware, config.targetFirmware) &&
          matchesQuery(item, needle),
      ),
    [homebrew, category, firmware, needle, config.targetFirmware],
  );

  const hbCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of homebrew) {
      const key = homebrewCategory(item);
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [homebrew]);

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: "official", label: t("ps.official"), count: official.length },
    { id: "free", label: t("ps.freeToPlay"), count: freeGames.length },
    {
      id: "homebrew",
      label: consoleId === "ps4" ? config.homebrewTab : t("ps.homebrew"),
      count: homebrew.length,
    },
  ];

  return (
    <div className="container page">
      <div className="stack gap-2" style={{ marginBottom: 22 }}>
        <p className="eyebrow">{config.eyebrow}</p>
        <h1 className="h1">{t("nav.playstation")}</h1>
        <p className="lede">
          {official.length} official {config.label} games with cover art and US PlayStation Store prices —{" "}
          {freeGames.length} of them free to play — plus {homebrew.length} {config.homebrewBlurb}.
          Prices are USD from the US store and can change; OpenVault links to the store and
          redistributes nothing.
        </p>
      </div>

      <div
        className="toolbar-row ps5-console-switcher"
        style={{ marginBottom: 14 }}
        role="group"
        aria-label="Console"
      >
        {(Object.keys(CONSOLES) as ConsoleId[]).map((id) => (
          <button
            key={id}
            type="button"
            className="chip"
            aria-pressed={consoleId === id}
            onClick={() => navigate(`/${id}`)}
          >
            {CONSOLES[id].label}
          </button>
        ))}
      </div>

      <div className="toolbar-row" style={{ marginBottom: 14 }} role="group" aria-label={`${config.label} section`}>
        {tabs.map((entry) => (
          <button
            key={entry.id}
            type="button"
            className="chip"
            aria-pressed={tab === entry.id}
            onClick={() => setTab(entry.id)}
          >
            {entry.label} ({entry.count})
          </button>
        ))}
      </div>

      <div className="toolbar">
        <div className="field">
          <Search size={15} aria-hidden="true" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={tab === "homebrew" ? config.searchHomebrew : `Search ${config.label} games, genres…`}
            aria-label={`Search ${config.label}`}
          />
        </div>
        <div className="toolbar-row">
          {tab === "homebrew" ? (
            <select
              className="select"
              value={firmware}
              onChange={(event) => setFirmware(event.target.value as FirmwareFilter)}
              aria-label="Firmware filter"
            >
              <option value="all">All firmwares</option>
              <option value="confirmed">Confirmed on {config.targetLabel}</option>
              <option value="confirmed-or-varies">
                {config.targetLabel} or varies (check release)
              </option>
              <option value="older-only">Older than {config.targetLabel} only</option>
              <option value="varies">Varies (check release)</option>
            </select>
          ) : (
            <select
              className="select"
              value={sort}
              onChange={(event) => setSort(event.target.value as GameSort)}
              aria-label="Sort games"
            >
              <option value="rating">Top rated</option>
              <option value="price">Price: low to high</option>
              <option value="title">Title A–Z</option>
            </select>
          )}
        </div>
      </div>

      {tab === "homebrew" && (
        <div className="toolbar-row" style={{ marginBottom: 14 }} role="group" aria-label="Homebrew category">
          {CATEGORIES.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className="chip"
              aria-pressed={category === entry.id}
              onClick={() => setCategory(entry.id)}
            >
              {entry.label}
              {entry.id !== "all" ? ` (${hbCounts.get(entry.id) ?? 0})` : ` (${homebrew.length})`}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <LoadingGrid />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : tab === "homebrew" ? (
        shownHomebrew.length === 0 ? (
          <EmptyState title={t("state.noResults")} message={t("state.noResultsBody")} />
        ) : (
          <div className="grid">
            {shownHomebrew.map((item) => (
              <HomebrewCard key={item.id} item={item} consoleId={consoleId} />
            ))}
          </div>
        )
      ) : shownGames.length === 0 ? (
        <EmptyState title={t("state.noResults")} message={t("state.noResultsBody")} />
      ) : (
        <div className="grid">
          {shownGames.map((item) => (
            <OfficialGameCard key={item.id} item={item} consoleId={consoleId} />
          ))}
        </div>
      )}

      <div className="notice" style={{ marginTop: 26 }}>
        <ShieldCheck size={15} />
        <div>
          Official games: artwork, prices (USD, US store) and ratings come from the PlayStation Store —
          confirm the final price in your region before buying; free-to-play titles may offer in-game
          purchases. Homebrew: use at your own risk, back up your saves, stay on your target firmware,
          and only download from each project's official page. Firmware support depends on the exact
          exploit and release — check the project page for your firmware. No pirated games or
          commercial packages are listed here.
        </div>
      </div>
    </div>
  );
}

export function PS4Page() {
  return <PlayStationPage consoleId="ps4" />;
}

export function PS5Page() {
  return <PlayStationPage consoleId="ps5" />;
}
