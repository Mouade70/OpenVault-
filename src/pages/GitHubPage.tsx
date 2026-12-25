import { ChevronLeft, ChevronRight, Compass, Github, Search, Star } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { EmptyState, ErrorState, LoadingGrid } from "../components/States";
import { ResourceGrid } from "../components/ResourceCard";
import { SearchField } from "../components/SearchField";
import { useData } from "../data/DataContext";
import { compact } from "../lib/format";
import { useAsync, useDebounced, useSeo } from "../lib/hooks";
import { LANGUAGES, LICENSES, searchRepos, type RepoSort } from "../lib/providers/github";
import { href, type Route } from "../lib/router";
import { sortResources } from "../lib/search";

const PER_PAGE = 24;
const MAX_PAGE = 33; // GitHub caps repository search at 1000 results.

const SORTS: { value: RepoSort; label: string }[] = [
  { value: "stars", label: "Most stars" },
  { value: "updated", label: "Recently updated" },
  { value: "new", label: "Recently created" },
  { value: "forks", label: "Most forks" },
];

const STAR_OPTIONS = [0, 100, 1000, 5000, 10000, 50000];

export function GitHubPage({ route }: { route: Route }) {
  useSeo("GitHub repositories — OpenVault", "Search GitHub repositories by language, license, topic and minimum stars, with live results and a rate-limit fallback.");
  const { items, loading: indexLoading } = useData();

  const [q, setQ] = useState(route.query.get("q") ?? "");
  const [language, setLanguage] = useState("");
  const [license, setLicense] = useState("");
  const [topic, setTopic] = useState("");
  const [minStars, setMinStars] = useState(0);
  const [sort, setSort] = useState<RepoSort>("stars");
  const [page, setPage] = useState(1);
  const [active, setActive] = useState(false);

  const debouncedQ = useDebounced(q, 600);
  const debouncedTopic = useDebounced(topic, 600);

  useEffect(() => setPage(1), [debouncedQ, debouncedTopic, language, license, minStars, sort]);

  const snapshot = useMemo(
    () => sortResources(items.filter((item) => item.source === "github"), "stars"),
    [items],
  );

  const live = useAsync(
    async (signal) => {
      if (!active) return { items: [], total: 0 };
      return searchRepos({
        text: debouncedQ,
        topic: debouncedTopic,
        language,
        license,
        minStars,
        sort,
        page,
        perPage: PER_PAGE,
        signal,
      });
    },
    [active, debouncedQ, debouncedTopic, language, license, minStars, sort, page],
  );

  const touch = <T,>(setter: (value: T) => void) => (value: T) => {
    setActive(true);
    setter(value);
  };

  const totalPages = Math.min(Math.max(Math.ceil((live.data?.total ?? 0) / PER_PAGE), 1), MAX_PAGE);
  const showing = active ? live.data?.items ?? [] : snapshot.slice(0, 12);

  return (
    <div className="container page">
      <div className="stack gap-2" style={{ marginBottom: 22 }}>
        <div className="row">
          <h1 className="h1">GitHub repositories</h1>
          <span className="badge badge-github">
            <Github /> Live API
          </span>
        </div>
        <p className="lede">
          Query the GitHub REST API directly from your browser. Unauthenticated search allows about 10 requests per
          minute — results are cached per query, and the committed snapshot stays available when the limit is hit.
        </p>
      </div>

      <div className="toolbar">
        <SearchField
          value={q}
          onChange={touch(setQ)}
          placeholder="Search repositories (e.g. vector database)…"

          busy={live.loading && active}
        />
        <div className="spacer" />
        <select className="select" value={sort} onChange={(event) => touch(setSort)(event.target.value as RepoSort)} aria-label="Sort">
          {SORTS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <select className="select" value={minStars} onChange={(event) => touch(setMinStars)(Number(event.target.value))} aria-label="Minimum stars">
          {STAR_OPTIONS.map((value) => (
            <option key={value} value={value}>
              {value === 0 ? "Any stars" : `${compact(value)}+ stars`}
            </option>
          ))}
        </select>
      </div>

      <div className="row" style={{ marginBottom: 20 }}>
        <select
          className="select"
          value={language}
          onChange={(event) => touch(setLanguage)(event.target.value)}
          aria-label="Language"
        >
          <option value="">Any language</option>
          {LANGUAGES.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
        <select
          className="select"
          value={license}
          onChange={(event) => touch(setLicense)(event.target.value)}
          aria-label="License"
        >
          <option value="">Any license</option>
          {LICENSES.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
        <div className="field" style={{ maxWidth: 240, height: 34 }}>
          <Search size={13} />
          <input
            value={topic}
            onChange={(event) => touch(setTopic)(event.target.value)}
            placeholder="Topic (e.g. llm)"
            aria-label="Topic"
            style={{ fontSize: 13 }}
          />
        </div>
        {(language || license || topic || minStars > 0) && (
          <button
            className="btn btn-sm"
            onClick={() => {
              setLanguage("");
              setLicense("");
              setTopic("");
              setMinStars(0);
            }}
          >
            Reset filters
          </button>
        )}
        <div className="spacer" />
        {active && live.data && !live.error && (
          <span className="small faint mono">
            {compact(live.data.total)} results · page {page} of {totalPages}
          </span>
        )}
      </div>

      {!active && (
        <div className="notice" style={{ marginBottom: 18 }}>
          <Compass size={14} />
          <span>
            Showing the most-starred repositories from the committed snapshot. Type or change a filter to query
            GitHub live.
          </span>
        </div>
      )}

      <h2 className="sr-only">Repository results</h2>
      {active && live.error ? (
        <div className="stack gap-5">
          <ErrorState message={live.error} onRetry={live.reload} />
          <div>
            <div className="section-head" style={{ marginBottom: 12 }}>
              <div className="row">
                <h2 className="h3">Cached snapshot fallback</h2>
                <span className="badge">{snapshot.length}</span>
              </div>
              <span className="small muted">Top repositories from the last successful collection</span>
            </div>
            {indexLoading ? <LoadingGrid /> : <ResourceGrid items={snapshot.slice(0, 12)} />}
          </div>
        </div>
      ) : active && live.loading && showing.length === 0 ? (
        <LoadingGrid count={9} />
      ) : showing.length ? (
        <>
          <ResourceGrid items={showing} />
          {active && (
            <div className="row" style={{ justifyContent: "center", marginTop: 26 }}>
              <button className="btn btn-sm" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>
                <ChevronLeft size={14} /> Previous
              </button>
              <span className="small muted mono">
                {page} / {totalPages}
              </span>
              <button
                className="btn btn-sm"
                disabled={page >= totalPages}
                onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
              >
                Next <ChevronRight size={14} />
              </button>
            </div>
          )}
        </>
      ) : (
        <EmptyState
          title="No repositories matched"
          message="Try removing a filter, lowering the star minimum, or searching a broader topic."
          action={
            <button
              className="btn btn-sm"
              onClick={() => {
                setLanguage("");
                setLicense("");
                setTopic("");
                setMinStars(0);
              }}
            >
              <Star size={13} /> Reset filters
            </button>
          }
        />
      )}

      <div className="row small muted" style={{ marginTop: 28 }}>
        Also available: <a href={href("/search")}>unified search</a> · <a href={href("/trending")}>trending</a> ·{" "}
        <a href="https://github.com/search" target="_blank" rel="noopener noreferrer">
          github.com/search
        </a>
      </div>
    </div>
  );
}
