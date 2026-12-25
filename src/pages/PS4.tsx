import { ArrowUpRight, Cpu, Gamepad2, Gift, Search, ShieldCheck, Star } from "lucide-react";
import { useMemo, useState } from "react";
import { formatPrice, PriceRow } from "../components/ResourceCard";
import { EmptyState, ErrorState, LoadingGrid } from "../components/States";
import { useI18n } from "../i18n";
import { useAsync, useSeo } from "../lib/hooks";
import { loadSnapshot } from "../lib/providers/local";
import type { Resource } from "../lib/types";

/**
 * PS4 hub: official PlayStation Store games (cover art, US prices,
 * free-to-play) plus the legitimate homebrew catalogue curated for
 * 9.00 + GoldHEN. Official games link to the PlayStation Store;
 * homebrew links to each project's official page. Nothing pirated,
 * nothing redistributed.
 */

export type Ps4Category =
  | "exploits-hosts"
  | "payloads"
  | "homebrew-apps"
  | "tools"
  | "homebrew-games";

export interface Ps4Resource extends Resource {
  firmware: string;
  ps4Category: Ps4Category;
}

const CATEGORIES: { id: Ps4Category | "all"; label: string }[] = [
  { id: "all", label: "All" },
  { id: "exploits-hosts", label: "Exploits & hosts" },
  { id: "payloads", label: "Payloads" },
  { id: "homebrew-apps", label: "Homebrew apps" },
  { id: "tools", label: "Tools" },
  { id: "homebrew-games", label: "Homebrew games" },
];

const CATEGORY_LABELS: Record<Ps4Category, string> = {
  "exploits-hosts": "Exploit / host",
  payloads: "Payload",
  "homebrew-apps": "Homebrew app",
  tools: "Tool",
  "homebrew-games": "Homebrew game",
};

type Tab = "official" | "free" | "homebrew";
type FirmwareFilter = "all" | "900-confirmed" | "900-or-varies" | "older-only";
type GameSort = "rating" | "price" | "title";

function firmwareRange(firmware: string): { min: number; max: number } | null {
  const parts = firmware.split("-").map((part) => Number.parseFloat(part));
  if (parts.some((part) => Number.isNaN(part))) return null;
  return { min: Math.min(...parts), max: Math.max(...parts) };
}

function supports900(item: Ps4Resource): boolean {
  if (item.firmware === "any") return true;
  const range = firmwareRange(item.firmware);
  return range !== null && range.min <= 9 && range.max >= 9;
}

function matchesFirmware(item: Ps4Resource, filter: FirmwareFilter): boolean {
  switch (filter) {
    case "900-confirmed":
      return supports900(item);
    case "900-or-varies":
      return supports900(item) || item.firmware === "varies";
    case "older-only": {
      const range = firmwareRange(item.firmware);
      return range !== null && range.max < 9;
    }
    default:
      return true;
  }
}

function matchesQuery(item: Resource, needle: string): boolean {
  if (!needle) return true;
  const haystack = [item.title, item.owner ?? "", item.description, item.genre ?? "", ...(item.tags ?? [])]
    .join(" ")
    .toLowerCase();
  return needle.split(/\s+/).every((word) => haystack.includes(word));
}

