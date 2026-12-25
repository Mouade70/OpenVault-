import { ArrowRight, Command, Search, Sparkles, Store, Wrench } from "lucide-react";
import { useState } from "react";
import { ResourceGrid } from "../components/ResourceCard";
import { useData } from "../data/DataContext";
import { site } from "../data/site";
import { useI18n } from "../i18n";
import { compact } from "../lib/format";
import { useSeo } from "../lib/hooks";
import { href, navigate } from "../lib/router";
import { sortResources } from "../lib/search";
import type { Resource } from "../lib/types";

const SUGGESTIONS = ["AI agents", "prompt engineering", "rust cli", "video editor", "text generation"];

const COLLECTIONS = [
  { name: "Start an AI side project", query: "agent", note: "Frameworks, MCP servers and skills." },
  { name: "Replace paid desktop apps", query: "editor", note: "Open-source tools for daily work." },
  { name: "Harden a Linux box", query: "security", note: "Defensive and auditing resources." },
  { name: "Ship a web app", query: "react", note: "Libraries, references and starters." },
];

function Section({
  title,
  note,
  to,
  items,
}: {
  title: string;
  note: string;
  to: string;
  items: Resource[];
}) {
  if (!items.length) return null;
  return (
    <section className="section">
      <div className="section-head">
        <div>
          <h2 className="h2">{title}</h2>
          <p>{note}</p>
        </div>
        <a className="section-link" href={href(to)}>
          View all <ArrowRight size={13} />
        </a>
      </div>
      <ResourceGrid items={items} />
    </section>
  );
}

