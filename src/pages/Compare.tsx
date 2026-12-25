import { GitCompare, Plus, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { AppIcon } from "../components/AppIcon";
import { EmptyState } from "../components/States";
import { SourceBadge } from "../components/ResourceCard";
import { useData } from "../data/DataContext";
import { categoryById } from "../data/categories";
import { useI18n } from "../i18n";
import { compact, hostOf } from "../lib/format";
import { useSeo } from "../lib/hooks";
import { detailPath, href, navigate, useRoute } from "../lib/router";
import { searchWithin } from "../lib/search";
import { resourceKey } from "../lib/store";
import type { Resource } from "../lib/types";

type Row = { label: string; value: (item: Resource) => string };

const ROWS: Row[] = [
  { label: "Source", value: (item) => (item.source === "huggingface" ? "Hugging Face" : item.source === "github" ? "GitHub" : "Curated") },
  { label: "Kind", value: (item) => item.kind },
  { label: "Category", value: (item) => categoryById[item.category]?.title ?? item.category },
  { label: "Owner", value: (item) => item.owner ?? "—" },
  { label: "License", value: (item) => item.license ?? "—" },
  { label: "Platforms", value: (item) => item.platforms?.join(", ") ?? "—" },
  { label: "Stars", value: (item) => (typeof item.stars === "number" ? compact(item.stars) : "—") },
  { label: "Forks", value: (item) => (typeof item.forks === "number" ? compact(item.forks) : "—") },
  { label: "Downloads", value: (item) => (typeof item.downloads === "number" ? compact(item.downloads) : "—") },
  { label: "Likes", value: (item) => (typeof item.likes === "number" ? compact(item.likes) : "—") },
  { label: "Language", value: (item) => item.language ?? "—" },
  { label: "Host", value: (item) => hostOf(item.url) || "—" },
];

export function ComparePage() {
  useSeo(
    "Compare — OpenVault",
    "Compare two or three resources side by side using only the metadata that was actually collected. Missing values are shown as missing, never invented.",
  );
  const { items } = useData();
  const { t } = useI18n();
  const route = useRoute();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const ids = useMemo(() => {
    const raw = route.query.get("ids") ?? "";
    return raw.split(",").map((entry) => entry.trim()).filter(Boolean).slice(0, 3);
  }, [route.query]);

  const selected = ids
    .map((key) => items.find((item) => resourceKey(item) === key))
    .filter((item): item is Resource => Boolean(item));

  const setIds = (next: string[]) => {
    navigate(next.length ? `/compare?ids=${next.map(encodeURIComponent).join(",")}` : "/compare", { replace: true });
  };

  const results = query.trim() ? searchWithin(items, query, 8) : [];

  const add = (item: Resource) => {
    const key = resourceKey(item);
    if (!ids.includes(key) && ids.length < 3) setIds([...ids, key]);
    setQuery("");
    setOpen(false);
  };

  const rows = ROWS.filter((row) => selected.some((item) => row.value(item) !== "—"));

  return (
    <div className="container page">
      <div className="stack gap-2" style={{ marginBottom: 22 }}>
        <p className="eyebrow">Side by side</p>
        <h1 className="h1">{t("nav.compare")}</h1>
        <p className="lede">
          Up to three resources, compared on collected metadata only. A dash means the source did not report that value —
          it is not a zero.
        </p>
      </div>

      <div className="row gap-3" style={{ marginBottom: 18 }}>
        <button className="btn btn-primary" onClick={() => setOpen(true)} disabled={selected.length >= 3}>
          <Plus size={14} /> Add resource
        </button>
        <span className="small faint">{selected.length} of 3 selected</span>
        {selected.length > 0 && (
          <button className="btn btn-sm btn-ghost" onClick={() => setIds([])}>
            {t("action.clear")}
          </button>
        )}
      </div>

      {open && (
        <div className="glass-panel" style={{ marginBottom: 18 }}>
          <div className="field">
            <Search size={15} aria-hidden="true" />
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search projects, models and apps…"
              aria-label="Search resources to compare"
            />
            <button className="icon-btn" onClick={() => setOpen(false)} aria-label={t("action.close")}>
              <X size={15} />
            </button>
          </div>
          {results.length > 0 && (
            <div className="stack gap-1" style={{ marginTop: 10 }}>
              {results.map((item) => (
                <button key={resourceKey(item)} className="palette-item" onClick={() => add(item)}>
                  <AppIcon resource={item} size={28} />
                  <span className="palette-item-main">
                    <span className="palette-item-title">{item.title}</span>
                    <span className="palette-item-sub">{item.owner ?? item.source} · {item.kind}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {selected.length === 0 ? (
        <EmptyState
          title="Nothing to compare yet"
          message="Add two or three resources. The comparison uses only metadata already in the snapshot."
          action={
            <button className="btn btn-sm" onClick={() => setOpen(true)}>
              <GitCompare size={13} /> Choose resources
            </button>
          }
        />
      ) : (
        <>
          <div className="compare-picker" style={{ marginBottom: 14 }}>
            {selected.map((item) => (
              <div className="dl-item" key={resourceKey(item)}>
                <AppIcon resource={item} size={34} />
                <span className="dl-item-main">
                  <span className="dl-title">{item.title}</span>
                  <span className="dl-sub">{item.owner ?? item.source}</span>
                </span>
                <button
                  className="icon-btn"
                  aria-label={`Remove ${item.title}`}
                  onClick={() => setIds(ids.filter((key) => key !== resourceKey(item)))}
                >
                  <X size={14} />
                </button>
              </div>
            ))}
          </div>

          <div
            className="compare-table"
            style={{ "--cols": selected.length } as React.CSSProperties}
            role="table"
            aria-label="Resource comparison"
          >
            <div className="compare-cell label" role="columnheader">
              Field
            </div>
            {selected.map((item) => (
              <div className="compare-cell head" key={resourceKey(item)} role="columnheader">
                <a href={href(detailPath(item.source, item.id))}>{item.title}</a>
                <div style={{ marginTop: 6 }}>
                  <SourceBadge resource={item} />
                </div>
              </div>
            ))}

            {rows.map((row) => {
              const values = selected.map(row.value);
              const differs = new Set(values.filter((value) => value !== "—")).size > 1;
              return (
                <div className="compare-row" key={row.label} role="row">
                  <div className="compare-cell label" role="rowheader">
                    {row.label}
                  </div>
                  {values.map((value, index) => (
                    <div
                      className={`compare-cell${differs && value !== "—" ? " compare-diff" : ""}`}
                      key={`${row.label}-${resourceKey(selected[index])}`}
                      role="cell"
                    >
                      {value}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>

          <p className="tiny faint" style={{ marginTop: 12 }}>
            Highlighted cells differ between the selected resources. Metrics are frozen at the last data snapshot
            {selected.some((item) => item.curated) ? "; curated entries carry no live metrics" : ""}.
          </p>
        </>
      )}
    </div>
  );
}
