import { AlertTriangle, CheckCircle2, ExternalLink, HeartPulse, ShieldQuestion } from "lucide-react";
import { useMemo } from "react";
import { EmptyState } from "../components/States";
import { useData } from "../data/DataContext";
import { useI18n } from "../i18n";
import { duplicateTitles, healthOf, loadHealth } from "../lib/health";
import { relativeTime } from "../lib/format";
import { useAsync, useSeo } from "../lib/hooks";
import { detailPath, href } from "../lib/router";
import type { Resource } from "../lib/types";

function RiskList({ title, note, items }: { title: string; note: string; items: Resource[] }) {
  if (!items.length) return null;
  return (
    <section className="section">
      <div className="section-head">
        <div>
          <h2 className="h2">{title}</h2>
          <p>{note}</p>
        </div>
        <span className="badge">{items.length}</span>
      </div>
      <div className="stack gap-2">
        {items.slice(0, 20).map((item) => (
          <div className="dl-item" key={`${item.source}:${item.id}`}>
            <span className={`health-dot ${item.archived ? "bad" : "unknown"}`} />
            <span className="dl-item-main">
              <span className="dl-title">
                <a href={href(detailPath(item.source, item.id))}>{item.title}</a>
              </span>
              <span className="dl-sub">{item.owner ?? item.url}</span>
            </span>
            <a className="btn btn-sm" href={item.url} target="_blank" rel="noopener noreferrer">
              Source <ExternalLink size={12} />
            </a>
          </div>
        ))}
      </div>
    </section>
  );
}

export function HealthPage() {
  useSeo(
    "Resource health — OpenVault",
    "Link-check results, archived projects, missing licences and duplicate titles. A warning list, not a safety certification.",
  );
  const { items, loading } = useData();
  const { t } = useI18n();
  const health = useAsync(() => loadHealth(), []);
  const index = health.data;

  const broken = useMemo(() => (index ? items.filter((item) => healthOf(index, item.url)?.ok === false) : []), [index, items]);
  const unchecked = useMemo(
    () => (index && index.entries.size > 0 ? items.filter((item) => !healthOf(index, item.url)) : []),
    [index, items],
  );
  const archived = useMemo(() => items.filter((item) => item.archived), [items]);
  const noLicense = useMemo(
    () => items.filter((item) => item.source === "github" && !item.license),
    [items],
  );
  const duplicates = useMemo(() => duplicateTitles(items), [items]);

  const checked = index?.entries.size ?? 0;
  const okCount = index ? [...index.entries.values()].filter((entry) => entry.ok).length : 0;

  return (
    <div className="container page">
      <div className="stack gap-2" style={{ marginBottom: 22 }}>
        <p className="eyebrow">Signals, not guarantees</p>
        <h1 className="h1">{t("nav.health")}</h1>
        <p className="lede">
          Link checks, archived repositories, missing licence metadata and duplicate titles. Health reflects the last
          automated check only; it is not a security audit and no project here is endorsed.
        </p>
      </div>

      {health.loading ? (
        <div className="skeleton-grid" aria-busy="true">
          {Array.from({ length: 3 }, (_, i) => (
            <div className="skeleton" key={i} />
          ))}
        </div>
      ) : checked === 0 ? (
        <div className="notice notice-amber" style={{ marginBottom: 24 }}>
          <ShieldQuestion size={16} />
          <div>
            No link-check file has been published yet. Run <code>npm run linkcheck</code> (or the health workflow) to
            generate <code>public/data/health.json</code>. Until then every link is shown as unchecked.
          </div>
        </div>
      ) : (
        <>
          <dl className="stat-row" style={{ marginBottom: 26 }}>
            <div className="stat">
              <dd className="stat-value">{checked}</dd>
              <dt className="stat-label">Links checked</dt>
            </div>
            <div className="stat">
              <dd className="stat-value">{okCount}</dd>
              <dt className="stat-label">Reachable</dt>
            </div>
            <div className="stat">
              <dd className="stat-value">{broken.length}</dd>
              <dt className="stat-label">Failed</dt>
            </div>
            <div className="stat">
              <dd className="stat-value">{index?.generatedAt ? relativeTime(index.generatedAt) : "—"}</dd>
              <dt className="stat-label">Last check</dt>
            </div>
          </dl>

          <section className="section" style={{ paddingTop: 0 }}>
            <div className="section-head">
              <div>
                <h2 className="h2">Failed links</h2>
                <p>HTTP errors or timeouts at the last check. Publishers move pages; verify before removing anything.</p>
              </div>
              <span className="badge badge-bad">{broken.length}</span>
            </div>
            {broken.length === 0 ? (
              <div className="notice">
                <CheckCircle2 size={15} />
                <div>Every checked link responded at the last run.</div>
              </div>
            ) : (
              <div className="stack gap-2">
                {broken.map((item) => {
                  const entry = index ? healthOf(index, item.url) : undefined;
                  return (
                    <div className="dl-item" key={`${item.source}:${item.id}`}>
                      <span className="health-dot bad" />
                      <span className="dl-item-main">
                        <span className="dl-title">{item.title}</span>
                        <span className="dl-sub">
                          {item.url} · {entry?.status ?? "no response"} · checked {relativeTime(entry?.checkedAt)}
                        </span>
                      </span>
                      <a className="btn btn-sm" href={item.url} target="_blank" rel="noopener noreferrer">
                        Open <ExternalLink size={12} />
                      </a>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {unchecked.length > 0 && (
            <div className="notice" style={{ marginTop: 8 }}>
              <AlertTriangle size={15} />
              <div>
                {unchecked.length} records are not covered by the last link check (curated entries and links added after
                the run). They are neither confirmed nor flagged.
              </div>
            </div>
          )}
        </>
      )}

      <RiskList
        title="Archived upstream"
        note="The repository is archived, so it will not receive fixes. Useful as reference, risky as a dependency."
        items={archived}
      />
      <RiskList
        title="No licence reported"
        note="GitHub returned no licence for these repositories. Absence of a licence means the default copyright rules apply — check before reuse."
        items={noLicense}
      />

      <section className="section">
        <div className="section-head">
          <div>
            <h2 className="h2">Duplicate titles</h2>
            <p>Same title on different records. Often legitimate forks or a repo and its app listing; worth a look.</p>
          </div>
          <span className="badge">{duplicates.length}</span>
        </div>
        {loading ? (
          <p className="small faint">Loading…</p>
        ) : duplicates.length === 0 ? (
          <EmptyState title="No duplicate titles" message="Every indexed record has a distinct title." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Records</th>
                </tr>
              </thead>
              <tbody>
                {duplicates.map((group) => (
                  <tr key={group.title}>
                    <td className="strong">{group.title}</td>
                    <td>
                      <div className="row gap-2">
                        {group.items.map((item) => (
                          <a className="tag" key={`${item.source}:${item.id}`} href={href(detailPath(item.source, item.id))}>
                            {item.source}
                          </a>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="notice">
        <HeartPulse size={15} />
        <div>
          Health checks are generated by a static link checker in CI and published as JSON. They record reachability at
          one moment, nothing about code quality, safety or licence compliance. Always verify on the project page.
        </div>
      </div>
    </div>
  );
}
