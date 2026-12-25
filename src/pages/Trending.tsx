import { ArrowRight, Flame, Info, Sparkles, Star, TrendingUp } from "lucide-react";
import { useMemo, useState } from "react";
import { ResourceGrid } from "../components/ResourceCard";
import { useData } from "../data/DataContext";
import { growthWindow, loadHistory } from "../lib/health";
import { useAsync, useSeo } from "../lib/hooks";
import { loadSnapshot } from "../lib/providers/local";
import { href } from "../lib/router";
import { sortResources } from "../lib/search";
import type { Resource } from "../lib/types";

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

export function TrendingPage() {
  useSeo("Trending — OpenVault", "Most starred repositories, most downloaded models, rising projects and recently updated resources across the OpenVault index.");
  const { items, generatedAt, loading } = useData();
  const rising = useAsync(() => loadSnapshot("github-trending.json"), []);
  const history = useAsync(() => loadHistory(), []);
  const [period, setPeriod] = useState<"day" | "week" | "month">("week");

  const growth = useMemo(() => {
    const days = period === "day" ? 1 : period === "week" ? 7 : 30;
    return growthWindow(history.data ?? null, items, days).slice(0, 6);
  }, [history.data, items, period]);

  const bySource = useMemo(
    () => ({
      github: items.filter((item) => item.source === "github"),
      models: items.filter((item) => item.kind === "model"),
      datasets: items.filter((item) => item.kind === "dataset"),
      spaces: items.filter((item) => item.kind === "space"),
      tools: items.filter((item) => item.category === "tools"),
    }),
    [items],
  );

  const momentum = useMemo(
    () =>
      items
        .filter((item) => (item.starsDelta ?? 0) > 0)
        .sort((a, b) => (b.starsDelta ?? 0) - (a.starsDelta ?? 0))
        .slice(0, 6),
    [items],
  );

  const risingItems = useMemo(() => {
    const cutoff = new Date(Date.now() - 180 * 86_400_000).toISOString();
    return sortResources(
      (rising.data?.items ?? []).filter((item) => (item.created ?? "") >= cutoff),
      "stars",
    ).slice(0, 6);
  }, [rising.data]);

  return (
    <div className="container page">
      <div className="stack gap-2" style={{ marginBottom: 8 }}>
        <div className="row">
          <h1 className="h1">Trending</h1>
          <span className="badge">
            <Flame size={12} /> Snapshot {generatedAt ? new Date(generatedAt).toLocaleDateString() : "—"}
          </span>
        </div>
        <p className="lede">
          Ranked by real, measurable numbers: GitHub stars and forks, Hub downloads and likes, and upstream update
          timestamps.
        </p>
      </div>

      <div className="notice" style={{ margin: "20px 0 8px" }}>
        <Info size={15} />
        <div>
          <strong style={{ color: "var(--text)" }}>About “trending”.</strong> OpenVault collects point-in-time
          snapshots, not a streaming history. Sections are labelled with the metric they actually measure. Star
          growth is only shown when two consecutive snapshots contain the same repository — never extrapolated.
        </div>
      </div>

      {growth.length > 0 && (
        <section className="section">
          <div className="section-head">
            <div>
              <h2 className="h2">
                <TrendingUp size={16} style={{ display: "inline", verticalAlign: -2, marginRight: 6 }} />
                Real growth
              </h2>
              <p>Stars gained between two committed snapshots in the selected window. Nothing is extrapolated.</p>
            </div>
            <div className="seg" role="group" aria-label="Growth window">
              {(["day", "week", "month"] as const).map((value) => (
                <button key={value} aria-pressed={period === value} onClick={() => setPeriod(value)}>
                  {value === "day" ? "Daily" : value === "week" ? "Weekly" : "Monthly"}
                </button>
              ))}
            </div>
          </div>
          <ResourceGrid items={growth} />
        </section>
      )}

      {momentum.length > 0 && (
        <section className="section">
          <div className="section-head">
            <div>
              <h2 className="h2">
                <Star size={16} style={{ display: "inline", verticalAlign: -2, marginRight: 6 }} />
                Star momentum
              </h2>
              <p>Stars gained since the previous committed snapshot (not a daily rate).</p>
            </div>
          </div>
          <ResourceGrid items={momentum} />
        </section>
      )}

      <Section
        title="Most popular AI models"
        note="Sorted by all-time download count reported by the Hugging Face Hub."
        to="/huggingface"
        items={sortResources(bySource.models, "downloads").slice(0, 6)}
      />

      <Section
        title="Most starred repositories"
        note="Highest star counts across the indexed GitHub snapshots."
        to="/github"
        items={sortResources(bySource.github, "stars").slice(0, 6)}
      />

      <Section
        title="Rising projects"
        note="Repositories created in the last six months that already attracted stars."
        to="/open-source"
        items={risingItems}
      />

      <Section
        title="Most downloaded datasets"
        note="All-time downloads, as reported by the Hub."
        to="/huggingface"
        items={sortResources(bySource.datasets, "downloads").slice(0, 6)}
      />

      <Section
        title="Popular Spaces"
        note="Community demos ranked by likes on the Hub."
        to="/huggingface"
        items={sortResources(bySource.spaces, "likes").slice(0, 6)}
      />

      <Section
        title="Popular developer tools"
        note="Tooling projects ranked by stars."
        to="/tools"
        items={sortResources(bySource.tools, "stars").slice(0, 6)}
      />

      <Section
        title="Recently updated"
        note="Fresh upstream changes across every source."
        to="/explore"
        items={sortResources(items, "updated").slice(0, 6)}
      />

      {!loading && !bySource.github.length && (
        <div className="state" style={{ marginTop: 32 }}>
          <TrendingUp size={22} />
          <h3>No snapshot data yet</h3>
          <p>Run the collection workflow to populate the index.</p>
          <a className="btn btn-sm" href={href("/about")}>
            <Sparkles size={13} /> How collection works
          </a>
        </div>
      )}
    </div>
  );
}
