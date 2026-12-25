import { useState } from "react";
import type { Resource } from "../lib/types";

function monogram(title: string): string {
  const words = title.replace(/[^\p{L}\p{N} ]/gu, " ").trim().split(/\s+/);
  return words.slice(0, 2).map((word) => word[0]?.toUpperCase() ?? "").join("") || "?";
}

const failed = new Set<string>();

/**
 * App icon: the source-published icon when there is one, else the GitHub
 * owner avatar, else a monogram. Decorative; the title is always rendered.
 */
export function AppIcon({ resource, size = 44 }: { resource: Resource; size?: number }) {
  const owner = resource.repo?.split("/")[0];
  const src =
    resource.icon ??
    (owner ? `https://github.com/${owner}.png?size=${Math.max(96, size * 2)}` : null);
  const [broken, setBroken] = useState(() => Boolean(src && (failed.has(src) || !src)));
  const style = { width: size, height: size, borderRadius: Math.round(size * 0.27) };

  if (!src || broken) {
    return (
      <span className="app-icon-fallback" style={style} aria-hidden="true">
        {monogram(resource.title)}
      </span>
    );
  }

  return (
    <img
      className="app-icon"
      style={style}
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => {
        failed.add(src);
        setBroken(true);
      }}
    />
  );
}
