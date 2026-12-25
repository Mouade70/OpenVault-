import {
  AppWindow,
  Bookmark,
  Boxes,
  Brain,
  Clock,
  Download,
  FileCode2,
  GitFork,
  Gamepad2,
  Github,
  GraduationCap,
  Heart,
  Layers,
  Package,
  ShieldCheck,
  Sparkles,
  Star,
  Terminal,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { compact, relativeTime } from "../lib/format";
import { detailPath, href } from "../lib/router";
import { isBookmarked, toggleBookmark, useVault } from "../lib/store";
import type { Resource } from "../lib/types";

const SOURCE_META: Record<Resource["source"], { label: string; icon: LucideIcon; className: string }> = {
  github: { label: "GitHub", icon: Github, className: "badge-github" },
  huggingface: { label: "Hugging Face", icon: Boxes, className: "badge-huggingface" },
  curated: { label: "Curated", icon: Sparkles, className: "badge-curated" },
  flathub: { label: "Flathub", icon: Gamepad2, className: "badge-curated" },
  fdroid: { label: "F-Droid", icon: Gamepad2, className: "badge-curated" },
};

export const KIND_META: Record<string, { label: string; icon: LucideIcon }> = {
  repo: { label: "Repository", icon: Github },
  model: { label: "Model", icon: Brain },
  dataset: { label: "Dataset", icon: Layers },
  space: { label: "Space", icon: AppWindow },
  prompt: { label: "Prompt library", icon: FileCode2 },
  skill: { label: "Skill", icon: Sparkles },
  tool: { label: "Tool", icon: Wrench },
  app: { label: "App", icon: AppWindow },
  game: { label: "Game", icon: Gamepad2 },
  script: { label: "Script", icon: Terminal },
  resource: { label: "Resource", icon: GraduationCap },
};

export function sourceLabel(resource: Resource): string {
  return SOURCE_META[resource.source]?.label ?? "Resource";
}

export function SourceBadge({ resource }: { resource: Resource }) {
  const meta = SOURCE_META[resource.source] ?? SOURCE_META.curated;
  const Icon = meta.icon;
  return (
    <span className={`badge ${meta.className}`}>
      <Icon /> {meta.label}
    </span>
  );
}

export function SaveButton({ resource, className = "card-save" }: { resource: Resource; className?: string }) {
  const vault = useVault();
  const saved = isBookmarked(vault, resource);
  return (
    <button
      type="button"
      className={className}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${resource.title} from bookmarks` : `Bookmark ${resource.title}`}
      title={saved ? "Remove bookmark" : "Bookmark"}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        toggleBookmark(resource);
      }}
    >
      <Bookmark size={15} fill={saved ? "currentColor" : "none"} />
    </button>
  );
}

export function ResourceCard({ resource }: { resource: Resource }) {
  const kind = KIND_META[resource.kind];
  const showKind = resource.source === "huggingface" && kind;
  return (
    <article className="card">
      <div className="card-head">
        <span className="card-source">
          <SourceBadge resource={resource} />
        </span>
        {showKind && <span className="badge">{kind.label}</span>}
        <span className="card-owner">{resource.owner}</span>
      </div>

      <h3 className="card-title">
        <a href={href(detailPath(resource.source, resource.id))}>{resource.title}</a>
      </h3>

      <p className="card-desc">{resource.description}</p>

      {resource.tags.length > 0 && (
        <div className="card-tags">
          {resource.tags.slice(0, 3).map((tag) => (
            <span className="tag" key={tag}>
              {tag}
            </span>
          ))}
          {resource.tags.length > 3 && <span className="tag">+{resource.tags.length - 3}</span>}
        </div>
      )}

      <div className="card-meta">
        {typeof resource.stars === "number" && (
          <span className="metric" title="GitHub stars">
            <Star /> {compact(resource.stars)}
            {typeof resource.starsDelta === "number" && resource.starsDelta > 0 && (
              <span className="delta">+{compact(resource.starsDelta)}</span>
            )}
          </span>
        )}
        {typeof resource.forks === "number" && (
          <span className="metric" title="Forks">
            <GitFork /> {compact(resource.forks)}
          </span>
        )}
        {typeof resource.downloads === "number" && (
          <span className="metric" title="Downloads (all time, reported by the Hub)">
            <Download /> {compact(resource.downloads)}
          </span>
        )}
        {typeof resource.likes === "number" && (
          <span className="metric" title="Likes">
            <Heart /> {compact(resource.likes)}
          </span>
        )}
        {resource.language && (
          <span className="metric">
            <span
              aria-hidden="true"
              style={{ width: 7, height: 7, borderRadius: 99, background: "currentColor", opacity: 0.45 }}
            />
            {resource.language}
          </span>
        )}
        {resource.license && (
          <span className="metric" title="License">
            <ShieldCheck /> {resource.license.toUpperCase()}
          </span>
        )}
        {resource.updated && (
          <span className="metric" title={`Last updated ${resource.updated}`}>
            <Clock /> {relativeTime(resource.updated)}
          </span>
        )}
        {resource.runtime && (
          <span className="metric">
            <Package /> {resource.runtime}
          </span>
        )}
      </div>

      <SaveButton resource={resource} />
    </article>
  );
}

export function ResourceGrid({ items }: { items: Resource[] }) {
  return (
    <div className="grid">
      {items.map((item) => (
        <ResourceCard key={`${item.source}:${item.id}`} resource={item} />
      ))}
    </div>
  );
}
