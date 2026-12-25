import { Boxes, ChevronDown, Info } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { EmptyState, ErrorState, LoadingGrid } from "../components/States";
import { ResourceGrid } from "../components/ResourceCard";
import { SearchField } from "../components/SearchField";
import { useData } from "../data/DataContext";
import { relativeTime } from "../lib/format";
import { useAsync, useDebounced, useSeo } from "../lib/hooks";
import { listHub, PIPELINE_FILTERS, type HubSort, type HubType } from "../lib/providers/huggingface";
import { href, type Route } from "../lib/router";
import { searchWithin, sortResources, type SortKey } from "../lib/search";

const TABS: { value: HubType; label: string; file: string }[] = [
  { value: "models", label: "Models", file: "huggingface-models.json" },
  { value: "datasets", label: "Datasets", file: "huggingface-datasets.json" },
  { value: "spaces", label: "Spaces", file: "huggingface-spaces.json" },
];

const SORTS: { value: HubSort; label: string }[] = [
  { value: "downloads", label: "Most downloaded" },
  { value: "likes", label: "Most liked" },
  { value: "lastModified", label: "Recently updated" },
  { value: "trending", label: "Trending candidates" },
];

const SNAPSHOT_SORT: Record<HubSort, SortKey> = {
  downloads: "downloads",
  likes: "likes",
  lastModified: "updated",
  trending: "likes",
  createdAt: "created",
};

export function HuggingFacePage({ route }: { route: Route }) {
  useSeo("Hugging Face Hub — OpenVault", "Browse Hugging Face models, datasets and Spaces with live download, like and update metrics.");
  const { files, loading: indexLoading } = useData();

  const [tab, setTab] = useState<HubType>("models");
  const [q, setQ] = useState(route.query.get("q") ?? "");
  const [sort, setSort] = useState<HubSort>("downloads");
  const [pipeline, setPipeline] = useState("");
  const [limit, setLimit] = useState(24);
  const [active, setActive] = useState(false);

  const debouncedQ = useDebounced(q, 600);
  useEffect(() => setLimit(24), [tab, sort, pipeline, debouncedQ]);

  const file = TABS.find((entry) => entry.value === tab)?.file ?? TABS[0].file;
  const snapshot = files[file]?.items ?? [];
  const generatedAt = files[file]?.generatedAt;

  const snapshotItems = useMemo(() => {
    const searched = searchWithin(snapshot, debouncedQ, 200).filter(
      (item) => !pipeline || item.pipeline === pipeline,
    );
    return sortResources(searched, SNAPSHOT_SORT[sort]);
  }, [snapshot, debouncedQ, pipeline, sort]);

  const live = useAsync(
    async (signal) => {
      if (!active) return [];
      return listHub(tab, {
        search: debouncedQ,
        sort,
        filter: tab === "models" ? pipeline || undefined : undefined,
        limit,
        signal,
      });
    },
    [active, tab, debouncedQ, sort, pipeline, limit],
  );

  const touch = <T,>(setter: (value: T) => void) => (value: T) => {
    setActive(true);
    setter(value);
  };

  const shown = active ? live.data ?? [] : snapshotItems.slice(0, 24);

  return (
    <div className="container page">
      <div className="stack gap-2" style={{ marginBottom: 20 }}>
        <div className="row">
          <h1 className="h1">Hugging Face Hub</h1>
          <span className="badge badge-huggingface">
            <Boxes /> Live API
          </span>
        </div>
        <p className="lede">
          Models, datasets and Spaces from the public Hub API. Downloads and likes are the numbers the Hub reports —
          never estimated. Private or gated resources may hide metadata, and missing fields are shown as unavailable.
        </p>
        {generatedAt && <p className="small faint">Snapshot collected {relativeTime(generatedAt)}</p>}
      </div>

      <div className="row" style={{ gap: 2, marginBottom: 20, borderBottom: "1px solid var(--border)" }}>
        {TABS.map((entry) => (
          <button
            key={entry.value}
            onClick={() => {
              setTab(entry.value);
              setPipeline("");
            }}
            aria-pressed={tab === entry.value}
            className="nav-link"
            style={
              tab === entry.value
                ? { borderRadius: 0, borderBottom: "2px solid var(--text)", background: "transparent", fontWeight: 500 }
                : { borderRadius: 0, background: "transparent" }
            }
          >
            {entry.label}
          </button>
        ))}
      </div>

      <div className="toolbar">
        <SearchField
          value={q}
          onChange={touch(setQ)}
          placeholder={`Search ${tab}…`}

          busy={live.loading && active}
        />
        <div className="spacer" />
        <select className="select" value={sort} onChange={(event) => touch(setSort)(event.target.value as HubSort)} aria-label="Sort">
          {SORTS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {tab === "models" && (
          <select className="select" value={pipeline} onChange={(event) => touch(setPipeline)(event.target.value)} aria-label="Pipeline">
            <option value="">All pipelines</option>
            {PIPELINE_FILTERS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        )}
        {active && (
          <button className="btn btn-sm" onClick={() => setActive(false)}>
            Reset
          </button>
        )}
      </div>

      {!active && (
        <div className="notice" style={{ marginBottom: 18 }}>
          <Info size={14} />
          <span>
            Showing the latest committed snapshot. Search or change a filter to query the Hub live.
            {sort === "trending" && " Snapshot results are ordered by likes; live results use the Hub's trending score."}
          </span>
        </div>
      )}

      <h2 className="sr-only">Hub resources</h2>
      {active && live.error ? (
        <div className="stack gap-5">
          <ErrorState message={live.error} onRetry={live.reload} />
          <div>
            <div className="section-head" style={{ marginBottom: 12 }}>
              <h2 className="h3">Cached snapshot fallback</h2>
            </div>
            {indexLoading ? <LoadingGrid /> : <ResourceGrid items={snapshotItems.slice(0, 12)} />}
          </div>
        </div>
      ) : active && live.loading && shown.length === 0 ? (
        <LoadingGrid count={9} />
      ) : shown.length ? (
        <>
          <ResourceGrid items={shown} />
          {active && (
            <div className="row" style={{ justifyContent: "center", marginTop: 26 }}>
              <button className="btn btn-sm" onClick={() => setLimit((value) => value + 24)} disabled={live.loading}>
                <ChevronDown size={14} /> Load more
              </button>
              {live.loading && <span className="spinner" aria-label="Loading" />}
            </div>
          )}
        </>
      ) : (
        <EmptyState
          title="No Hub resources matched"
          message="Try a different search term or clear the pipeline filter."
          action={
            <button
              className="btn btn-sm"
              onClick={() => {
                setQ("");
                setPipeline("");
              }}
            >
              Clear filters
            </button>
          }
        />
      )}

      <div className="row small muted" style={{ marginTop: 28 }}>
        Full catalogue on the Hub:{" "}
        <a href={`https://huggingface.co/${tab}`} target="_blank" rel="noopener noreferrer">
          huggingface.co/{tab}
        </a>
        {" · "}
        <a href={href("/search")}>search across sources</a>
      </div>
    </div>
  );
}