export function HomePage() {
  useSeo("OpenVault — discover open-source tools, AI models and prompts", site.description);
  const { items, loading, generatedAt } = useData();
  const { t } = useI18n();
  const [query, setQuery] = useState("");

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    navigate(query.trim() ? `/search?q=${encodeURIComponent(query.trim())}` : "/search");
  };

  const github = items.filter((item) => item.source === "github");
  const hub = items.filter((item) => item.source === "huggingface");
  const take = (list: Resource[], count = 4) => list.slice(0, count);

  const trending = take(sortResources(github, "stars"), 6);
  const models = take(sortResources(hub.filter((item) => item.kind === "model"), "downloads"), 4);
  const openSource = take(
    sortResources(items.filter((item) => item.category === "opensource" && !item.curated), "stars"),
    4,
  );
  const essentials = take(sortResources(items.filter((item) => item.category === "tools"), "stars"), 4);
  const agents = take(
    items.filter((item) => item.kind === "agent" || item.kind === "mcp" || item.kind === "skill"),
    4,
  );
  const discoveries = take(
    sortResources(hub.filter((item) => item.kind === "dataset" || item.kind === "space"), "likes"),
    4,
  );
  const updated = take(sortResources(items, "updated"), 4);
  const apps = take(items.filter((item) => item.kind === "app" && item.platforms?.length), 4);

  const stats = [
    { label: t("home.statsResources"), value: compact(items.length) },
    { label: t("home.statsRepos"), value: compact(github.length) },
    { label: t("home.statsHub"), value: compact(hub.length) },
    { label: t("home.statsCategories"), value: "10" },
  ];

  return (
    <div className="container page">
      <section className="hero">
        <p className="eyebrow">{t("home.eyebrow")}</p>
        <h1 className="display" style={{ marginTop: 14 }}>
          {t("home.title")}
        </h1>
        <p className="lede">{t("home.subtitle")}</p>

        <form className="hero-search-wrap" onSubmit={submit} role="search">
          <div className="hero-search">
            <Search size={19} aria-hidden="true" style={{ color: "var(--text-faint)", flex: "none" }} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("home.searchPlaceholder")}
              aria-label={t("home.searchPlaceholder")}
              autoComplete="off"
            />
            <button className="btn btn-primary" type="submit">
              {t("action.search")}
            </button>
          </div>
        </form>

        <div className="hero-hints">
          <span className="row" style={{ gap: 6 }}>
            <Command size={12} /> <kbd>⌘K</kbd>
          </span>
          {SUGGESTIONS.map((suggestion) => (
            <button key={suggestion} onClick={() => navigate(`/search?q=${encodeURIComponent(suggestion)}`)}>
              {suggestion}
            </button>
          ))}
        </div>
      </section>

      <dl className="stat-row">
        {stats.map((stat) => (
          <div className="stat" key={stat.label}>
            <dd className="stat-value">{stat.value}</dd>
            <dt className="stat-label">{stat.label}</dt>
          </div>
        ))}
      </dl>

      {loading ? (
        <div className="skeleton-grid" style={{ marginTop: 34 }} aria-busy="true">
          {Array.from({ length: 4 }, (_, index) => (
            <div className="skeleton" key={index} />
          ))}
        </div>
      ) : (
        <>
          <Section title={t("home.trending")} note={t("home.trendingNote")} to="/trending" items={trending} />
          <Section title={t("home.models")} note={t("home.modelsNote")} to="/huggingface?type=models" items={models} />
          <Section
            title={t("home.openSource")}
            note={t("home.openSourceNote")}
            to="/open-source"
            items={openSource}
          />
          <Section title={t("home.essentials")} note={t("home.essentialsNote")} to="/tools" items={essentials} />
          <Section title={t("home.agents")} note={t("home.agentsNote")} to="/ai" items={agents} />
          <Section title={t("home.hub")} note={t("home.hubNote")} to="/huggingface" items={discoveries} />
          <Section title={t("home.updated")} note={t("home.updatedNote")} to="/search?sort=updated" items={updated} />
          <Section title={t("home.apps")} note={t("home.appsNote")} to="/store" items={apps} />

          <section className="section">
            <div className="section-head">
              <div>
                <h2 className="h2">{t("home.collections")}</h2>
                <p>{t("home.collectionsNote")}</p>
              </div>
            </div>
            <div className="grid-3">
              {COLLECTIONS.map((collection) => (
                <a
                  className="category-tile"
                  key={collection.name}
                  href={href(`/search?q=${encodeURIComponent(collection.query)}`)}
                >
                  <Sparkles size={16} />
                  <span className="category-tile-name">{collection.name}</span>
                  <span className="category-tile-meta">{collection.note}</span>
                </a>
              ))}
            </div>
          </section>
        </>
      )}

      <section className="section">
        <div className="grid-3">
          <a className="source-panel" href={href("/store")}>
            <Store size={18} style={{ color: "var(--text-muted)" }} />
            <h3>{t("nav.store")}</h3>
            <p>Curated open-source applications with real platform and licence metadata, linked to their official source.</p>
            <span className="section-link">
              Browse apps <ArrowRight size={13} />
            </span>
          </a>
          <a className="source-panel" href={href("/toolkit")}>
            <Wrench size={18} style={{ color: "var(--text-muted)" }} />
            <h3>{t("nav.toolkit")}</h3>
            <p>Twelve utilities that run entirely in this tab: hashes, JSON, JWT, diff, Base64, timestamps and more.</p>
            <span className="section-link">
              Open toolkit <ArrowRight size={13} />
            </span>
          </a>
          <a className="source-panel" href={href("/prompts")}>
            <Sparkles size={18} style={{ color: "var(--text-muted)" }} />
            <h3>{t("nav.prompts")}</h3>
            <p>Original prompts with a local playground. Nothing is sent to a model provider from this site.</p>
            <span className="section-link">
              Open workspace <ArrowRight size={13} />
            </span>
          </a>
        </div>
      </section>

      {generatedAt && (
        <p className="tiny faint" style={{ marginTop: 20 }}>
          Metadata snapshot {new Date(generatedAt).toLocaleString()}. Figures come from GitHub and the Hugging Face Hub
          at collection time.
        </p>
      )}
    </div>
  );
}
