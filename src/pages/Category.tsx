import { ArrowUpRight, Clock, Github, Layers, ShieldAlert, X } from "lucide-react";
import { useMemo, useState } from "react";
import { EmptyState, ErrorState, LoadingGrid } from "../components/States";
import { ResourceGrid } from "../components/ResourceCard";
import { SearchField } from "../components/SearchField";
import type { Category } from "../data/categories";
import { useData } from "../data/DataContext";
import { relativeTime } from "../lib/format";
import { useSeo } from "../lib/hooks";
import { href } from "../lib/router";
import { searchWithin, sortResources, topTags, type SortKey } from "../lib/search";

const SORTS: { value: SortKey; label: string }[] = [
  { value: "relevance", label: "Best match" },
  { value: "stars", label: "Most stars" },
  { value: "downloads", label: "Most downloads" },
  { value: "likes", label: "Most liked" },
  { value: "updated", label: "Recently updated" },
  { value: "name", label: "Name (A–Z)" },
];

export function CategoryPage({ category }: { category: Category }) {
  const { items, loading, error, reload, files } = useData();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("stars");
  const [tag, setTag] = useState<string | null>(null);

  useSeo(`${category.title} — OpenVault`, category.blurb);

  const subset = useMemo(
    () => items.filter((item) => item.category === category.id),
    [items, category.id],
  );

  const results = useMemo(() => {
    const matched = searchWithin(subset, query, 200);
    const tagged = tag ? matched.filter((item) => item.tags.includes(tag)) : matched;
    return sortResources(tagged, sort);
  }, [subset, query, tag, sort]);

  const tags = useMemo(() => topTags(subset, 12), [subset]);
  const snapshot = category.file ? files[category.file] : undefined;
  const latest = useMemo(
    () => subset.reduce((max, item) => ((item.updated ?? "") > max ? item.updated ?? max : max), ""),
    [subset],
  );

  return (
    <div className="container page">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <a href={href("/")}>Home</a> /<a href={href("/explore")}>Explore</a> /<span>{category.title}</span>
      </nav>

      <div className="stack gap-2" style={{ marginBottom: 26 }}>
        <div className="row">
          <h1 className="h1">{category.title}</h1>
          <span className="badge">{loading ? "…" : subset.length} resources</span>
        </div>
        <p className="lede">{category.blurb}</p>
        <p className="small faint">
          <Clock size={12} style={{ display: "inline", marginRight: 4, verticalAlign: -1 }} />
          {snapshot && snapshot.items.length
            ? `Snapshot collected ${relativeTime(snapshot.generatedAt)} · latest upstream change ${relativeTime(latest)}`
            : "Snapshot pending — run the collector workflow to populate this category."}
          {snapshot?.source === "github-rest-api" && (
            <>
              {" · "}
              <Github size={12} style={{ display: "inline", verticalAlign: -1 }} /> GitHub REST API
            </>
          )}
        </p>
      </div>

      {category.id === "hacking" && (
        <div className="notice" style={{ marginBottom: 22 }}>
          <ShieldAlert size={15} />
          <div>
            <strong style={{ color: "var(--text)" }}>Responsible use.</strong> These projects are indexed for defensive
            security, authorized penetration testing, education and vulnerability research. Test only systems you own
            or have written permission to assess. OpenVault never executes downloaded code.
          </div>
        </div>
      )}

      <div className="toolbar">
        <SearchField
          value={query}
          onChange={setQuery}
          placeholder={`Search ${category.title.toLowerCase()}…`}

        />
        <div className="spacer" />
        <select
          className="select"
          value={sort}
          onChange={(event) => setSort(event.target.value as SortKey)}
          aria-label="Sort"
        >
          {SORTS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <span className="small faint mono">{results.length} shown</span>
      </div>

      {tag && (
        <div className="active-filters">
          <button className="chip" aria-pressed="true" onClick={() => setTag(null)}>
            {tag} <X size={12} />
          </button>
        </div>
      )}

      {tags.length > 0 && (
        <div className="row" style={{ marginBottom: 18 }}>
          <span className="filter-label">Tags</span>
          {tags.map(({ tag: entry, count }) => (
            <button key={entry} className="chip" onClick={() => setTag(entry)}>
              {entry} <span className="faint">{count}</span>
            </button>
          ))}
        </div>
      )}

      <h2 className="sr-only">Matching resources</h2>
      {error ? (
        <ErrorState message={error} onRetry={reload} />      ) : loading ? (
        <LoadingGrid />
      ) : results.length ? (
        <ResourceGrid items={results} />
      ) : (
        <EmptyState
          title={`No ${category.title.toLowerCase()} match “${query}”`}
          message="Try a shorter term, clear the tag filter, or search across every category."
          action={
            <a className="btn btn-sm" href={href(`/search?q=${encodeURIComponent(query)}`)}>
              <Layers size={13} /> Search all categories
            </a>
          }
        />
      )}

      <div className="row small muted" style={{ marginTop: 28 }}>
        <ArrowUpRight size={13} />
        Every card links to the original source. Metrics are snapshots, not live counters.
      </div>
    </div>
  );
}
