import { Bookmark, Clock, FolderOpen, History, Layers, Trash2, X } from "lucide-react";
import { useState } from "react";
import { ResourceCard, ResourceGrid } from "../components/ResourceCard";
import { EmptyState } from "../components/States";
import { categories } from "../data/categories";
import { useData } from "../data/DataContext";
import { useSeo } from "../lib/hooks";
import { href } from "../lib/router";
import {
  clearHistory,
  deleteCollection,
  resourceKey,
  toggleInCollection,
  useVault,
} from "../lib/store";

export function SavedPage() {
  useSeo("Saved — OpenVault", "Your bookmarks, collections, recently viewed resources and search history. Stored locally in this browser.");
  const vault = useVault();
  const { items } = useData();
  const [tab, setTab] = useState<"bookmarks" | "collections" | "recent" | "history">("bookmarks");

  const counts = {
    bookmarks: vault.bookmarks.length,
    collections: vault.collections.length,
    recent: vault.recent.length,
    history: vault.history.length,
  };

  const stats = [
    { key: "bookmarks", label: "Bookmarks", icon: Bookmark },
    { key: "collections", label: "Collections", icon: FolderOpen },
    { key: "recent", label: "Recently viewed", icon: Clock },
    { key: "history", label: "Search history", icon: History },
  ] as const;

  return (
    <div className="container page">
      <div className="stack gap-2" style={{ marginBottom: 22 }}>
        <h1 className="h1">Saved</h1>
        <p className="lede">
          Everything here lives in this browser’s local storage. No account, no server, no tracking.
        </p>
      </div>

      <div className="row" style={{ marginBottom: 22, gap: 4 }}>
        {stats.map((entry) => (
          <button
            key={entry.key}
            className="chip"
            aria-pressed={tab === entry.key}
            onClick={() => setTab(entry.key)}
          >
            <entry.icon size={12} /> {entry.label} <span className="faint">{counts[entry.key]}</span>
          </button>
        ))}
      </div>

      <h2 className="sr-only">{stats.find((entry) => entry.key === tab)?.label}</h2>

      {tab === "bookmarks" &&
        (vault.bookmarks.length ? (
          <ResourceGrid items={vault.bookmarks} />
        ) : (
          <EmptyState
            title="No bookmarks yet"
            message="Tap the bookmark icon on any card. Bookmarks open even without a network connection."
            action={
              <a className="btn btn-sm" href={href("/explore")}>
                Explore resources
              </a>
            }
          />
        ))}

      {tab === "collections" &&
        (vault.collections.length ? (
          <div className="stack gap-4">
            {vault.collections.map((collection) => (
              <section key={collection.id} className="card" style={{ padding: 18 }}>
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <div>
                    <h2 className="h3">{collection.name}</h2>
                    <p className="small faint">
                      {collection.items.length} item{collection.items.length === 1 ? "" : "s"} · created{" "}
                      {new Date(collection.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <button className="btn btn-sm btn-danger" onClick={() => deleteCollection(collection.id)}>
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
                {collection.items.length ? (
                  <div className="row" style={{ marginTop: 12 }}>
                    {collection.items.map((item) => (
                      <span className="chip" key={resourceKey(item)}>
                        <a href={href(`/r/${item.source}/${encodeURIComponent(item.id)}`)}>{item.title}</a>
                        <button
                          aria-label={`Remove ${item.title} from ${collection.name}`}
                          onClick={() => toggleInCollection(collection.id, item)}
                        >
                          <X size={11} />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="small muted" style={{ marginTop: 10 }}>
                    Empty. Open any resource and use <strong>Collect</strong> to add it here.
                  </p>
                )}
              </section>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No collections"
            message="Open a resource, press “Collect”, and group it into a named collection — a reading list, a stack you are evaluating, or a share-out for your team."
            action={
              <a className="btn btn-sm" href={href("/search")}>
                Find a resource
              </a>
            }
          />
        ))}

      {tab === "recent" &&
        (vault.recent.length ? (
          <div className="grid">
            {vault.recent.slice(0, 8).map((item) => (
              <ResourceCard key={resourceKey(item)} resource={item} />
            ))}
          </div>
        ) : (
          <EmptyState title="Nothing viewed yet" message="Resources you open will appear here." />
        ))}

      {tab === "history" &&
        (vault.history.length ? (
          <div className="stack gap-4">
            <div className="row">
              {vault.history.map((entry) => (
                <a key={entry} className="chip" href={href(`/search?q=${encodeURIComponent(entry)}`)}>
                  {entry}
                </a>
              ))}
            </div>
            <button className="btn btn-sm" style={{ alignSelf: "flex-start" }} onClick={clearHistory}>
              <Trash2 size={13} /> Clear history
            </button>
          </div>
        ) : (
          <EmptyState title="No searches yet" message="Search terms are stored locally so you can pick up where you left off." />
        ))}

      <section className="section">
        <div className="section-head">
          <div>
            <h2 className="h2">Keep exploring</h2>
            <p>{items.length.toLocaleString()} records in the current index.</p>
          </div>
          <a className="section-link" href={href("/trending")}>
            <Layers size={13} /> Trending
          </a>
        </div>
        <div className="row">
          {categories.slice(0, 6).map((category) => (
            <a key={category.id} className="chip" href={href(category.path)}>
              {category.short}
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
