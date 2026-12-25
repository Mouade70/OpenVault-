import { Bookmark, Download, FolderOpen, History, Pencil, StickyNote, Tags, Trash2, Upload, X } from "lucide-react";
import { useRef, useState } from "react";
import { AppIcon } from "../components/AppIcon";
import { ResourceGrid } from "../components/ResourceCard";
import { EmptyState } from "../components/States";
import { useData } from "../data/DataContext";
import { useI18n } from "../i18n";
import { relativeTime } from "../lib/format";
import { useSeo } from "../lib/hooks";
import { detailPath, href } from "../lib/router";
import {
  clearDownloads,
  clearHistory,
  deleteCollection,
  exportVault,
  importVault,
  renameCollection,
  resourceKey,
  useVault,
} from "../lib/store";
import { toast } from "../components/Toaster";

type Tab = "bookmarks" | "collections" | "notes" | "downloads" | "history";

export function VaultPage() {
  useSeo(
    "Your vault — OpenVault",
    "Bookmarks, collections, personal notes, tags, download history and search history, stored only in this browser. Export or import the whole vault as JSON.",
  );
  const vault = useVault();
  const { items } = useData();
  const { t } = useI18n();
  const fileInput = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<Tab>("bookmarks");
  const [renaming, setRenaming] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: "bookmarks", label: "Bookmarks", count: vault.bookmarks.length },
    { id: "collections", label: "Collections", count: vault.collections.length },
    { id: "notes", label: "Notes & tags", count: Object.keys(vault.notes).length + Object.keys(vault.tags).length },
    { id: "downloads", label: "Downloads", count: vault.downloads.length },
    { id: "history", label: "Search history", count: vault.history.length },
  ];

  const download = () => {
    const blob = new Blob([exportVault()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `openvault-vault-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast("Vault exported as JSON.", "success");
  };

  const upload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const count = importVault(String(reader.result ?? ""));
        toast(`Imported ${count} record${count === 1 ? "" : "s"}.`, "success");
      } catch (error) {
        toast((error as Error).message, "warning");
      }
    };
    reader.readAsText(file);
  };

  const noteEntries = Object.entries(vault.notes);
  const tagEntries = Object.entries(vault.tags);

  return (
    <div className="container page">
      <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-end", gap: 16, marginBottom: 20 }}>
        <div className="stack gap-2">
          <p className="eyebrow">Stored in this browser only</p>
          <h1 className="h1">{t("nav.vault")}</h1>
          <p className="lede">
            Bookmarks, collections, notes, tags and history. There is no account and no server: clearing site data
            removes the vault, so export a copy if it matters.
          </p>
        </div>
        <div className="row gap-2">
          <button className="btn btn-sm" onClick={download}>
            <Download size={13} /> Export
          </button>
          <button className="btn btn-sm" onClick={() => fileInput.current?.click()}>
            <Upload size={13} /> Import
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) upload(file);
              event.target.value = "";
            }}
          />
        </div>
      </div>

      <div className="seg" role="tablist" aria-label="Vault sections" style={{ marginBottom: 20 }}>
        {tabs.map((entry) => (
          <button
            key={entry.id}
            role="tab"
            aria-selected={tab === entry.id}
            aria-pressed={tab === entry.id}
            onClick={() => setTab(entry.id)}
          >
            {entry.label} {entry.count > 0 ? `(${entry.count})` : ""}
          </button>
        ))}
      </div>

      {tab === "bookmarks" &&
        (vault.bookmarks.length ? (
          <ResourceGrid items={vault.bookmarks} />
        ) : (
          <EmptyState
            title="No bookmarks yet"
            message="Use the bookmark button on any card or detail page."
            action={
              <a className="btn btn-sm" href={href("/explore")}>
                Browse the index
              </a>
            }
          />
        ))}

      {tab === "collections" &&
        (vault.collections.length ? (
          <div className="stack gap-3">
            {vault.collections.map((collection) => (
              <section className="glass-panel" key={collection.id}>
                <div className="row" style={{ justifyContent: "space-between", marginBottom: 10 }}>
                  {renaming === collection.id ? (
                    <form
                      className="row gap-2"
                      onSubmit={(event) => {
                        event.preventDefault();
                        renameCollection(collection.id, draftName);
                        setRenaming(null);
                      }}
                    >
                      <div className="field" style={{ height: 32 }}>
                        <input
                          autoFocus
                          value={draftName}
                          onChange={(event) => setDraftName(event.target.value)}
                          aria-label="Collection name"
                        />
                      </div>
                      <button className="btn btn-sm" type="submit">
                        Save
                      </button>
                      <button className="btn btn-sm btn-ghost" type="button" onClick={() => setRenaming(null)}>
                        <X size={13} />
                      </button>
                    </form>
                  ) : (
                    <h2 className="h3 row" style={{ gap: 8 }}>
                      <FolderOpen size={15} /> {collection.name}
                      <span className="faint tiny">{collection.items.length} items</span>
                    </h2>
                  )}
                  {renaming !== collection.id && (
                    <div className="row gap-1">
                      <button
                        className="icon-btn"
                        aria-label={`Rename ${collection.name}`}
                        onClick={() => {
                          setRenaming(collection.id);
                          setDraftName(collection.name);
                        }}
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        className="icon-btn"
                        aria-label={`Delete ${collection.name}`}
                        onClick={() => deleteCollection(collection.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  )}
                </div>
                {collection.items.length ? (
                  <ResourceGrid items={collection.items} />
                ) : (
                  <p className="small faint">Empty. Add resources from any detail page.</p>
                )}
              </section>
            ))}
          </div>
        ) : (
          <EmptyState title="No collections yet" message="Create one from a resource's Collect button." />
        ))}

      {tab === "notes" &&
        (noteEntries.length || tagEntries.length ? (
          <div className="stack gap-3">
            {noteEntries.map(([key, text]) => {
              const resource = items.find((item) => resourceKey(item) === key);
              return (
                <div className="glass-panel" key={`note-${key}`}>
                  <div className="row" style={{ justifyContent: "space-between", marginBottom: 6 }}>
                    <h3 className="h3 row" style={{ gap: 7 }}>
                      <StickyNote size={14} />{" "}
                      {resource ? (
                        <a href={href(detailPath(resource.source, resource.id))}>{resource.title}</a>
                      ) : (
                        key
                      )}
                    </h3>
                    <span className="tiny faint">{resource?.owner ?? ""}</span>
                  </div>
                  <p className="small" style={{ whiteSpace: "pre-wrap", color: "var(--text-soft)" }}>
                    {text}
                  </p>
                </div>
              );
            })}
            {tagEntries.map(([key, list]) => {
              const resource = items.find((item) => resourceKey(item) === key);
              return (
                <div className="dl-item" key={`tag-${key}`}>
                  {resource && <AppIcon resource={resource} size={30} />}
                  <span className="dl-item-main">
                    <span className="dl-title">{resource?.title ?? key}</span>
                    <span className="dl-sub row" style={{ gap: 4, marginTop: 3 }}>
                      <Tags size={11} />
                      {list.map((tag) => (
                        <span className="tag" key={tag}>
                          {tag}
                        </span>
                      ))}
                    </span>
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyState
            title="No notes or tags yet"
            message="Add a private note or your own tags on any resource detail page."
          />
        ))}

      {tab === "downloads" &&
        (vault.downloads.length ? (
          <div className="stack gap-3">
            <div className="row" style={{ justifyContent: "flex-end" }}>
              <button className="btn btn-sm btn-danger" onClick={() => clearDownloads()}>
                <Trash2 size={13} /> Clear history
              </button>
            </div>
            {vault.downloads.map((entry) => (
              <div className="dl-item" key={entry.id}>
                <span className="dl-kind">{entry.kind}</span>
                <span className="dl-item-main">
                  <span className="dl-title">{entry.title}</span>
                  <span className="dl-sub">
                    started {relativeTime(entry.at)} · {new URL(entry.url).hostname.replace(/^www\./, "")}
                  </span>
                </span>
                <a className="btn btn-sm" href={entry.url} target="_blank" rel="noopener noreferrer">
                  Open
                </a>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState title="No downloads recorded" message="Downloads you start from OpenVault appear here." />
        ))}

      {tab === "history" &&
        (vault.history.length ? (
          <div className="stack gap-2">
            <div className="row" style={{ justifyContent: "flex-end" }}>
              <button className="btn btn-sm btn-danger" onClick={() => clearHistory()}>
                <Trash2 size={13} /> Clear
              </button>
            </div>
            {vault.history.map((entry) => (
              <a className="dl-item" key={entry} href={href(`/search?q=${encodeURIComponent(entry)}`)}>
                <History size={14} style={{ color: "var(--text-faint)" }} />
                <span className="dl-item-main">
                  <span className="dl-title">{entry}</span>
                </span>
              </a>
            ))}
          </div>
        ) : (
          <EmptyState title="No search history" message="Searches you run are kept here for quick recall." />
        ))}

      <div className="notice" style={{ marginTop: 24 }}>
        <Bookmark size={15} />
        <div>
          The vault lives in <code>localStorage</code> under one key. Import merges instead of replacing, so two exports
          can be combined. Removing a bookmark never deletes your notes.
        </div>
      </div>
    </div>
  );
}
