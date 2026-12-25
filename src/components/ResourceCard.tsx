import {
  AppWindow,
  BadgePercent,
  Bookmark,
  Boxes,
  Brain,
  Clock,
  Download,
  FileCode2,
  GitFork,
  Gamepad2,
  Gift,
  Github,
  GraduationCap,
  Heart,
  Joystick,
  Layers,
  Package,
  ShieldCheck,
  Sparkles,
  Star,
  Terminal,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { compact, relativeTime } from "../lib/format";
import { detailPath, href } from "../lib/router";
import { isBookmarked, toggleBookmark, useVault } from "../lib/store";
import type { Resource } from "../lib/types";

/**
 * Commerce / catalogue fields added by the itch.io, FreeToGame, CheapShark,
 * winget and Homebrew sources. Declared locally as an extension so the UI
 * compiles whether or not lib/types.ts has caught up yet; once Resource
 * carries the same optional fields this stays compatible.
 */
export interface PricedResource extends Resource {
  /** Current price in USD. 0 means free. Undefined: no price published. */
  price?: number;
  /** Regular (pre-sale) price in USD, when the source publishes one. */
  normalPrice?: number;
  /** Discount percentage (0-100), when the source publishes one. */
  savings?: number;
  /** CheapShark deal rating (0-10), when available. */
  dealRating?: number;
  /** Store the deal is at (Steam, GOG, ...), when available. */
  storeName?: string;
  /** Primary genre, when the source publishes one. */
  genre?: string;
}

/** Card copy without embedded emoji: UI chrome uses real icons only. */
export function cleanText(value: string): string {
  return value
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function priced(resource: Resource): PricedResource {
  return resource as PricedResource;
}

export function formatPrice(value: number): string {
  if (value <= 0) return "Free";
  return `$${value.toFixed(2)}`;
}

const FREE_SOURCES = new Set(["flathub", "fdroid", "freetogame"]);

export function isFreeResource(resource: Resource): boolean {
  const item = priced(resource);
  return item.price === 0 || FREE_SOURCES.has(resource.source as string);
}

export function isOnSale(resource: Resource): boolean {
  const item = priced(resource);
  if (typeof item.savings === "number" && item.savings > 0) return true;
  return (
    typeof item.price === "number" &&
    typeof item.normalPrice === "number" &&
    item.normalPrice > item.price
  );
}

/** Whole-percent discount, from `savings` or derived from the two prices. */
export function savingsPercent(resource: Resource): number | null {
  const item = priced(resource);
  if (typeof item.savings === "number" && item.savings > 0) return Math.round(item.savings);
  if (
    typeof item.price === "number" &&
    typeof item.normalPrice === "number" &&
    item.normalPrice > item.price &&
    item.normalPrice > 0
  ) {
    return Math.round((1 - item.price / item.normalPrice) * 100);
  }
  return null;
}

export const SOURCE_LABELS: Record<string, string> = {
  github: "GitHub",
  huggingface: "Hugging Face",
  curated: "Curated",
  flathub: "Flathub",
  fdroid: "F-Droid",
  itch: "itch.io",
  freetogame: "FreeToGame",
  cheapshark: "CheapShark deals",
  winget: "winget",
  homebrew: "Homebrew",
  steam: "Steam",
  ps4: "PS4 Homebrew",
  ps5: "PS5 Homebrew",
  playstation: "PlayStation Store",
  gog: "GOG",
  apple: "App Store",
};

const SOURCE_META: Record<string, { label: string; icon: LucideIcon; className: string }> = {
  github: { label: "GitHub", icon: Github, className: "badge-github" },
  huggingface: { label: "Hugging Face", icon: Boxes, className: "badge-huggingface" },
  curated: { label: "Curated", icon: Sparkles, className: "badge-curated" },
  flathub: { label: "Flathub", icon: Gamepad2, className: "badge-curated" },
  fdroid: { label: "F-Droid", icon: Gamepad2, className: "badge-curated" },
  itch: { label: "itch.io", icon: Joystick, className: "badge-curated" },
  freetogame: { label: "FreeToGame", icon: Gift, className: "badge-good" },
  cheapshark: { label: "Deal", icon: BadgePercent, className: "badge-warn" },
  winget: { label: "winget", icon: Package, className: "badge-curated" },
  homebrew: { label: "Homebrew", icon: Terminal, className: "badge-curated" },
  steam: { label: "Steam", icon: Gamepad2, className: "badge-curated" },
  ps4: { label: "PS4", icon: Joystick, className: "badge-curated" },
  ps5: { label: "PS5", icon: Joystick, className: "badge-curated" },
  playstation: { label: "PlayStation", icon: Joystick, className: "badge-curated" },
  gog: { label: "GOG", icon: Gamepad2, className: "badge-curated" },
  apple: { label: "iOS", icon: Gamepad2, className: "badge-curated" },
};

export const KIND_META: Record<string, { label: string; icon: LucideIcon }> = {
  repo: { label: "Repository", icon: Github },
  model: { label: "Model", icon: Brain },
  dataset: { label: "Dataset", icon: Layers },
  space: { label: "Space", icon: AppWindow },
  prompt: { label: "Prompt library", icon: FileCode2 },
  agent: { label: "Agent", icon: Sparkles },
  mcp: { label: "MCP server", icon: Package },
  skill: { label: "Skill", icon: Sparkles },
  tool: { label: "Tool", icon: Wrench },
  app: { label: "App", icon: AppWindow },
  game: { label: "Game", icon: Gamepad2 },
  script: { label: "Script", icon: Terminal },
  resource: { label: "Resource", icon: GraduationCap },
};

export function sourceLabel(resource: Resource): string {
  return SOURCE_LABELS[resource.source as string] ?? SOURCE_META[resource.source as string]?.label ?? "Resource";
}

export function SourceBadge({ resource }: { resource: Resource }) {
  const meta = SOURCE_META[resource.source as string] ?? SOURCE_META.curated;
  const Icon = meta.icon;
  return (
    <span className={`badge ${meta.className}`}>
      <Icon /> {meta.label}
    </span>
  );
}

export function SaveButton({ resource, className = "card-save" }: { resource: Resource; className?: string }) {
  const vault = useVault();
  const saved = isBookmarked(vault, resource);
  return (
    <button
      type="button"
      className={className}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${resource.title} from bookmarks` : `Bookmark ${resource.title}`}
      title={saved ? "Remove bookmark" : "Bookmark"}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        toggleBookmark(resource);
      }}
    >
      <Bookmark size={16} fill={saved ? "currentColor" : "none"} />
    </button>
  );
}

/** Sale / normal price, savings badge and store, when the source publishes them. */
export function PriceRow({ resource, showRating = false }: { resource: Resource; showRating?: boolean }) {
  const item = priced(resource);
  const savings = savingsPercent(resource);
  const hasPrice = typeof item.price === "number";
  if (!hasPrice && !item.storeName && !item.genre && !(showRating && (resource.ratingText || typeof resource.rating === "number" || typeof resource.metacritic === "number"))) return null;
  return (
    <div className="price-row">
      {hasPrice && <span className="price-now">{formatPrice(item.price as number)}</span>}
      {typeof item.normalPrice === "number" &&
        typeof item.price === "number" &&
        item.normalPrice > item.price && (
          <span className="price-was">{formatPrice(item.normalPrice)}</span>
        )}
      {savings !== null && savings > 0 && <span className="badge badge-good">-{savings}%</span>}
      {item.storeName && <span className="price-store">at {item.storeName}</span>}
      {showRating && (typeof resource.rating === "number" || resource.ratingText) && (
        <span className="price-store" title="Rating as reported by the source">
          <Star size={12} /> {resource.ratingText ?? resource.rating}
          {typeof resource.ratingCount === "number" && resource.ratingCount > 0
            ? ` (${compact(resource.ratingCount)})`
            : ""}
        </span>
      )}
      {showRating && typeof resource.metacritic === "number" && (
        <span className="price-store" title="Metascore as reported by the source">
          Metacritic {resource.metacritic}
        </span>
      )}
      {showRating && typeof item.dealRating === "number" && (
        <span className="price-store" title="CheapShark deal rating">
          Deal rating {item.dealRating.toFixed(1)}/10
        </span>
      )}
      {item.genre && <span className="tag">{item.genre}</span>}
    </div>
  );
}

/** Direct download + install command, when the source publishes them. */
export function DownloadRow({ resource }: { resource: Resource }) {
  if (!resource.download && !resource.install) return null;
  return (
    <div className="price-row">
      {resource.download && (
        <a className="btn btn-sm" href={resource.download} target="_blank" rel="noreferrer">
          <Download size={13} /> Direct download
        </a>
      )}
      {resource.install && <code className="tag" title="Install command">{resource.install}</code>}
      {resource.version && <span className="price-store">v{resource.version}</span>}
    </div>
  );
}

export function ResourceCard({ resource }: { resource: Resource }) {
  const kind = KIND_META[resource.kind];
  const KindIcon = kind?.icon ?? Package;
  const cover =
    resource.kind === "game" ? (resource.screenshots?.[0] ?? resource.icon) : undefined;
  const appIcon = !cover && resource.kind === "app" ? resource.icon : undefined;
  const savings = savingsPercent(resource);
  return (
    <article className={`card${cover ? " card-cover-first" : ""}`}>
      {cover && (
        <div className="card-cover-wrap">
          <img className="card-cover" src={cover} alt="" loading="lazy" decoding="async" />
          <span className="card-cover-scrim" aria-hidden="true" />
          <span className="card-cover-badge">
            <SourceBadge resource={resource} />
          </span>
          {savings !== null && savings > 0 && (
            <span className="card-cover-sale">-{savings}%</span>
          )}
        </div>
      )}

      <div className="card-head">
        {appIcon ? (
          <img className="card-app-icon" src={appIcon} alt="" loading="lazy" decoding="async" />
        ) : (
          !cover && (
            <span className="card-kind-icon" aria-hidden="true">
              <KindIcon size={17} strokeWidth={1.9} />
            </span>
          )
        )}
        <span className="card-head-text">
          <h3 className="card-title">
            <a href={href(detailPath(resource.source, resource.id))}>{cleanText(resource.title)}</a>
          </h3>
          <span className="card-owner">
            {resource.owner ?? kind?.label ?? sourceLabel(resource)}
          </span>
        </span>
        {!cover && <SourceBadge resource={resource} />}
      </div>

      <p className="card-desc">{cleanText(resource.description)}</p>

      <PriceRow resource={resource} showRating />
      <DownloadRow resource={resource} />

      {resource.tags.length > 0 && (
        <div className="card-tags">
          {resource.tags.slice(0, 3).map((tag) => (
            <span className="tag" key={tag}>
              {tag}
            </span>
          ))}
          {resource.tags.length > 3 && <span className="tag">+{resource.tags.length - 3}</span>}
        </div>
      )}

      <div className="card-meta">
        {typeof resource.stars === "number" && (
          <span className="metric" title="GitHub stars">
            <Star /> {compact(resource.stars)}
            {typeof resource.starsDelta === "number" && resource.starsDelta > 0 && (
              <span className="delta">+{compact(resource.starsDelta)}</span>
            )}
          </span>
        )}
        {typeof resource.forks === "number" && (
          <span className="metric" title="Forks">
            <GitFork /> {compact(resource.forks)}
          </span>
        )}
        {typeof resource.downloads === "number" && (
          <span className="metric" title="Downloads (all time, reported by the Hub)">
            <Download /> {compact(resource.downloads)}
          </span>
        )}
        {typeof resource.likes === "number" && (
          <span className="metric" title="Likes">
            <Heart /> {compact(resource.likes)}
          </span>
        )}
        {resource.language && (
          <span className="metric">
            <span className="lang-dot" aria-hidden="true" />
            {resource.language}
          </span>
        )}
        {resource.license && (
          <span className="metric" title="License">
            <ShieldCheck /> {resource.license.toUpperCase()}
          </span>
        )}
        {resource.updated && (
          <span className="metric" title={`Last updated ${resource.updated}`}>
            <Clock /> {relativeTime(resource.updated)}
          </span>
        )}
        {resource.runtime && (
          <span className="metric">
            <Package /> {resource.runtime}
          </span>
        )}
      </div>

      <SaveButton resource={resource} />
    </article>
  );
}

export function ResourceGrid({ items }: { items: Resource[] }) {
  return (
    <div className="grid">
      {items.map((item) => (
        <ResourceCard key={`${item.source}:${item.id}`} resource={item} />
      ))}
    </div>
  );
}
