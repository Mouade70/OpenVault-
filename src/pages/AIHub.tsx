import { ArrowRight, Bot, Boxes, Brain, ExternalLink, Image, Layers, Mic, Plug, Search, Sparkles, Video } from "lucide-react";
import { useMemo, useState } from "react";
import { ResourceGrid } from "../components/ResourceCard";
import { EmptyState } from "../components/States";
import { useData } from "../data/DataContext";
import { useI18n } from "../i18n";
import { useSeo } from "../lib/hooks";
import { href } from "../lib/router";
import { searchWithin, sortResources } from "../lib/search";
import type { LucideIcon } from "lucide-react";
import type { Resource } from "../lib/types";

interface Capability {
  id: string;
  title: string;
  note: string;
  icon: LucideIcon;
  match: (item: Resource) => boolean;
}

const CAPABILITIES: Capability[] = [
  { id: "text", title: "Text generation", note: "Chat, completion and reasoning models.", icon: Brain, match: (item) => item.pipeline?.includes("text-generation") || item.pipeline === "text2text-generation" || (item.kind === "model" && !item.pipeline) },
  { id: "image", title: "Image generation", note: "Text-to-image and image editing.", icon: Image, match: (item) => Boolean(item.pipeline?.includes("image")) },
  { id: "video", title: "Video", note: "Text-to-video and video understanding.", icon: Video, match: (item) => Boolean(item.pipeline?.includes("video")) },
  { id: "audio", title: "Audio & speech", note: "Speech recognition, synthesis and audio models.", icon: Mic, match: (item) => Boolean(item.pipeline?.includes("audio") || item.pipeline?.includes("speech")) },
  { id: "multimodal", title: "Multimodal", note: "Vision-language and any-to-any models.", icon: Layers, match: (item) => Boolean(item.pipeline && /image-text|any-to-any|visual-question/.test(item.pipeline)) },
  { id: "agents", title: "Agent frameworks", note: "Frameworks for tool use and multi-agent work.", icon: Bot, match: (item) => item.kind === "agent" },
  { id: "mcp", title: "MCP servers", note: "Model Context Protocol integrations.", icon: Plug, match: (item) => item.kind === "mcp" },
  { id: "skills", title: "Agent skills", note: "Reusable skills and tool packages.", icon: Sparkles, match: (item) => item.kind === "skill" },
  { id: "datasets", title: "Datasets", note: "Training and evaluation data on the Hub.", icon: Boxes, match: (item) => item.kind === "dataset" },
  { id: "spaces", title: "Spaces & demos", note: "Runnable demos hosted on the Hub.", icon: Boxes, match: (item) => item.kind === "space" },
  { id: "prompts", title: "Prompts", note: "Prompt libraries and engineering guides.", icon: Sparkles, match: (item) => item.kind === "prompt" },
  { id: "papers", title: "Research code", note: "Implementations and experimentation repos.", icon: Brain, match: (item) => item.tags.some((tag) => /paper|research|benchmark/i.test(tag)) },
];

export function AIHubPage() {
  useSeo(
    "AI Discovery — OpenVault",
    "Twelve AI capability areas built from the local index, plus a model explorer with real Hugging Face metadata. No invented benchmarks or capabilities.",
  );
  const { items, loading } = useData();
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [pipeline, setPipeline] = useState("all");

  const models = useMemo(
    () => items.filter((item) => item.source === "huggingface" && item.kind === "model"),
    [items],
  );

  const pipelines = useMemo(() => {
    const counts = new Map<string, number>();
    for (const model of models) {
      const key = model.pipeline ?? "unlabelled";
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  }, [models]);

  const explorer = useMemo(() => {
    let list = query.trim() ? searchWithin(models, query, 60) : sortResources(models, "downloads");
    if (pipeline !== "all") list = list.filter((model) => (model.pipeline ?? "unlabelled") === pipeline);
    return list.slice(0, 12);
  }, [models, query, pipeline]);

  const stacks = useMemo(
    () => items.filter((item) => item.kind === "agent" || item.kind === "mcp").slice(0, 12),
    [items],
  );

  return (
    <div className="container page">
      <div className="stack gap-2" style={{ marginBottom: 24 }}>
        <p className="eyebrow">Models, agents and tooling</p>
        <h1 className="h1">{t("nav.ai")}</h1>
        <p className="lede">
          Twelve capability areas computed from the indexed records. Counts are what the snapshot contains, not a market
          ranking. Model capabilities come from the Hub's own pipeline tag.
        </p>
      </div>

      <div className="grid-3" style={{ marginBottom: 34 }}>
        {CAPABILITIES.map((capability) => {
          const Icon = capability.icon;
          const count = items.filter(capability.match).length;
          if (!count) return null;
          return (
            <a
              className="category-tile"
              key={capability.id}
              href={href(`/search?q=${encodeURIComponent(capability.title.split(" ")[0].toLowerCase())}`)}
            >
              <Icon size={17} />
              <span className="category-tile-name">{capability.title}</span>
              <span className="category-tile-meta">{capability.note}</span>
              <span className="tiny faint">{count} indexed</span>
            </a>
          );
        })}
      </div>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="section-head">
          <div>
            <h2 className="h2">Model explorer</h2>
            <p>Most downloaded models in the committed snapshot. Use the live Hub page for current numbers.</p>
          </div>
          <a className="section-link" href={href("/huggingface?type=models")}>
            Full explorer <ArrowRight size={13} />
          </a>
        </div>

        <div className="toolbar">
          <div className="field">
            <Search size={15} aria-hidden="true" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search models, authors, tags…"
              aria-label="Search models"
            />
          </div>
          <select className="select" value={pipeline} onChange={(event) => setPipeline(event.target.value)} aria-label="Pipeline">
            <option value="all">All pipelines</option>
            {pipelines.map(([id, count]) => (
              <option key={id} value={id}>
                {id.replace(/-/g, " ")} ({count})
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="skeleton-grid" aria-busy="true">
            {Array.from({ length: 4 }, (_, index) => (
              <div className="skeleton" key={index} />
            ))}
          </div>
        ) : explorer.length ? (
          <ResourceGrid items={explorer} />
        ) : (
          <EmptyState title={t("state.noResults")} message={t("state.noResultsBody")} />
        )}
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <h2 className="h2">Agent stack</h2>
            <p>Agent frameworks and MCP servers with their real repository links.</p>
          </div>
          <a className="section-link" href={href("/skills")}>
            All skills <ArrowRight size={13} />
          </a>
        </div>
        <ResourceGrid items={stacks} />
      </section>

      <div className="notice">
        <ExternalLink size={15} />
        <div>
          Live search against the Hugging Face Hub runs in your browser with no token. When the API is rate-limited the
          site falls back to this snapshot; older numbers are labelled with the snapshot date.
        </div>
      </div>
    </div>
  );
}
