import {
  AppWindow,
  BadgePercent,
  Bot,
  Brain,
  FolderOpen,
  Gamepad2,
  Gift,
  Joystick,
  LibraryBig,
  ShieldCheck,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  isFreeResource,
  isOnSale,
  ResourceGrid,
  savingsPercent,
} from "../components/ResourceCard";
import { EmptyState } from "../components/States";
import { useData } from "../data/DataContext";
import { useI18n } from "../i18n";
import { useSeo } from "../lib/hooks";
import { href } from "../lib/router";
import { createCollection, useVault } from "../lib/store";
import type { Resource } from "../lib/types";

/**
 * Collections, ported from the live Vercel edition. Editorial collections
 * are honest filters over the catalog (the rule is stated on each tile and
 * the count is the real match count); below them are the visitor's own
 * collections from the local vault store.
 */

interface EditorialCollection {
  id: string;
  name: string;
  note: string;
  rule: string;
  icon: LucideIcon;
  match: (item: Resource) => boolean;
}

const src = (item: Resource) => item.source as string;

const EDITORIAL: EditorialCollection[] = [
  {
    id: "agents",
    name: "AI agents & MCP",
    note: "Frameworks, MCP servers and reusable skills to start an AI side project.",
    rule: "Kind is agent, MCP server or skill",
    icon: Bot,
    match: (item) => item.kind === "agent" || item.kind === "mcp" || item.kind === "skill",
  },
  {
    id: "free-games",
    name: "Free games",
    note: "Open-source games plus free-to-play titles. No price tag, honestly labelled.",
    rule: "Games that are free (Flathub, F-Droid, FreeToGame or priced at $0)",
    icon: Gift,
    match: (item) => item.kind === "game" && isFreeResource(item),
  },
  {
    id: "game-deals",
    name: "Game deals",
    note: "Discounted games across stores, biggest savings first. Prices change fast.",
    rule: "Games currently on sale (CheapShark deal data)",
    icon: BadgePercent,
    match: (item) => item.kind === "game" && isOnSale(item),
  },
  {
    id: "indie-games",
    name: "Indie games",
    note: "Creator-published games from itch.io and free-to-play picks.",
    rule: "Source is itch.io or FreeToGame",
    icon: Joystick,
    match: (item) => item.kind === "game" && (src(item) === "itch" || src(item) === "freetogame"),
  },
  {
    id: "desktop-apps",
    name: "Desktop apps",
    note: "Windows and macOS applications, including winget and Homebrew packages.",
    rule: "Apps with a Windows or macOS build",
    icon: AppWindow,
    match: (item) =>
      item.kind === "app" && Boolean(item.platforms?.some((p) => p === "windows" || p === "macos")),
  },
  {
    id: "security",
    name: "Harden your setup",
    note: "Defensive security tools, auditing resources and references.",
    rule: "Security category",
    icon: ShieldCheck,
    match: (item) => item.category === "hacking",
  },
  {
    id: "prompts",
    name: "Prompt library",
    note: "Original prompts and prompt-engineering references.",
    rule: "Kind is prompt, or the prompts category",
    icon: Sparkles,
    match: (item) => item.kind === "prompt" || item.category === "prompts",
  },
  {
    id: "models",
    name: "Models & datasets",
    note: "Popular open models and datasets from the Hugging Face Hub.",
    rule: "Kind is model or dataset",
    icon: Brain,
    match: (item) => item.kind === "model" || item.kind === "dataset",
  },
];

function score(item: Resource): number {
  return Math.max(
    item.stars ?? 0,
    item.downloads ?? 0,
    item.installs ?? 0,
    (item.likes ?? 0) * 10,
    (savingsPercent(item) ?? 0) * 100,
  );
}

function initialCollection(): string {
  try {
    const query = window.location.hash.split("?")[1] ?? "";
    const id = new URLSearchParams(query).get("c");
    if (id && EDITORIAL.some((entry) => entry.id === id)) return id;
  } catch {
    /* ignore */
  }
  return EDITORIAL[0].id;
}

