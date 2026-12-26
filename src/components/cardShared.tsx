import {
  AppWindow,
  BadgePercent,
  Bookmark,
  Boxes,
  Brain,
  FileCode2,
  Gamepad2,
  Gift,
  Github,
  GraduationCap,
  Joystick,
  Layers,
  Package,
  Sparkles,
  Terminal,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { isBookmarked, toggleBookmark, useVault } from "../lib/store";
import type { Resource } from "../lib/types";

/** Shared card primitives (kept separate so StoreUI and ResourceCard don't cycle). */

/** Card copy without embedded emoji: UI chrome uses real icons only. */
export function cleanText(value: string): string {
  return value
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export const SOURCE_LABELS: Record<string, string> = {
  github: "GitHub",
  huggingface: "Hugging Face",
  curated: "Curated",
  flathub: "Flathub",
  fdroid: "F-Droid",
  itch: "itch.io",
  freetogame: "FreeToGame",
  cheapshark: "CheapShark deals",
  winget: "winget",
  homebrew: "Homebrew",
  steam: "Steam",
  ps4: "PS4 Homebrew",
  ps5: "PS5 Homebrew",
  playstation: "PlayStation Store",
  gog: "GOG",
  apple: "App Store",
};

const SOURCE_META: Record<string, { label: string; icon: LucideIcon; className: string }> = {
  github: { label: "GitHub", icon: Github, className: "badge-github" },
  huggingface: { label: "Hugging Face", icon: Boxes, className: "badge-huggingface" },
  curated: { label: "Curated", icon: Sparkles, className: "badge-curated" },
  flathub: { label: "Flathub", icon: Gamepad2, className: "badge-curated" },
  fdroid: { label: "F-Droid", icon: Gamepad2, className: "badge-curated" },
  itch: { label: "itch.io", icon: Joystick, className: "badge-curated" },
  freetogame: { label: "FreeToGame", icon: Gift, className: "badge-good" },
  cheapshark: { label: "Deal", icon: BadgePercent, className: "badge-warn" },
  winget: { label: "winget", icon: Package, className: "badge-curated" },
  homebrew: { label: "Homebrew", icon: Terminal, className: "badge-curated" },
  steam: { label: "Steam", icon: Gamepad2, className: "badge-curated" },
  ps4: { label: "PS4", icon: Joystick, className: "badge-curated" },
  ps5: { label: "PS5", icon: Joystick, className: "badge-curated" },
  playstation: { label: "PlayStation", icon: Joystick, className: "badge-curated" },
  gog: { label: "GOG", icon: Gamepad2, className: "badge-curated" },
  apple: { label: "iOS", icon: Gamepad2, className: "badge-curated" },
};

export const KIND_META: Record<string, { label: string; icon: LucideIcon }> = {
  repo: { label: "Repository", icon: Github },
  model: { label: "Model", icon: Brain },
  dataset: { label: "Dataset", icon: Layers },
  space: { label: "Space", icon: AppWindow },
  prompt: { label: "Prompt library", icon: FileCode2 },
  agent: { label: "Agent", icon: Sparkles },
  mcp: { label: "MCP server", icon: Package },
  skill: { label: "Skill", icon: Sparkles },
  tool: { label: "Tool", icon: Wrench },
  app: { label: "App", icon: AppWindow },
  game: { label: "Game", icon: Gamepad2 },
  script: { label: "Script", icon: Terminal },
  resource: { label: "Resource", icon: GraduationCap },
};

export function sourceLabel(resource: Resource): string {
  return SOURCE_LABELS[resource.source as string] ?? SOURCE_META[resource.source as string]?.label ?? "Resource";
}

export function SourceBadge({ resource }: { resource: Resource }) {
  const meta = SOURCE_META[resource.source as string] ?? SOURCE_META.curated;
  const Icon = meta.icon;
  return (
    <span className={`badge notranslate ${meta.className}`} translate="no">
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
      <Bookmark size={16} fill={saved ? "currentColor" : "none"} />
    </button>
  );
}
