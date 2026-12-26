import { ArrowRight, Layers, Search as SearchIcon, Sparkles, X } from "lucide-react";
import { FilterBar } from "../components/FilterBar";
import { useEffect, useMemo, useState } from "react";
import { categories } from "../data/categories";
import { useData } from "../data/DataContext";
import { EmptyState, ErrorState, LoadingGrid } from "../components/States";
import { isFreeResource, isOnSale, ResourceGrid } from "../components/ResourceCard";
import { useAsync, useDebounced, useSeo } from "../lib/hooks";
import { searchRepos } from "../lib/providers/github";
import { listHub } from "../lib/providers/huggingface";
import { href, navigate, type Route } from "../lib/router";
import { filterResources, searchLocal, sortResources, topTags, type SortKey } from "../lib/search";
import type { Platform, Resource, Source } from "../lib/types";

const SOURCE_OPTIONS: { value: string; label: string }[] = [
  { value: "all", label: "All sources" },
  { value: "github", label: "GitHub" },
  { value: "huggingface", label: "Hugging Face" },
  { value: "curated", label: "Curated" },
  { value: "flathub", label: "Flathub" },
  { value: "fdroid", label: "F-Droid" },
  { value: "itch", label: "itch.io" },
  { value: "freetogame", label: "FreeToGame" },
  { value: "cheapshark", label: "Deals" },
  { value: "winget", label: "winget" },
  { value: "homebrew", label: "Homebrew" },
];

const PLATFORM_OPTIONS = [
  { value: "all", label: "All platforms" },
  { value: "windows", label: "Windows" },
  { value: "macos", label: "macOS" },
  { value: "linux", label: "Linux" },
  { value: "android", label: "Android" },
  { value: "ios", label: "iOS" },
  { value: "web", label: "Web" },
  { value: "self-hosted", label: "Self-hosted" },
] as const;

type PriceFilter = "all" | "free" | "sale";

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "relevance", label: "Best match" },
  { value: "stars", label: "Most stars" },
  { value: "downloads", label: "Most downloads" },
  { value: "likes", label: "Most liked" },
  { value: "updated", label: "Recently updated" },
  { value: "name", label: "Name (A–Z)" },
];

const STARTERS = ["llm agents", "awesome lists", "rust cli", "text generation", "malware analysis", "dotfiles"];

