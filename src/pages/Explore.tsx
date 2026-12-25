import { ArrowRight, Boxes, Github, Search } from "lucide-react";
import { useState } from "react";
import { categories } from "../data/categories";
import { useData } from "../data/DataContext";
import { useSeo } from "../lib/hooks";
import { href, navigate } from "../lib/router";

export function ExplorePage() {
  useSeo("Explore — OpenVault", "Browse every OpenVault category: prompts, agent skills, developer tools, AI projects, cybersecurity, scripts, apps and open-source projects.");
  const { items, loading } = useData();
  const [query, setQuery] = useState("");

  const counts = categories.map((category) => ({
    ...category,
    count: items.filter((item) => item.category === category.id).length,
  }));

  return (
    <div className="container page">
      <div className="stack gap-2" style={{ marginBottom: 24 }}>
        <h1 className="h1">Explore</h1>
        <p className="lede">
          Ten curated categories, plus live search across GitHub and the Hugging Face Hub. Pick a lane or search
          everything at once.
        </p>
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          navigate(query.trim() ? `/search?q=${encodeURIComponent(query.trim())}` : "/search");
        }}
        style={{ maxWidth: 520, marginBottom: 32 }}
      >
        <div className="field">
          <Search size={15} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search everything…"
            aria-label="Search everything"
          />
          <button className="btn btn-sm" type="submit">
            Go
          </button>
        </div>
      </form>

      <div className="grid-2">
        {counts.map((category) => (
          <a className="category-tile" key={category.id} href={href(category.path)} style={{ gap: 8, padding: 18 }}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <span className="category-tile-name">{category.title}</span>
              <span className="badge">{category.file ? (loading ? "…" : category.count) : "Live"}</span>
            </div>
            <p className="small muted" style={{ lineHeight: 1.5 }}>
              {category.blurb}
            </p>
            <span className="small row" style={{ color: "var(--text-muted)", marginTop: 2 }}>
              Browse <ArrowRight size={12} />
            </span>
          </a>
        ))}
      </div>

      <section className="section">
        <div className="section-head">
          <div>
            <h2 className="h2">Live sources</h2>
            <p>These pages query upstream APIs with filters the snapshots cannot offer.</p>
          </div>
        </div>
        <div className="grid-2">
          <a className="source-panel" href={href("/github")}>
            <span className="badge badge-github" style={{ alignSelf: "flex-start" }}>
              <Github /> GitHub
            </span>
            <h3>Repository search</h3>
            <p>Language, license, topic, minimum stars, and four sort orders. Falls back to the snapshot when rate limited.</p>
          </a>
          <a className="source-panel" href={href("/huggingface")}>
            <span className="badge badge-huggingface" style={{ alignSelf: "flex-start" }}>
              <Boxes /> Hugging Face
            </span>
            <h3>Models, datasets, Spaces</h3>
            <p>Pipeline filters, download and like counts, and trending candidates from the public Hub API.</p>
          </a>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <h2 className="h2">Recently added to the index</h2>
            <p>Newest upstream records in the current snapshot.</p>
          </div>
        </div>
        <div className="row">
          {items
            .filter((item) => item.created)
            .sort((a, b) => (b.created ?? "").localeCompare(a.created ?? ""))
            .slice(0, 12)
            .map((item) => (
              <a key={`${item.source}:${item.id}`} className="chip" href={href(`/r/${item.source}/${encodeURIComponent(item.id)}`)}>
                {item.title}
              </a>
            ))}
        </div>
      </section>
    </div>
  );
}
