import { Clock, Download, GitFork, Heart, Package, ShieldCheck, Star } from "lucide-react";
import { compact, relativeTime } from "../lib/format";
import { detailPath, href } from "../lib/router";
import type { Resource } from "../lib/types";
import { AppIcon } from "./AppIcon";
import { cleanText, KIND_META, SaveButton, sourceLabel, SourceBadge } from "./cardShared";
import { AppRow, CoverCard, GetButton, PricePill, RatingStars } from "./StoreUI";

export { cleanText, KIND_META, SaveButton, SOURCE_LABELS, sourceLabel, SourceBadge } from "./cardShared";

/**
 * Commerce / catalogue fields added by the itch.io, FreeToGame, CheapShark,
 * winget and Homebrew sources. Declared locally as an extension so the UI
 * compiles whether or not lib/types.ts has caught up yet; once Resource
 * carries the same optional fields this stays compatible.
 */
export interface PricedResource extends Resource {
  price?: number;
  normalPrice?: number;
  savings?: number;
  dealRating?: number;
  storeName?: string;
  genre?: string;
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

/** Sale / normal price, savings, rating stars and store, when published. */
export function PriceRow({ resource, showRating = false }: { resource: Resource; showRating?: boolean }) {
  const item = priced(resource);
  const hasRating =
    showRating &&
    (typeof resource.rating === "number" || resource.ratingText || typeof resource.metacritic === "number");
  if (typeof item.price !== "number" && !item.storeName && !item.genre && !hasRating && !isFreeResource(resource)) {
    return null;
  }
  return (
    <div className="price-row">
      <PricePill resource={resource} showCurrent />
      {item.storeName && <span className="price-store">at {item.storeName}</span>}
      {hasRating && <RatingStars resource={resource} />}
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
      {resource.install && (
        <code className="tag" title="Install command">
          {resource.install}
        </code>
      )}
      {resource.version && <span className="price-store">v{resource.version}</span>}
    </div>
  );
}

/**
 * Storefront card. Games get the uniform landscape-cover treatment, apps
 * the squircle-icon row; everything else keeps a content card with a
 * squircle icon/monogram, full wrapping title (never ellipsised),
 * subtitle, metrics and an Open/GET pill + save in the footer.
 */
export function ResourceCard({ resource }: { resource: Resource }) {
  if (resource.kind === "game") return <CoverCard resource={resource} showDesc />;
  if (resource.kind === "app") return <AppRow resource={resource} card />;

  const kind = KIND_META[resource.kind];
  return (
    <article className="card resource-card">
      <div className="store-card-head">
        <AppIcon resource={resource} size={44} />
        <div className="store-card-text">
          <h3 className="store-title">
            <a href={href(detailPath(resource.source, resource.id))}>{cleanText(resource.title)}</a>
          </h3>
          <p className="store-subtitle">
            {resource.owner ? `${resource.owner} · ` : ""}
            {kind?.label ?? sourceLabel(resource)}
          </p>
        </div>
      </div>

      <p className="store-desc">{cleanText(resource.description)}</p>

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
        {typeof resource.installs === "number" && (
          <span className="metric" title="Installs last month, as reported by the source">
            <Download /> {compact(resource.installs)}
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

      <div className="store-card-foot resource-card-foot">
        <SourceBadge resource={resource} />
        <span className="store-card-actions">
          <GetButton resource={resource} />
          <SaveButton resource={resource} className="store-save" />
        </span>
      </div>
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