export function SearchPage({ route }: { route: Route }) {
  const { items, loading: indexLoading } = useData();
  const initial = route.query.get("q") ?? "";
  const [query, setQuery] = useState(initial);
  const [source, setSource] = useState<string>("all");
  const [platform, setPlatform] = useState<string>("all");
  const [price, setPrice] = useState<PriceFilter>("all");
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState<SortKey>("relevance");
  const [tag, setTag] = useState<string | null>(null);
  const [live, setLive] = useState(true);

  useSeo(query ? `“${query}” — OpenVault search` : "Search — OpenVault", "Search GitHub repositories, Hugging Face models, prompts and tools in one place.");

  useEffect(() => {
    setQuery(route.query.get("q") ?? "");
  }, [route.query]);

  const debounced = useDebounced(query, 350);
  const trimmed = debounced.trim();
  const sourceKey = source;

  const local = useMemo(() => {
    if (!trimmed) return [];
    const base = searchLocal(trimmed, 300);
    const filtered = filterResources(base, {
      // String comparison at runtime; cast until lib/types.ts lists every source.
      sources: source === "all" ? undefined : [source as Source],
      tags: tag ? [tag] : undefined,
    }).filter(
      (item) =>
        (category === "all" || item.category === category) &&
        (platform === "all" || Boolean(item.platforms?.includes(platform as Platform))) &&
        (price === "all" || (price === "free" ? isFreeResource(item) : isOnSale(item))),
    );
    return sortResources(filtered, sort);
  }, [trimmed, source, category, sort, tag, items, platform, price]);

  const remoteSources = (source === "all" ? ["github", "huggingface"] : [source]).filter(
    (value) => value === "github" || value === "huggingface",
  ) as ("github" | "huggingface")[];

  const remote = useAsync(
    async (signal) => {
      if (!live || trimmed.length < 3 || remoteSources.length === 0) {
        return { items: [] as Resource[], errors: [] as string[] };
      }
      const jobs: Promise<Resource[]>[] = [];
      if (remoteSources.includes("github")) {
        jobs.push(searchRepos({ text: trimmed, sort: "stars", perPage: 10, signal }).then((result) => result.items));
      }
      if (remoteSources.includes("huggingface")) {
        for (const type of ["models", "datasets", "spaces"] as const) {
          jobs.push(listHub(type, { search: trimmed, limit: 8, signal }));
        }
      }
      const settled = await Promise.allSettled(jobs);
      const merged: Resource[] = [];
      const seen = new Set<string>();
      const errors: string[] = [];
      for (const result of settled) {
        if (result.status === "fulfilled") {
          for (const item of result.value) {
            const key = `${item.source}:${item.id}`;
            if (seen.has(key)) continue;
            seen.add(key);
            merged.push(item);
          }
        } else {
          errors.push((result.reason as Error)?.message ?? "Request failed");
        }
      }
      return { items: merged, errors: [...new Set(errors)] };
    },
    [trimmed, sourceKey, live],
  );

  const localKeys = useMemo(() => new Set(local.map((item) => `${item.source}:${item.id}`)), [local]);
  const liveItems = (remote.data?.items ?? []).filter((item) => !localKeys.has(`${item.source}:${item.id}`));
  const suggestions = useMemo(() => topTags(local, 8), [local]);

  const submit = () => {
    if (query.trim()) navigate(`/search?q=${encodeURIComponent(query.trim())}`, { replace: true });
  };

  return (
    <div className="container page">
      <div className="stack gap-2" style={{ marginBottom: 22 }}>
        <h1 className="h1">Search</h1>
        <p className="lede">Fuzzy search over the local index, plus live GitHub and Hugging Face queries.</p>
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        style={{ marginBottom: 16 }}
      >
        <div className="hero-search">
          <SearchIcon size={18} aria-hidden="true" />
          <input
            value={query}
            autoFocus
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search repositories, models, datasets, Spaces, prompts…"
            aria-label="Search query"
          />
          {query && (
            <button type="button" className="icon-btn" onClick={() => setQuery("")} aria-label="Clear">
              <X size={15} />
            </button>
          )}
          <button className="btn btn-primary" type="submit">
            Search
          </button>
        </div>
      </form>

      <FilterBar>
        <div className="row">
          {SOURCE_OPTIONS.map((option) => (
            <button
              key={option.value}
              className="chip notranslate"
              translate="no"
              aria-pressed={source === option.value}
              onClick={() => setSource(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
        <div className="spacer" />
        <select className="select" value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Category">
          <option value="all">All categories</option>
          {categories.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {entry.title}
            </option>
          ))}
        </select>
        <select className="select notranslate" translate="no" value={platform} onChange={(event) => setPlatform(event.target.value)} aria-label="Platform">
          {PLATFORM_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <select className="select" value={price} onChange={(event) => setPrice(event.target.value as PriceFilter)} aria-label="Price filter">
          <option value="all">All prices</option>
          <option value="free">Free</option>
          <option value="sale">On sale</option>
        </select>
        <select className="select" value={sort} onChange={(event) => setSort(event.target.value as SortKey)} aria-label="Sort">
          {SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <button
          className="chip"
          aria-pressed={live}
          onClick={() => setLive((value) => !value)}
          title="Live requests to the GitHub and Hugging Face APIs, cached per session"
        >
          <Sparkles size={13} /> Live results
        </button>
      </FilterBar>

      {tag && (
        <div className="active-filters">
          <button className="chip" aria-pressed="true" onClick={() => setTag(null)}>
            {tag} <X size={12} />
          </button>
        </div>
      )}

      {!trimmed ? (
        <div className="stack gap-5">
          <div>
            <p className="eyebrow" style={{ marginBottom: 10 }}>
              Start with
            </p>
            <div className="row">
              {STARTERS.map((starter) => (
                <button key={starter} className="chip" onClick={() => setQuery(starter)}>
                  {starter}
                </button>
              ))}
            </div>
          </div>
          <div className="grid-2">
            <a className="category-tile" href={href("/github")}>
              <span className="category-tile-name">GitHub repository search</span>
              <span className="category-tile-meta">Language, license, topic and star filters</span>
            </a>
            <a className="category-tile" href={href("/huggingface")}>
              <span className="category-tile-name">Hugging Face Hub</span>
              <span className="category-tile-meta">Models, datasets and Spaces</span>
            </a>
            <a className="category-tile" href={href("/collections")}>
              <span className="category-tile-name">Collections</span>
              <span className="category-tile-meta">Editorial filters over the catalog, plus your own</span>
            </a>
            <a className="category-tile" href={href("/sources")}>
              <span className="category-tile-name">Data sources</span>
              <span className="category-tile-meta">Method, limits and attribution for every source</span>
            </a>
          </div>
        </div>
      ) : (
        <div className="stack gap-6">
          <div>
            <div className="section-head" style={{ marginBottom: 12 }}>
              <div className="row">
                <h2 className="h3">In the OpenVault index</h2>
                <span className="badge">{local.length}</span>
              </div>
              <span className="small muted">Fuzzy match on title, description and tags</span>
            </div>
            {indexLoading ? (
              <LoadingGrid />
            ) : local.length ? (
              <ResourceGrid items={local} />
            ) : (
              <EmptyState
                title="No indexed match"
                message={
                  live
                    ? "Nothing in the local snapshot. Live results are loading below — or try a broader term."
                    : "Turn on live results to query GitHub and Hugging Face directly."
                }
              />
            )}
          </div>

          {suggestions.length > 0 && !tag && (
            <div className="row">
              <span className="filter-label">Narrow by tag</span>
              {suggestions.map(({ tag: entry, count }) => (
                <button key={entry} className="chip" onClick={() => setTag(entry)}>
                  {entry} <span className="faint">{count}</span>
                </button>
              ))}
            </div>
          )}

          {live && trimmed.length >= 3 && remoteSources.length > 0 && (platform !== "all" || price !== "all") && (
            <div className="notice">
              <Sparkles size={14} />
              <span>
                Live GitHub and Hugging Face results carry no platform or price metadata, so they are hidden
                while those filters are on. Clear them to see live results again.
              </span>
            </div>
          )}

          {live && trimmed.length >= 3 && remoteSources.length > 0 && platform === "all" && price === "all" && (
            <div>
              <div className="section-head" style={{ marginBottom: 12 }}>
                <div className="row">
                  <h2 className="h3">Live results</h2>
                  <span className="badge">GitHub · Hugging Face</span>
                  {remote.loading && <span className="spinner" role="status" aria-label="Loading live results" />}
                </div>
                <span className="small muted">Cached for 5–10 minutes per query</span>
              </div>

              {remote.error && <ErrorState message={remote.error} onRetry={remote.reload} />}

              {!remote.error && remote.loading && liveItems.length === 0 && <LoadingGrid count={4} />}

              {liveItems.length > 0 && <ResourceGrid items={liveItems} />}

              {!remote.loading && !remote.error && liveItems.length === 0 && remote.data?.errors.length === 0 && (
                <EmptyState title="No live results" message="The upstream search returned nothing for this query." />
              )}

              {remote.data?.errors.map((message) => (
                <div className="notice notice-amber" key={message} style={{ marginTop: 10 }}>
                  <Layers size={14} />
                  <span>{message}</span>
                </div>
              ))}
            </div>
          )}

          {!live && (
            <div className="notice">
              <Sparkles size={14} />
              <span>
                Live results are off. Only the committed JSON snapshots are searched.{" "}
                <button className="small" style={{ textDecoration: "underline" }} onClick={() => setLive(true)}>
                  Turn live results back on
                </button>
              </span>
            </div>
          )}

          <div className="row small muted">
            Looking for more depth?{" "}
            <a className="row" href={href(`/github?q=${encodeURIComponent(trimmed)}`)}>
              GitHub filters <ArrowRight size={12} />
            </a>
            <a className="row" href={href(`/huggingface?q=${encodeURIComponent(trimmed)}`)}>
              Hugging Face filters <ArrowRight size={12} />
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
