import { Check, Copy, Download, ExternalLink, Github, History, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { EmptyState, ErrorState } from "../components/States";
import { AppIcon } from "../components/AppIcon";
import { useData } from "../data/DataContext";
import { useI18n } from "../i18n";
import { relativeTime } from "../lib/format";
import { useAsync, useCopy, useSeo } from "../lib/hooks";
import { addDownload, clearDownloads, useVault } from "../lib/store";
import { cloneCommand, formatBytes, getLatestRelease, isRepoName, zipUrl } from "../lib/releases";
import { useRoute } from "../lib/router";
import { toast } from "../components/Toaster";
import type { Resource } from "../lib/types";

function repoOf(resource: Resource): string | null {
  if (resource.source === "github" && isRepoName(resource.id)) return resource.id;
  if (isRepoName(resource.repo)) return resource.repo;
  return null;
}

export function DownloadsPage() {
  useSeo(
    "Download center — OpenVault",
    "Start a source archive download, open a project's own releases, or copy its clone command. OpenVault never hosts or redistributes binaries.",
  );
  const { items, loading } = useData();
  const { t } = useI18n();
  const route = useRoute();
  const vault = useVault();
  const [copied, copy] = useCopy();
  const [query, setQuery] = useState(route.query.get("q") ?? "");

  const candidates = useMemo(
    () =>
      items
        .filter((item) => repoOf(item))
        .sort((a, b) => (b.stars ?? -1) - (a.stars ?? -1)),
    [items],
  );

  const initial =
    candidates.find((item) => repoOf(item) === route.query.get("repo")) ?? candidates[0] ?? null;
  const [selectedKey, setSelectedKey] = useState(() =>
    initial ? `${initial.source}:${initial.id}` : "",
  );
  const selected = candidates.find((item) => `${item.source}:${item.id}` === selectedKey) ?? initial;
  const repo = selected ? repoOf(selected) : null;

  const releases = useAsync(
    async () => (repo ? getLatestRelease(repo) : null),
    [repo],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return candidates
      .filter(
        (item) =>
          !q ||
          item.title.toLowerCase().includes(q) ||
          item.owner?.toLowerCase().includes(q) ||
          repoOf(item)?.toLowerCase().includes(q),
      )
      .slice(0, 24);
  }, [candidates, query]);

  const start = (entry: { title: string; url: string; kind: "zip" | "release" | "asset" | "clone"; size?: number }) => {
    addDownload({ title: entry.title, url: entry.url, kind: entry.kind, size: entry.size, source: repo ?? undefined });
    if (entry.kind === "clone") {
      copy(entry.url);
      toast("Clone command copied.", "success");
      return;
    }
    window.open(entry.url, "_blank", "noopener,noreferrer");
    toast("Download handed to your browser. OpenVault cannot observe its progress.", "info");
  };

  if (!loading && !candidates.length) {
    return (
      <div className="container page">
        <EmptyState title="No downloadable projects yet" message="The snapshot has no GitHub repositories." />
      </div>
    );
  }

  return (
    <div className="container page">
      <div className="stack gap-2" style={{ marginBottom: 22 }}>
        <p className="eyebrow">Source-first downloads</p>
        <h1 className="h1">{t("nav.downloads")}</h1>
        <p className="lede">
          Source archives, release assets and clone commands. The browser performs the transfer; this page records what
          you started, never a fake percentage.
        </p>
      </div>

      <div className="toolbar">
        <div className="field">
          <Search size={15} aria-hidden="true" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Find a repository…"
            aria-label="Find a repository"
          />
        </div>
        <span className="small faint">{filtered.length} of {candidates.length} repositories</span>
      </div>

      <div className="dl-list" style={{ marginBottom: 24, maxHeight: 260, overflowY: "auto" }}>
        {filtered.map((item) => {
          const key = `${item.source}:${item.id}`;
          return (
            <button
              key={key}
              className="dl-item"
              style={{ textAlign: "start" }}
              aria-pressed={selected ? key === `${selected.source}:${selected.id}` : false}
              onClick={() => setSelectedKey(key)}
            >
              <AppIcon resource={item} size={34} />
              <span className="dl-item-main">
                <span className="dl-title">{item.title}</span>
                <span className="dl-sub">{repoOf(item)}</span>
              </span>
              <span className="dl-kind">source</span>
            </button>
          );
        })}
      </div>

      {selected && repo && (
        <div className="glass-panel" style={{ marginBottom: 28 }}>
          <div className="store-detail-head">
            <AppIcon resource={selected} size={56} />
            <div style={{ minWidth: 0 }}>
              <h2 className="h2">{selected.title}</h2>
              <p className="small muted">
                <Github size={12} style={{ display: "inline", verticalAlign: -1 }} /> {repo} ·{" "}
                <a className="prose" style={{ color: "var(--link)" }} href={selected.url} target="_blank" rel="noopener noreferrer">
                  project page <ExternalLink size={11} style={{ display: "inline" }} />
                </a>
              </p>
            </div>
          </div>

          <div className="row gap-3" style={{ marginTop: 16 }}>
            <button
              className="btn btn-primary"
              onClick={() => start({ title: `${selected.title} — source ZIP`, url: zipUrl(repo), kind: "zip" })}
            >
              <Download size={14} /> Source ZIP
            </button>
            <button
              className="btn"
              onClick={() => start({ title: `${selected.title} — clone`, url: cloneCommand(repo), kind: "clone" })}
            >
              {copied ? <Check size={14} /> : <Copy size={14} />} Copy clone command
            </button>
            <a
              className="btn"
              href={`https://github.com/${repo}/releases`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                addDownload({ title: `${selected.title} — releases`, url: `https://github.com/${repo}/releases`, kind: "release", source: repo })
              }
            >
              <ExternalLink size={14} /> All releases
            </a>
          </div>

          <div className="code-block" style={{ marginTop: 14 }}>
            {cloneCommand(repo)}
          </div>

          <div className="notice" style={{ marginTop: 14 }}>
            <Download size={15} />
            <div>
              The ZIP is GitHub's generated archive of the default branch. It is not signed and changes with every
              commit. For a reproducible build, prefer a tagged release below and verify its published checksum.
            </div>
          </div>

          <h3 className="h3" style={{ marginTop: 22, marginBottom: 8 }}>
            Latest release
          </h3>
          {releases.loading ? (
            <p className="small faint">Checking GitHub Releases…</p>
          ) : releases.error ? (
            <ErrorState message={releases.error} onRetry={releases.reload} />
          ) : !releases.data ? (
            <p className="small faint">This repository publishes no GitHub release. Only the source archive is available.</p>
          ) : (
            <div className="stack gap-2">
              <div className="row gap-3">
                <span className="badge badge-good">{releases.data.tag}</span>
                <span className="small faint">
                  {releases.data.name} · published {relativeTime(releases.data.publishedAt) || "unknown"}
                </span>
              </div>
              {releases.data.assets.length === 0 ? (
                <p className="small faint">The latest release has no downloadable assets; use the source ZIP.</p>
              ) : (
                releases.data.assets.slice(0, 8).map((asset) => (
                  <div className="dl-item" key={asset.url}>
                    <span className="dl-kind">asset</span>
                    <span className="dl-item-main">
                      <span className="dl-title">{asset.name}</span>
                      <span className="dl-sub">
                        {formatBytes(asset.size)} · {asset.downloadCount} downloads reported by GitHub
                      </span>
                    </span>
                    <button
                      className="btn btn-sm"
                      onClick={() =>
                        start({ title: asset.name, url: asset.url, kind: "asset", size: asset.size })
                      }
                    >
                      <Download size={13} /> Download
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}

      <section className="section">
        <div className="section-head">
          <div>
            <h2 className="h2">
              <History size={16} style={{ display: "inline", verticalAlign: -2 }} /> Your download history
            </h2>
            <p>Stored in this browser only. OpenVault never learns whether a transfer finished.</p>
          </div>
          {vault.downloads.length > 0 && (
            <button className="btn btn-sm btn-danger" onClick={() => clearDownloads()}>
              <Trash2 size={13} /> Clear
            </button>
          )}
        </div>

        {vault.downloads.length === 0 ? (
          <EmptyState title="Nothing downloaded yet" message="Start a download above and it appears here." />
        ) : (
          <div className="dl-list">
            {vault.downloads.map((entry) => (
              <div className="dl-item" key={entry.id}>
                <span className="dl-kind">{entry.kind}</span>
                <span className="dl-item-main">
                  <span className="dl-title">{entry.title}</span>
                  <span className="dl-sub">
                    {entry.size ? `${formatBytes(entry.size)} · ` : ""}
                    started {relativeTime(entry.at)}
                  </span>
                </span>
                <a className="btn btn-sm" href={entry.url} target="_blank" rel="noopener noreferrer">
                  Open <ExternalLink size={12} />
                </a>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
