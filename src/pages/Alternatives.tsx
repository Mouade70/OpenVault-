import { ArrowUpRight, Repeat, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { AppIcon } from "../components/AppIcon";
import { EmptyState, ErrorState } from "../components/States";
import { useData } from "../data/DataContext";
import { useI18n } from "../i18n";
import { useAsync, useSeo } from "../lib/hooks";
import { loadAux } from "../lib/providers/local";
import { detailPath, href } from "../lib/router";
import type { AlternativeGroup } from "../lib/types";

export function AlternativesPage() {
  useSeo(
    "Open-source alternatives — OpenVault",
    "Curated open-source alternatives to widely used proprietary software, hand-checked and linked to the original project. Suggestions, not certified drop-in replacements.",
  );
  const { items } = useData();
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");

  const file = useAsync(() => loadAux<{ groups: AlternativeGroup[] }>("alternatives.json"), []);
  const groups = file.data?.groups ?? [];

  const categories = useMemo(() => [...new Set(groups.map((group) => group.category))].sort(), [groups]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return groups.filter((group) => {
      if (category !== "all" && group.category !== category) return false;
      if (!q) return true;
      return (
        group.target.toLowerCase().includes(q) ||
        group.targetNote.toLowerCase().includes(q) ||
        group.alternatives.some(
          (alternative) =>
            alternative.title.toLowerCase().includes(q) || alternative.tags.some((tag) => tag.includes(q)),
        )
      );
    });
  }, [groups, query, category]);

  const total = groups.reduce((sum, group) => sum + group.alternatives.length, 0);

  return (
    <div className="container page">
      <div className="stack gap-2" style={{ marginBottom: 22 }}>
        <p className="eyebrow">Replace without losing the plot</p>
        <h1 className="h1">{t("nav.alternatives")}</h1>
        <p className="lede">
          {groups.length} proprietary products mapped to {total} open-source projects. These are curated suggestions
          checked against each project's site — not certified drop-in replacements. Feature coverage differs.
        </p>
      </div>

      <div className="alt-quick" aria-label="Popular platforms">
        {["YouTube", "WhatsApp", "Spotify", "X / Twitter", "Discord", "Instagram", "Photoshop", "Chrome"].map((name) => (
          <button key={name} className="feat-tab" translate="no" onClick={() => setQuery(name.replace("Photoshop", "Adobe Photoshop").replace("Chrome", "Google Chrome"))}>{name}</button>
        ))}
      </div>
      <div className="toolbar">
        <div className="field">
          <Search size={15} aria-hidden="true" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Type a platform — YouTube, WhatsApp, Spotify…"
            aria-label="Search alternatives"
          />
        </div>
        <select className="select" value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Category">
          <option value="all">All categories</option>
          {categories.map((entry) => (
            <option key={entry} value={entry}>
              {entry}
            </option>
          ))}
        </select>
      </div>

      {file.loading ? (
        <div className="skeleton-grid" aria-busy="true">
          {Array.from({ length: 4 }, (_, index) => (
            <div className="skeleton" key={index} />
          ))}
        </div>
      ) : file.error ? (
        <ErrorState message={file.error} onRetry={file.reload} />
      ) : filtered.length === 0 ? (
        <EmptyState title={t("state.noResults")} message={t("state.noResultsBody")} />
      ) : (
        <div className="stack gap-4">
          {filtered.map((group) => (
            <section className="glass-panel" key={group.id}>
              <div className="section-head" style={{ marginBottom: 12 }}>
                <div>
                  <h2 className="h2" style={{ fontSize: "1.1rem" }}>
                    {group.target} alternatives
                  </h2>
                  <p className="small muted">{group.targetNote}</p>
                </div>
                <a className="section-link" href={group.targetUrl} target="_blank" rel="noopener noreferrer">
                  The original <ArrowUpRight size={12} />
                </a>
              </div>

              <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))" }}>
                {group.alternatives.map((alternative) => {
                  const local = items.find(
                    (item) =>
                      (item.source === alternative.source && item.id === alternative.id) ||
                      (alternative.repo && item.id === alternative.repo),
                  );
                  const to = local ? href(detailPath(local.source, local.id)) : alternative.url;
                  return (
                    <article className="card store-card" key={alternative.id}>
                      <div className="store-head">
                        <AppIcon resource={alternative} size={38} />
                        <div className="store-head-text">
                          <h3 className="store-name">
                            <a
                              href={to}
                              {...(local ? {} : { target: "_blank", rel: "noopener noreferrer" })}
                            >
                              {alternative.title}
                            </a>
                          </h3>
                          <p className="store-dev">{alternative.owner}</p>
                        </div>
                      </div>
                      <p className="card-desc">{alternative.description}</p>
                      <div className="platform-chips">
                        {alternative.license && <span className="platform-chip">{alternative.license}</span>}
                        {(alternative.platforms ?? []).slice(0, 4).map((platform) => (
                          <span className="platform-chip" key={platform}>
                            {platform}
                          </span>
                        ))}
                      </div>
                      <div className="card-meta">
                        <Repeat size={12} style={{ color: "var(--text-faint)" }} />
                        <span className="tiny faint">Curated suggestion</span>
                        <span className="spacer" />
                        <a className="section-link" href={to} {...(local ? {} : { target: "_blank", rel: "noopener noreferrer" })}>
                          {local ? "Details" : "Website"} <ArrowUpRight size={12} />
                        </a>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
