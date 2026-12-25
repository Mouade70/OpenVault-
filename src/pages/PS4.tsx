import { ArrowUpRight, Cpu, Gamepad2, Search, ShieldCheck } from "lucide-react";
import { useMemo, useState } from "react";
import { EmptyState, ErrorState, LoadingGrid } from "../components/States";
import { useI18n, type TranslationKey } from "../i18n";
import { useAsync, useSeo } from "../lib/hooks";
import { loadSnapshot } from "../lib/providers/local";
import type { Resource } from "../lib/types";

/**
 * PS4 homebrew catalogue, curated for a 9.00 + GoldHEN console.
 *
 * Data lives in public/data/ps4.json (DataFile shape) and is loaded with
 * the same base-path-aware snapshot loader as every other local file, so
 * this page works before/without adding "ps4.json" to LOCAL_FILES (that
 * would additionally index the entries in global search).
 *
 * Legitimate homebrew only: exploits, payloads, homebrew apps, PC tools
 * and homebrew games/engine ports. No pirated games, no commercial
 * fake-package downloads, nothing redistributed — every card links to
 * the project's official page.
 */

export type Ps4Category =
  | "exploits-hosts"
  | "payloads"
  | "homebrew-apps"
  | "tools"
  | "homebrew-games";

export interface Ps4Resource extends Resource {
  /** Documented firmware support, e.g. "9.00", "5.05-11.00", "varies", "any". */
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

type FirmwareFilter = "all" | "900-confirmed" | "900-or-varies" | "older-only";

/** Parse "9.00" / "5.05-11.00" into a numeric range; null for "varies"/"any". */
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

function Ps4Card({ item }: { item: Ps4Resource }) {
  const confirmed900 = supports900(item);
  return (
    <article className="card store-card">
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
        <span
          className={`badge ${confirmed900 ? "badge-good" : item.firmware === "varies" ? "badge-warn" : ""}`}
          title={
            confirmed900
              ? "Documented to support firmware 9.00"
              : item.firmware === "varies"
                ? "Firmware support depends on the release — check the official page"
                : "Documented firmware support"
          }
        >
          {item.firmware === "any" ? "Any firmware" : `FW ${item.firmware}`}
        </span>
      </div>
      <p className="card-desc">{item.description}</p>
      <div className="platform-chips">
        <span className="platform-chip">{CATEGORY_LABELS[item.ps4Category]}</span>
        {confirmed900 && item.firmware !== "any" && (
          <span className="platform-chip">Works on 9.00</span>
        )}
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
    "PS4 Homebrew — OpenVault",
    "Legitimate PS4 homebrew curated for 9.00 + GoldHEN: exploits and hosts, payloads, homebrew apps, PC tools and homebrew games, each linking to its official project page. No pirated content.",
  );
  const { t } = useI18n();
  // "nav.ps4" is not in the dictionaries yet; t() returns the key itself
  // for unknown keys, so fall back to English until the key is added
  // (see integration notes). Existing keys are used normally.
  const tx = (key: string, fallback: string) => {
    const value = t(key as TranslationKey);
    return value === key ? fallback : value;
  };

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Ps4Category | "all">("all");
  const [firmware, setFirmware] = useState<FirmwareFilter>("all");

  const { data, loading, error, reload } = useAsync(
    async () => {
      const file = await loadSnapshot("ps4.json");
      return file.items as Ps4Resource[];
    },
    [],
  );
  const items = useMemo(() => data ?? [], [data]);

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of items) map.set(item.ps4Category, (map.get(item.ps4Category) ?? 0) + 1);
    return map;
  }, [items]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return items.filter((item) => {
      if (category !== "all" && item.ps4Category !== category) return false;
      if (!matchesFirmware(item, firmware)) return false;
      if (!needle) return true;
      const haystack = [item.title, item.owner ?? "", item.description, ...(item.tags ?? [])]
        .join(" ")
        .toLowerCase();
      return needle.split(/\s+/).every((word) => haystack.includes(word));
    });
  }, [items, query, category, firmware]);

  const clear = () => {
    setQuery("");
    setCategory("all");
    setFirmware("all");
  };

  return (
    <div className="container page">
      <div className="stack gap-2" style={{ marginBottom: 22 }}>
        <p className="eyebrow">Homebrew only — curated for 9.00 + GoldHEN</p>
        <h1 className="h1">{tx("nav.ps4", "PS4 Homebrew")}</h1>
        <p className="lede">
          {items.length} legitimate PS4 homebrew projects: the exploits and hosts that get you in,
          payloads, on-console apps, PC tools and homebrew games/engine ports. Every entry links to
          the project's official page and notes its documented firmware support — OpenVault
          redistributes nothing and lists no pirated games or commercial packages.
        </p>
      </div>

      <div className="toolbar">
        <div className="field">
          <Search size={15} aria-hidden="true" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search GoldHEN, FTP, Apollo, RetroArch…"
            aria-label="Search PS4 homebrew"
          />
        </div>
        <div className="toolbar-row">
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
        </div>
      </div>

      <div className="toolbar-row" style={{ marginBottom: 14 }} role="group" aria-label="PS4 category">
        {CATEGORIES.map((entry) => (
          <button
            key={entry.id}
            type="button"
            className="chip"
            aria-pressed={category === entry.id}
            onClick={() => setCategory(entry.id)}
          >
            {entry.label}
            {entry.id !== "all" ? ` (${counts.get(entry.id) ?? 0})` : ` (${items.length})`}
          </button>
        ))}
      </div>

      <p className="small faint" style={{ marginBottom: 14 }}>
        {filtered.length} {filtered.length === 1 ? "project" : "projects"}
        {firmware === "900-confirmed"
          ? " documented to support 9.00"
          : firmware === "900-or-varies"
            ? " for 9.00 or firmware-dependent — check each release"
            : firmware === "older-only"
              ? " limited to firmware older than 9.00"
              : ""}
      </p>

      {loading ? (
        <LoadingGrid />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : items.length === 0 ? (
        <ErrorState
          message="The PS4 catalogue (data/ps4.json) could not be loaded."
          onRetry={reload}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={t("state.noResults")}
          message={t("state.noResultsBody")}
          action={
            <button className="btn btn-sm" onClick={clear}>
              {t("action.clear")}
            </button>
          }
        />
      ) : (
        <div className="grid">
          {filtered.map((item) => (
            <Ps4Card key={item.id} item={item} />
          ))}
        </div>
      )}

      <div className="notice" style={{ marginTop: 26 }}>
        <ShieldCheck size={15} />
        <div>
          Homebrew only, use at your own risk: exploits and payloads can crash the console and, in
          the worst case, corrupt data — back up your saves first (Apollo helps), stay on your
          target firmware, and only download from each project's official page linked here. This
          catalogue contains no pirated games, no commercial fake-package downloads and no game
          data; engine ports and emulators need files from copies you own. Firmware ranges are as
          documented by each project — "varies" means check the release for your firmware before
          installing anything.
        </div>
      </div>
    </div>
  );
}
