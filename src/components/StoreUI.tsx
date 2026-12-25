import { ChevronLeft, ChevronRight, Gamepad2, Star, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { compact } from "../lib/format";
import { detailPath, href } from "../lib/router";
import type { Resource } from "../lib/types";
import { AppIcon, monogram, placeholderClass } from "./AppIcon";
import { cleanText, KIND_META, SaveButton, SOURCE_LABELS } from "./cardShared";

/**
 * App-Store-style storefront primitives, adapted (patterns only, no Apple
 * assets or branding): uniform landscape covers for games, squircle icons
 * for apps, full wrapping names (never ellipsised), star ratings, GET-style
 * pill buttons, horizontal shelves with See All, and a featured hero.
 * Imageless items get a deterministic gradient + monogram placeholder.
 */

const FREE_SOURCES = new Set(["flathub", "fdroid", "freetogame"]);

export function isFreeItem(resource: Resource): boolean {
  return resource.price === 0 || FREE_SOURCES.has(resource.source as string);
}

export function priceLabel(resource: Resource): string | null {
  if (typeof resource.price !== "number") return isFreeItem(resource) ? "Free" : null;
  return resource.price <= 0 ? "Free" : `$${resource.price.toFixed(2)}`;
}

function savingsOf(resource: Resource): number | null {
  if (typeof resource.savings === "number" && resource.savings > 0) return Math.round(resource.savings);
  if (
    typeof resource.price === "number" &&
    typeof resource.normalPrice === "number" &&
    resource.normalPrice > resource.price &&
    resource.normalPrice > 0
  ) {
    return Math.round((1 - resource.price / resource.normalPrice) * 100);
  }
  return null;
}

/** Genre/developer subtitle, App-Store style (1–2 lines, wraps). */
export function subtitleOf(resource: Resource): string {
  const genre = resource.genre ?? resource.store?.[0];
  const GROUP_NAMES: Record<string, string> = {
    ai: "AI", dev: "Developer tools", design: "Design & photo", video: "Video",
    audio: "Audio", productivity: "Productivity", security: "Security", utility: "Utilities",
  };
  const pretty = genre
    ? (GROUP_NAMES[genre] ?? genre.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()))
    : null;
  if (pretty && resource.owner) return `${pretty} · ${resource.owner}`;
  return pretty ?? resource.owner ?? SOURCE_LABELS[resource.source as string] ?? "OpenVault";
}

/* ------------------------------------------------------------------ cover */

const failedCovers = new Set<string>();

/**
 * Uniform 16:9 landscape cover. Tries screenshot, then icon, then a
 * gradient + monogram/kind-icon placeholder. Loading shows the placeholder
 * (skeleton) underneath; the image fades in. Never a broken-image glyph.
 */