function OfficialGameCard({ item }: { item: Resource }) {
  const free = item.price === 0;
  return (
    <article className="card store-card game-card ps4-game-card">
      <div className="game-cover-wrap">
        {item.icon && <img className="game-cover ps4-cover" src={item.icon} alt="" loading="lazy" />}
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
        <span className="platform-chip">PS4</span>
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

function HomebrewCard({ item }: { item: Ps4Resource }) {
  const confirmed900 = supports900(item);
  return (
    <article className="card store-card game-card">
      {item.icon && <img className="game-cover ps4-hb-cover" src={item.icon} alt="" loading="lazy" />}
      <div className="store-head">
        <span className="app-icon" aria-hidden="true">
          {item.ps4Category === "homebrew-games" ? <Gamepad2 size={20} /> : <Cpu size={20} />}
        </span>
        <div className="store-head-text">
          <h3 className="store-name">
            <a href={item.url} target="_blank" rel="noreferrer">
              {item.title}
            </a>
          </h3>
          <p className="store-dev">{item.owner ?? "PS4 homebrew"}</p>
        </div>
        <span className={`badge ${confirmed900 ? "badge-good" : item.firmware === "varies" ? "badge-warn" : ""}`}>
          {item.firmware === "any" ? "Any firmware" : `FW ${item.firmware}`}
        </span>
      </div>
      <p className="card-desc">{item.description}</p>
      <div className="platform-chips">
        <span className="platform-chip">{CATEGORY_LABELS[item.ps4Category]}</span>
        {confirmed900 && item.firmware !== "any" && <span className="platform-chip">Works on 9.00</span>}
        {(item.tags ?? [])
          .filter((tag) => tag !== "ps4" && tag !== "homebrew")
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

export function PS4Page() {
  useSeo(
    "PS4 Games & Homebrew — OpenVault",
    "Official PS4 games with cover art, US PlayStation Store prices and free-to-play titles, plus legitimate homebrew curated for 9.00 + GoldHEN. No pirated content.",
  );
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>("official");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Ps4Category | "all">("all");
  const [firmware, setFirmware] = useState<FirmwareFilter>("all");
  const [sort, setSort] = useState<GameSort>("rating");

  const { data, loading, error, reload } = useAsync(async () => {
    const [official, homebrew] = await Promise.all([loadSnapshot("ps4-games.json"), loadSnapshot("ps4.json")]);
    return {
      official: official.items as Resource[],
      homebrew: homebrew.items as Ps4Resource[],
    };
  }, []);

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
          (category === "all" || item.ps4Category === category) &&
          matchesFirmware(item, firmware) &&
          matchesQuery(item, needle),
      ),
    [homebrew, category, firmware, needle],
  );

  const hbCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of homebrew) map.set(item.ps4Category, (map.get(item.ps4Category) ?? 0) + 1);
    return map;
  }, [homebrew]);

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: "official", label: "Official games", count: official.length },
    { id: "free", label: "Free to play", count: freeGames.length },
    { id: "homebrew", label: "Homebrew 9.00", count: homebrew.length },
  ];

  return (
    <div className="container page">
      <div className="stack gap-2" style={{ marginBottom: 22 }}>
        <p className="eyebrow">PlayStation 4 — official store + homebrew</p>
        <h1 className="h1">PS4</h1>
        <p className="lede">
          {official.length} official PS4 games with cover art and US PlayStation Store prices —{" "}
          {freeGames.length} of them free to play — plus {homebrew.length} legitimate homebrew projects
          curated for 9.00 + GoldHEN. Prices are USD from the US store and can change; OpenVault links
          to the store and redistributes nothing.
        </p>
      </div>

      <div className="toolbar-row" style={{ marginBottom: 14 }} role="group" aria-label="PS4 section">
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
            placeholder={tab === "homebrew" ? "Search GoldHEN, FTP, Apollo…" : "Search PS4 games, genres…"}
            aria-label="Search PS4"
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
              <option value="900-confirmed">Confirmed on 9.00</option>
              <option value="900-or-varies">9.00 or varies (check release)</option>
              <option value="older-only">Older than 9.00 only</option>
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
              <HomebrewCard key={item.id} item={item} />
            ))}
          </div>
        )
      ) : shownGames.length === 0 ? (
        <EmptyState title={t("state.noResults")} message={t("state.noResultsBody")} />
      ) : (
        <div className="grid">
          {shownGames.map((item) => (
            <OfficialGameCard key={item.id} item={item} />
          ))}
        </div>
      )}

      <div className="notice" style={{ marginTop: 26 }}>
        <ShieldCheck size={15} />
        <div>
          Official games: artwork, prices (USD, US store) and ratings come from the PlayStation Store —
          confirm the final price in your region before buying; free-to-play titles may offer in-game
          purchases. Homebrew: use at your own risk, back up your saves, stay on your target firmware,
          and only download from each project's official page. No pirated games or commercial packages
          are listed here.
        </div>
      </div>
    </div>
  );
}