export function CollectionsPage() {
  useSeo(
    "Collections — OpenVault",
    "Editorial collections filtered live over the OpenVault catalog, plus your own collections stored in this browser.",
  );
  const { items, loading } = useData();
  const vault = useVault();
  const { t } = useI18n();
  const [selected, setSelected] = useState<string>(initialCollection);
  const [shown, setShown] = useState(24);
  const [newName, setNewName] = useState("");

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of EDITORIAL) map.set(entry.id, items.filter(entry.match).length);
    return map;
  }, [items]);

  const active = EDITORIAL.find((entry) => entry.id === selected) ?? EDITORIAL[0];
  const activeItems = useMemo(
    () => items.filter(active.match).sort((a, b) => score(b) - score(a) || a.title.localeCompare(b.title)),
    [items, active],
  );

  const create = (event: React.FormEvent) => {
    event.preventDefault();
    if (!newName.trim()) return;
    createCollection(newName);
    setNewName("");
  };

  return (
    <div className="container page">
      <div className="stack gap-2" style={{ marginBottom: 22 }}>
        <p className="eyebrow">Hand-picked rules, real counts</p>
        <h1 className="h1">{t("nav.collections")}</h1>
        <p className="lede">
          Editorial collections are filters over the live catalog — the rule and the match count are shown on
          every tile, nothing is padded. Your own collections live further down, stored only in this browser.
        </p>
      </div>

      <div className="grid-3" role="list" aria-label="Editorial collections">
        {EDITORIAL.map((entry) => {
          const Icon = entry.icon;
          const count = counts.get(entry.id) ?? 0;
          return (
            <button
              key={entry.id}
              type="button"
              role="listitem"
              className="category-tile collection-tile"
              aria-pressed={selected === entry.id}
              onClick={() => {
                setSelected(entry.id);
                setShown(24);
              }}
            >
              <Icon size={17} aria-hidden="true" />
              <span className="category-tile-name">{entry.name}</span>
              <span className="category-tile-meta">{entry.note}</span>
              <span className="collection-rule">
                {entry.rule} · {loading ? "…" : `${count} ${count === 1 ? "resource" : "resources"}`}
              </span>
            </button>
          );
        })}
      </div>

      <section className="section" aria-label={active.name}>
        <div className="section-head">
          <div>
            <h2 className="h2">{active.name}</h2>
            <p>
              {active.rule}. Showing {Math.min(shown, activeItems.length)} of {activeItems.length}.
            </p>
          </div>
        </div>
        {loading ? (
          <div className="skeleton-grid" aria-busy="true">
            {Array.from({ length: 6 }, (_, index) => (
              <div className="skeleton" key={index} />
            ))}
          </div>
        ) : activeItems.length === 0 ? (
          <EmptyState
            title="Nothing matches yet"
            message="This collection fills up as soon as its source snapshot lands in the catalog."
          />
        ) : (
          <>
            <ResourceGrid items={activeItems.slice(0, shown)} />
            {shown < activeItems.length && (
              <div className="row" style={{ justifyContent: "center", marginTop: 18 }}>
                <button className="btn btn-sm" onClick={() => setShown((value) => value + 24)}>
                  Show more ({activeItems.length - shown} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </section>

      <section className="section" aria-label="Your collections">
        <div className="section-head">
          <div>
            <h2 className="h2 row" style={{ gap: 8 }}>
              <LibraryBig size={18} aria-hidden="true" /> Your collections
            </h2>
            <p>From your vault in this browser. Add resources from any detail page's Collect button.</p>
          </div>
          <a className="section-link" href={href("/vault")}>
            Manage in Vault
          </a>
        </div>

        <form className="row gap-2" onSubmit={create} style={{ marginBottom: 16 }}>
          <div className="field" style={{ maxWidth: 320, flex: 1 }}>
            <FolderOpen size={15} aria-hidden="true" />
            <input
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              placeholder="New collection name"
              aria-label="New collection name"
            />
          </div>
          <button className="btn btn-sm" type="submit" disabled={!newName.trim()}>
            Create collection
          </button>
        </form>

        {vault.collections.length ? (
          <div className="stack gap-3">
            {vault.collections.map((collection) => (
              <section className="glass-panel" key={collection.id} aria-label={collection.name}>
                <h3 className="h3 row" style={{ gap: 8, marginBottom: 10 }}>
                  <FolderOpen size={15} aria-hidden="true" /> {collection.name}
                  <span className="faint tiny">
                    {collection.items.length} {collection.items.length === 1 ? "item" : "items"}
                  </span>
                </h3>
                {collection.items.length ? (
                  <ResourceGrid items={collection.items} />
                ) : (
                  <p className="small faint">Empty. Add resources from any detail page.</p>
                )}
              </section>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No collections of your own yet"
            message="Create one above, then use the Collect button on any resource to fill it."
            action={
              <a className="btn btn-sm" href={href("/games")}>
                <Gamepad2 size={13} /> Browse games
              </a>
            }
          />
        )}
      </section>
    </div>
  );
}