export function CoverImage({
  resource,
  eager = false,
  className = "",
}: {
  resource: Resource;
  eager?: boolean;
  className?: string;
}) {
  const candidates = [resource.screenshots?.[0], resource.icon].filter(
    (src, index, list): src is string => Boolean(src) && list.indexOf(src) === index,
  );
  const [attempt, setAttempt] = useState(() =>
    Math.max(0, candidates.findIndex((src) => !failedCovers.has(src))),
  );
  const [loaded, setLoaded] = useState(false);
  const src = candidates[attempt];
  const exhausted = !src || failedCovers.has(src) && attempt >= candidates.length - 1 && !loaded;
  const KindIcon: LucideIcon = KIND_META[resource.kind]?.icon ?? Gamepad2;

  useEffect(() => {
    setAttempt(Math.max(0, candidates.findIndex((s) => !failedCovers.has(s))));
    setLoaded(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resource.source, resource.id]);

  return (
    <div className={`store-cover ${placeholderClass(resource.title)} ${className}`} aria-hidden="true">
      <span className="store-cover-placeholder">
        <KindIcon className="store-cover-kind" strokeWidth={1.4} />
        <span className="store-cover-monogram">{monogram(resource.title)}</span>
      </span>
      {src && !exhausted && (
        <img
          className={`store-cover-img${loaded ? " is-loaded" : ""}`}
          src={src}
          alt=""
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          onError={() => {
            failedCovers.add(src);
            setLoaded(false);
            setAttempt((value) => value + 1);
          }}
        />
      )}
    </div>
  );
}

/* ----------------------------------------------------------------- rating */

/**
 * Five-star rating with count. Source scales are honoured: ≤5 renders as
 * stars + value; >5 (e.g. Metacritic-style 96) fills stars proportionally
 * and shows the reported label, never an invented 5-star score.
 */
export function RatingStars({ resource, compactMode = false }: { resource: Resource; compactMode?: boolean }) {
  const rating = resource.rating;
  if (typeof rating !== "number" && !resource.ratingText && typeof resource.metacritic !== "number") {
    return null;
  }
  const fill =
    typeof rating === "number" ? Math.min(1, Math.max(0, rating <= 5 ? rating / 5 : rating / 100)) : 0;
  const label =
    typeof rating === "number" && rating <= 5
      ? rating.toFixed(1)
      : (resource.ratingText ?? (typeof rating === "number" ? String(rating) : null));
  return (
    <span
      className="rating"
      title={resource.ratingText ?? "Rating as reported by the source"}
      aria-label={`Rated ${label ?? ""}${resource.ratingCount ? ` from ${resource.ratingCount.toLocaleString()} ratings` : ""}`}
    >
      <span className="rating-stars" aria-hidden="true">
        <span className="rating-stars-row rating-stars-empty">
          {Array.from({ length: 5 }, (_, i) => (
            <Star key={i} size={12} fill="currentColor" strokeWidth={0} />
          ))}
        </span>
        <span className="rating-stars-row rating-stars-full" style={{ width: `${fill * 100}%` }}>
          {Array.from({ length: 5 }, (_, i) => (
            <Star key={i} size={12} fill="currentColor" strokeWidth={0} />
          ))}
        </span>
      </span>
      {label && <span className="rating-value">{label}</span>}
      {typeof resource.ratingCount === "number" && resource.ratingCount > 0 && (
        <span className="rating-count">({compact(resource.ratingCount)})</span>
      )}
      {!compactMode && typeof resource.metacritic === "number" && typeof rating === "number" && rating <= 5 && (
        <span className="rating-count">Metacritic {resource.metacritic}</span>
      )}
    </span>
  );
}

/* ------------------------------------------------------------ GET button */

/** Price / Free / discount pill shown next to the rating. */
export function PricePill({ resource, showCurrent = false }: { resource: Resource; showCurrent?: boolean }) {
  const raw = priceLabel(resource);
  // The GET pill already carries a paid price; the pill adds Free / was / -%.
  const label = showCurrent || raw === "Free" ? raw : null;
  const savings = savingsOf(resource);
  if (!label && !savings) return null;
  return (
    <span className="price-pills">
      {label && <span className={`price-pill${label === "Free" ? " is-free" : ""}`}>{label}</span>}
      {typeof resource.normalPrice === "number" &&
        typeof resource.price === "number" &&
        resource.normalPrice > resource.price && (
          <span className="price-was">${resource.normalPrice.toFixed(2)}</span>
        )}
      {savings !== null && savings > 0 && <span className="price-pill is-sale">-{savings}%</span>}
    </span>
  );
}

/**
 * GET-style pill: paid → price, known-free → GET, otherwise Open.
 * Links to the detail page, or externally when `external` is set
 * (official store / project page).
 */
export function GetButton({
  resource,
  external = false,
  solid = false,
}: {
  resource: Resource;
  external?: boolean;
  solid?: boolean;
}) {
  const label =
    typeof resource.price === "number" && resource.price > 0
      ? `$${resource.price.toFixed(2)}`
      : isFreeItem(resource) || resource.download || resource.install
        ? "GET"
        : "Open";
  const props = external
    ? { href: resource.url, target: "_blank", rel: "noreferrer" }
    : { href: href(detailPath(resource.source, resource.id)) };
  return (
    <a
      {...props}
      className={`get-btn${solid ? " get-btn-solid" : ""}`}
      aria-label={`${label === "GET" ? "Get" : label} ${cleanText(resource.title)}`}
    >
      {label}
    </a>
  );
}

/* ------------------------------------------------------------------ cards */

/**
 * Game card: uniform 16:9 cover, squircle icon, full wrapping title,
 * genre/developer subtitle, stars + price pill, GET + save.
 */
export function CoverCard({
  resource,
  external = false,
  showDesc = false,
  eager = false,
}: {
  resource: Resource;
  external?: boolean;
  showDesc?: boolean;
  eager?: boolean;
}) {
  const title = cleanText(resource.title);
  const linkProps = external
    ? { href: resource.url, target: "_blank", rel: "noreferrer" }
    : { href: href(detailPath(resource.source, resource.id)) };
  const savings = savingsOf(resource);
  return (
    <article className="store-card-cover">
      <div className="store-cover-wrap">
        <CoverImage resource={resource} eager={eager} />
        <span className="store-cover-source">{SOURCE_LABELS[resource.source as string] ?? resource.source}</span>
        {savings !== null && savings > 0 && <span className="store-cover-sale">-{savings}%</span>}
      </div>
      <div className="store-card-body">
        <div className="store-card-head">
          <AppIcon resource={resource} size={44} />
          <div className="store-card-text">
            <h3 className="store-title">
              <a {...linkProps}>{title}</a>
            </h3>
            <p className="store-subtitle">{subtitleOf(resource)}</p>
          </div>
        </div>
        {showDesc && <p className="store-desc">{cleanText(resource.story ?? resource.description)}</p>}
        <div className="store-card-foot">
          <span className="store-card-meta">
            <RatingStars resource={resource} compactMode />
            <PricePill resource={resource} />
          </span>
          <span className="store-card-actions">
            <GetButton resource={resource} external={external} />
            <SaveButton resource={resource} className="store-save" />
          </span>
        </div>
      </div>
    </article>
  );
}

/**
 * App row, App-Store chart style: squircle icon, full wrapping name,
 * subtitle, stars/price, GET pill + save. `card` wraps it in a surface
 * with description and platform chips (grid use); bare rows suit shelves.
 */
export function AppRow({
  resource,
  external = false,
  card = false,
  badge,
}: {
  resource: Resource;
  external?: boolean;
  card?: boolean;
  badge?: ReactNode;
}) {
  const title = cleanText(resource.title);
  const linkProps = external
    ? { href: resource.url, target: "_blank", rel: "noreferrer" }
    : { href: href(detailPath(resource.source, resource.id)) };
  const row = (
    <div className="app-row">
      <AppIcon resource={resource} size={56} />
      <div className="app-row-text">
        <h3 className="store-title">
          <a {...linkProps}>{title}</a>
        </h3>
        <p className="store-subtitle">{subtitleOf(resource)}</p>
        <span className="store-card-meta">
          <RatingStars resource={resource} compactMode />
          <PricePill resource={resource} />
          {badge}
        </span>
      </div>
      <span className="app-row-actions">
        <GetButton resource={resource} external={external} />
        <SaveButton resource={resource} className="store-save" />
      </span>
    </div>
  );
  if (!card) return <article className="app-row-article">{row}</article>;
  return (
    <article className="store-card-app">
      {row}
      <p className="store-desc">{cleanText(resource.description)}</p>
      {(resource.download || resource.install) && (
        <div className="price-row">
          {resource.download && (
            <a className="btn btn-sm" href={resource.download} target="_blank" rel="noreferrer">
              Direct download
            </a>
          )}
          {resource.install && (
            <code className="tag" title="Install command">
              {resource.install}
            </code>
          )}
        </div>
      )}
      <div className="platform-chips">
        <span className="platform-chip">{SOURCE_LABELS[resource.source as string] ?? resource.source}</span>
        {(resource.platforms ?? []).map((platform) => (
          <span className="platform-chip" key={platform}>
            {platform}
          </span>
        ))}
        {resource.license && <span className="platform-chip">{resource.license}</span>}
        {resource.version && <span className="platform-chip">v{resource.version}</span>}
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ shelf */

export function chunk<T>(list: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

/**
 * Horizontal scrolling shelf with section header + See All, scroll-snap,
 * peek of the next card, and desktop arrow buttons. Keyboard-scrollable;
 * RTL-aware (logical properties + direction-aware scroll buttons).
 */
export function Shelf({
  title,
  subtitle,
  seeAll,
  children,
  label,
}: {
  title: string;
  subtitle?: string;
  seeAll?: { href?: string; onClick?: () => void; label?: string };
  children: ReactNode;
  label?: string;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const update = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const pos = Math.abs(el.scrollLeft);
    setCanPrev(pos > 8);
    setCanNext(pos < max - 8);
  }, []);

  useEffect(() => {
    update();
    const el = scroller.current;
    if (!el) return;
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [update, children]);

  const scroll = (direction: 1 | -1) => {
    const el = scroller.current;
    if (!el) return;
    const rtl = getComputedStyle(el).direction === "rtl";
    const amount = Math.max(280, el.clientWidth * 0.8) * direction * (rtl ? -1 : 1);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: amount, behavior: reduced ? "auto" : "smooth" });
  };

  return (
    <section className="shelf" aria-label={label ?? title}>
      <div className="shelf-head">
        <div className="shelf-head-text">
          <h2 className="shelf-title">{title}</h2>
          {subtitle && <p className="shelf-subtitle">{subtitle}</p>}
        </div>
        <span className="shelf-head-actions">
          {(canPrev || canNext) && (
            <span className="shelf-arrows">
              <button
                type="button"
                className="shelf-arrow"
                aria-label={`Scroll ${title} back`}
                disabled={!canPrev}
                onClick={() => scroll(-1)}
              >
                <ChevronLeft size={18} className="rtl-flip" />
              </button>
              <button
                type="button"
                className="shelf-arrow"
                aria-label={`Scroll ${title} forward`}
                disabled={!canNext}
                onClick={() => scroll(1)}
              >
                <ChevronRight size={18} className="rtl-flip" />
              </button>
            </span>
          )}
          {seeAll &&
            (seeAll.href ? (
              <a className="shelf-see-all" href={seeAll.href}>
                {seeAll.label ?? "See All"}
              </a>
            ) : (
              <button type="button" className="shelf-see-all" onClick={seeAll.onClick}>
                {seeAll.label ?? "See All"}
              </button>
            ))}
        </span>
      </div>
      <div className="shelf-scroller" ref={scroller} onScroll={update} tabIndex={0} role="region" aria-label={label ?? title}>
        <div className="shelf-track">{children}</div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------- hero */

/** Featured hero card: full-bleed cover, scrim, title, rating, GET + save. */
export function FeaturedHero({
  resource,
  eyebrow = "Featured",
  external = false,
}: {
  resource: Resource;
  eyebrow?: string;
  external?: boolean;
}) {
  const title = cleanText(resource.title);
  const linkProps = external
    ? { href: resource.url, target: "_blank", rel: "noreferrer" }
    : { href: href(detailPath(resource.source, resource.id)) };
  return (
    <article className="store-hero">
      {resource.screenshots?.length ? (
        <CoverImage resource={resource} eager className="store-hero-cover" />
      ) : (
        /* Icon-only featured app: centred squircle over its gradient,
           never a stretched crop of a square icon. */
        <div className={`store-cover store-hero-cover ${placeholderClass(resource.title)}`} aria-hidden="true">
          <span className="store-cover-placeholder" />
          <span className="store-hero-icon">
            <AppIcon resource={resource} size={96} />
          </span>
        </div>
      )}
      <span className="store-hero-scrim" aria-hidden="true" />
      <div className="store-hero-content">
        <p className="store-hero-eyebrow">{eyebrow}</p>
        <h2 className="store-hero-title">
          <a {...linkProps}>{title}</a>
        </h2>
        <p className="store-hero-subtitle">{subtitleOf(resource)}</p>
        <div className="store-hero-foot">
          <span className="store-card-meta store-hero-meta">
            <RatingStars resource={resource} />
            <PricePill resource={resource} />
          </span>
          <span className="store-card-actions">
            <GetButton resource={resource} external={external} solid />
            <SaveButton resource={resource} className="store-save store-save-glass" />
          </span>
        </div>
      </div>
    </article>
  );
}

/* --------------------------------------------------------------- skeleton */

export function StoreSkeleton({ variant = "cover", count = 6 }: { variant?: "cover" | "app"; count?: number }) {
  return (
    <div className={variant === "cover" ? "store-grid" : "app-grid"} aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }, (_, i) => (
        <div className={`store-skeleton store-skeleton-${variant}`} key={i} aria-hidden="true">
          {variant === "cover" ? (
            <>
              <span className="skeleton-block skeleton-cover" />
              <span className="skeleton-row">
                <span className="skeleton-block skeleton-icon" />
                <span className="skeleton-lines">
                  <span className="skeleton-line skeleton-line-title" />
                  <span className="skeleton-line skeleton-line-mid" />
                </span>
              </span>
              <span className="skeleton-line skeleton-line-short" />
            </>
          ) : (
            <span className="skeleton-row">
              <span className="skeleton-block skeleton-icon-lg" />
              <span className="skeleton-lines">
                <span className="skeleton-line skeleton-line-title" />
                <span className="skeleton-line skeleton-line-mid" />
                <span className="skeleton-line skeleton-line-short" />
              </span>
              <span className="skeleton-block skeleton-pill" />
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

/** Incremental catalogue rendering: keeps hundreds of covers off the first paint. */
export function ShowMore({
  shown,
  total,
  onMore,
  noun = "items",
}: {
  shown: number;
  total: number;
  onMore: () => void;
  noun?: string;
}) {
  if (shown >= total) return null;
  return (
    <div className="show-more-row">
      <button type="button" className="btn" onClick={onMore}>
        Show more {noun} ({shown} of {total})
      </button>
    </div>
  );
}
