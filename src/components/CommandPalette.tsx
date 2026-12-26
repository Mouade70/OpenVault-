import {
  ArrowRight,
  Bot,
  Bookmark,
  Clock,
  CornerDownLeft,
  Download,
  FileText,
  Gamepad2,
  GitCompare,
  HeartPulse,
  Joystick,
  Moon,
  Repeat,
  Search,
  Store,
  X,
  TrendingUp,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useData } from "../data/DataContext";
import { detailPath, navigate } from "../lib/router";
import { searchLocal } from "../lib/search";
import { addHistory, clearHistory, useVault } from "../lib/store";
import { sourceLabel, KIND_META } from "./ResourceCard";
import { GlassSurface } from "./Glass";

interface Command {
  label: string;
  hint?: string;
  icon: LucideIcon;
  to?: string;
  action?: () => void;
}

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { items, loading } = useData();
  const vault = useVault();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const results = useMemo(() => (query.trim() ? searchLocal(query, 8) : []), [query, items]);

  const commands: Command[] = useMemo(
    () => [
      { label: "Trending projects and models", to: "/trending", icon: TrendingUp },
      { label: "AI discovery and model explorer", to: "/ai", icon: Bot },
      { label: "App Store", hint: "Curated open-source apps", to: "/store", icon: Store },
      { label: "Games and deals", hint: "Free games, indie picks, store discounts", to: "/games", icon: Gamepad2 },
      { label: "PlayStation PS5 and PS4 games and homebrew", to: "/playstation", icon: Joystick },
      { label: "Prompt workspace", to: "/prompts", icon: FileText },
      { label: "Developer toolkit", hint: "12 local utilities", to: "/toolkit", icon: Wrench },
      { label: "Download center", to: "/downloads", icon: Download },
      { label: "Compare resources", to: "/compare", icon: GitCompare },
      { label: "Open-source alternatives", to: "/alternatives", icon: Repeat },
      { label: "Resource health", to: "/health", icon: HeartPulse },
      { label: "Your vault", hint: "Bookmarks, notes, collections", to: "/vault", icon: Bookmark },
      { label: "Browse every category", to: "/explore", icon: ArrowRight },
      {
        label: "Switch theme",
        hint: "Light or dark",
        icon: Moon,
        action: () => window.dispatchEvent(new Event("openvault:theme")),
      },
    ],
    [],
  );

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActive(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = previous;
    };
  }, [open]);

  useEffect(() => setActive(0), [query]);

  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active]);

  if (!open) return null;

  const run = (command: Command) => {
    if (query.trim().length > 1) addHistory(query);
    onClose();
    if (command.action) command.action();
    else if (command.to) navigate(command.to);
  };

  const go = (to: string) => {
    if (query.trim().length > 1) addHistory(query);
    onClose();
    navigate(to);
  };

  const total = results.length + commands.length + (query.trim() ? 1 : 0);

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((value) => (value + 1) % Math.max(total, 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((value) => (value - 1 + total) % Math.max(total, 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (results.length && active < results.length) {
        const resource = results[active];
        go(detailPath(resource.source, resource.id));
      } else if (active < results.length + commands.length) {
        run(commands[active - results.length]);
      } else if (query.trim()) {
        go(`/search?q=${encodeURIComponent(query.trim())}`);
      }
    } else if (event.key === "Tab") {
      const root = event.currentTarget as HTMLElement;
      const focusable = [...root.querySelectorAll<HTMLElement>('button, input, [href], [tabindex]:not([tabindex="-1"])')];
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  };

  return (
    <div className="overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <GlassSurface className="palette glass-chrome" contentClassName="palette-content" role="dialog" aria-modal="true" aria-label="Search OpenVault" onKeyDown={onKeyDown}>
        <div className="palette-input">
          <Search size={17} />
          <input
            ref={inputRef}
            value={query}
            placeholder="Search resources, or jump to a page…"
            aria-label="Search query"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-listbox"
            aria-activedescendant={`palette-option-${active}`}
            autoComplete="off"
            onChange={(event) => setQuery(event.target.value)}
          />
          {query ? (
            <button
              type="button"
              className="field-clear"
              aria-label="Clear search"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
            >
              <X size={14} />
            </button>
          ) : (
            <kbd>Esc</kbd>
          )}
        </div>

        <div className="palette-results" ref={listRef} role="listbox" id="palette-listbox" aria-label="Results">
          {loading && <div className="palette-item muted small">Loading the local index…</div>}

          {!query && vault.history.length > 0 && (
            <>
              <div className="palette-group row" style={{ justifyContent: "space-between" }}>
                <span>Recent searches</span>
                <button className="tiny muted" onClick={clearHistory}>
                  Clear
                </button>
              </div>
              {vault.history.slice(0, 4).map((entry) => (
                <button key={entry} className="palette-item" onClick={() => setQuery(entry)}>
                  <span className="palette-icon" aria-hidden="true"><Clock size={15} /></span>
                  <span className="palette-item-main">
                    <span className="palette-item-title">{entry}</span>
                  </span>
                </button>
              ))}
            </>
          )}

          {query.trim() && results.length === 0 && !loading && (
            <div className="palette-item muted small">
              No local match. Press Enter to search GitHub and Hugging Face live.
            </div>
          )}

          {results.length > 0 && <div className="palette-group">Resources</div>}
          {results.map((resource, index) => {
            const Icon = KIND_META[resource.kind]?.icon ?? Search;
            return (
              <button
                key={`${resource.source}:${resource.id}`}
                id={`palette-option-${index}`}
                role="option"
                aria-selected={active === index}
                data-index={index}
                data-active={active === index}
                className="palette-item"
                onMouseEnter={() => setActive(index)}
                onClick={() => go(detailPath(resource.source, resource.id))}
              >
                {resource.icon ? (
                  <img className="palette-thumb" src={resource.icon} alt="" loading="lazy" decoding="async" />
                ) : (
                  <span className="palette-icon" aria-hidden="true">
                    <Icon size={15} />
                  </span>
                )}
                <span className="palette-item-main">
                  <span className="palette-item-title">
                    {resource.owner ? `${resource.owner} / ${resource.title}` : resource.title}
                  </span>
                  <span className="palette-item-sub">
                    {sourceLabel(resource)} · {resource.tags.slice(0, 3).join(" · ") || resource.description}
                  </span>
                </span>
              </button>
            );
          })}

          <div className="palette-group">{query.trim() ? "Go to" : "Commands"}</div>
          {commands.map((command, index) => {
            const position = results.length + index;
            const Icon = command.icon;
            return (
              <button
                key={command.label}
                id={`palette-option-${position}`}
                role="option"
                aria-selected={active === position}
                data-index={position}
                data-active={active === position}
                className="palette-item"
                onMouseEnter={() => setActive(position)}
                onClick={() => run(command)}
              >
                <span className="palette-icon" aria-hidden="true">
                  <Icon size={15} />
                </span>
                <span className="palette-item-main">
                  <span className="palette-item-title">{command.label}</span>
                  {command.hint && <span className="palette-item-sub">{command.hint}</span>}
                </span>
              </button>
            );
          })}

          {query.trim() && (
            <button
              id={`palette-option-${total - 1}`}
              role="option"
              aria-selected={active === total - 1}
              data-index={total - 1}
              data-active={active === total - 1}
              className="palette-item"
              onMouseEnter={() => setActive(total - 1)}
              onClick={() => go(`/search?q=${encodeURIComponent(query.trim())}`)}
            >
              <span className="palette-icon" aria-hidden="true">
                <Search size={15} />
              </span>
              <span className="palette-item-main">
                <span className="palette-item-title">Search everywhere for “{query.trim()}”</span>
                <span className="palette-item-sub">Includes live GitHub and Hugging Face results</span>
              </span>
            </button>
          )}
        </div>

        <div className="palette-foot">
          <span>
            <CornerDownLeft size={11} /> open
          </span>
          <span>Arrow keys navigate</span>
          <span>Esc close</span>
        </div>
      </GlassSurface>
    </div>
  );
}
