import { useEffect, useState } from "react";
import type { Resource } from "../lib/types";

/** Two-letter monogram from a title, for imageless placeholders. */
export function monogram(title: string): string {
  const words = title.replace(/[^\p{L}\p{N} ]/gu, " ").trim().split(/\s+/).filter(Boolean);
  return words.slice(0, 2).map((word) => word[0]?.toUpperCase() ?? "").join("") || "?";
}

/**
 * Deterministic placeholder palette (blue / teal / green / amber / rose /
 * slate — never purple). Same title always gets the same gradient, so a
 * missing icon still looks like a designed app icon, not a broken image.
 */
export function placeholderClass(title: string): string {
  let hash = 0;
  for (let i = 0; i < title.length; i += 1) hash = (hash * 31 + title.charCodeAt(i)) >>> 0;
  return `ph-${hash % 6}`;
}

const failed = new Set<string>();

/**
 * Squircle app icon: the source-published icon (`item.icon`) when there is
 * one, else the GitHub owner avatar, else a gradient + monogram placeholder.
 * A failed load falls back to the placeholder instead of a broken glyph.
 * Decorative; the title is always rendered next to it.
 */
export function AppIcon({ resource, size = 56 }: { resource: Resource; size?: number }) {
  const owner = resource.repo?.split("/")[0];
  const src =
    resource.icon ??
    (owner ? `https://github.com/${owner}.png?size=${Math.max(96, size * 2)}` : null);
  const [broken, setBroken] = useState(() => Boolean(src && failed.has(src)));
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setBroken(Boolean(src && failed.has(src)));
    setLoaded(false);
  }, [src]);

  const style = {
    width: size,
    height: size,
    borderRadius: Math.round(size * 0.225),
    fontSize: Math.round(size * 0.36),
  };

  if (!src || broken) {
    return (
      <span
        className={`app-icon-fallback ${placeholderClass(resource.title)}`}
        style={style}
        aria-hidden="true"
      >
        {monogram(resource.title)}
      </span>
    );
  }

  return (
    <span className="app-icon-wrap" style={style} aria-hidden="true">
      {!loaded && (
        <span className={`app-icon-fallback app-icon-loading ${placeholderClass(resource.title)}`}>
          {monogram(resource.title)}
        </span>
      )}
      <img
        className={`app-icon${loaded ? " is-loaded" : ""}`}
        style={style}
        src={src}
        alt=""
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={() => {
          failed.add(src);
          setBroken(true);
        }}
      />
    </span>
  );
}
