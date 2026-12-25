import { useEffect, useState } from "react";

/** Hash routing: works on GitHub Pages with no 404 rewrite rules. */
export function currentPath(): string {
  const raw = window.location.hash.replace(/^#/, "");
  return raw.startsWith("/") ? raw : "/" + raw;
}

export interface Route {
  path: string;
  segments: string[];
  query: URLSearchParams;
}

export function parseRoute(): Route {
  const full = currentPath();
  const [pathname, search = ""] = full.split("?");
  const path = pathname.replace(/\/+$/, "") || "/";
  return {
    path,
    segments: path.split("/").filter(Boolean).map(decodeURIComponent),
    query: new URLSearchParams(search),
  };
}

export function useRoute(): Route {
  const [route, setRoute] = useState(parseRoute);
  useEffect(() => {
    const onChange = () => setRoute(parseRoute());
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return route;
}

export function navigate(to: string, options: { replace?: boolean } = {}) {
  const target = "#" + (to.startsWith("/") ? to : "/" + to);
  if (options.replace) {
    history.replaceState(null, "", target);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  } else if (window.location.hash !== target) {
    window.location.hash = target;
  }
  window.scrollTo({ top: 0 });
}

export function href(to: string): string {
  return "#" + (to.startsWith("/") ? to : "/" + to);
}

export function detailPath(source: string, id: string): string {
  return `/r/${source}/${encodeURIComponent(id)}`;
}
