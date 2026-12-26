import { Check, Copy, FileText, Plus, Search, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import { EmptyState } from "../components/States";
import { Markdown } from "../components/Markdown";
import { SaveButton } from "../components/ResourceCard";
import { useData } from "../data/DataContext";
import { useI18n } from "../i18n";
import { useCopy, useSeo } from "../lib/hooks";
import { detailPath, href } from "../lib/router";
import { searchWithin } from "../lib/search";
import { resourceKey, setNote, useVault } from "../lib/store";
import { toast } from "../components/Toaster";
import type { Resource } from "../lib/types";

function words(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

export function PromptsPage() {
  useSeo(
    "Prompt & agent workspace — OpenVault",
    "Original prompt templates with a local playground. Edit, copy and save prompts; nothing leaves your browser.",
  );
  const { items, loading } = useData();
  const { t } = useI18n();
  const vault = useVault();
  const [copied, copy] = useCopy();
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState("all");
  const [draft, setDraft] = useState("");
  const [active, setActive] = useState<Resource | null>(null);
  const [preview, setPreview] = useState(false);

  const prompts = useMemo(() => items.filter((item) => typeof item.text === "string" && item.text.length > 40), [items]);

  const tags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const prompt of prompts) for (const entry of prompt.tags) counts.set(entry, (counts.get(entry) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);
  }, [prompts]);

  const filtered = useMemo(() => {
    let list = query.trim() ? searchWithin(prompts, query, 60) : prompts;
    if (tag !== "all") list = list.filter((prompt) => prompt.tags.includes(tag));
    return list;
  }, [prompts, query, tag]);

  const pick = (prompt: Resource) => {
    setActive(prompt);
    const saved = vault.notes[resourceKey(prompt)];
    setDraft(saved ?? prompt.text ?? "");
  };

  const savedDraft = active ? vault.notes[resourceKey(active)] : undefined;
  const changed = active ? draft !== (savedDraft ?? active.text ?? "") : false;

  return (
    <div className="container page">
      <div className="stack gap-2" style={{ marginBottom: 22 }}>
        <p className="eyebrow">Write once, reuse everywhere</p>
        <h1 className="h1">{t("nav.prompts")}</h1>
        <p className="lede">
          {prompts.length} original prompts written for this index. The playground is local: your edits stay in this
          browser, and no model is called from this site.
        </p>
      </div>

      <div className="playground-grid">
        <div>
          <div className="toolbar">
            <div className="field">
              <Search size={15} aria-hidden="true" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search prompts…"
                aria-label="Search prompts"
              />
            </div>
            <select className="select" value={tag} onChange={(event) => setTag(event.target.value)} aria-label="Prompt tag">
              <option value="all">All tags</option>
              {tags.map(([entry, count]) => (
                <option key={entry} value={entry}>
                  {entry} ({count})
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
          ) : filtered.length === 0 ? (
            <EmptyState title={t("state.noResults")} message={t("state.noResultsBody")} />
          ) : (
            <div className="grid">
              {filtered.map((prompt) => (
                <article className="card prompt-card" key={resourceKey(prompt)}>
                  <div className="card-head">
                    <span className="badge badge-curated">
                      <Sparkles size={11} /> Prompt
                    </span>
                    <span className="card-owner">{prompt.tags.slice(0, 2).join(" · ")}</span>
                  </div>
                  <h3 className="card-title">{prompt.title}</h3>
                  <p className="card-desc">{prompt.description}</p>
                  <pre className="prompt-text">{prompt.text}</pre>
                  <div className="row gap-2" style={{ marginTop: "auto" }}>
                    <button className="btn btn-sm" onClick={() => pick(prompt)}>
                      <FileText size={13} /> {t("labels.playground")}
                    </button>
                    <button className="btn btn-sm" onClick={() => copy(prompt.text ?? "")}>
                      {copied ? <Check size={13} /> : <Copy size={13} />} {t("labels.copyPrompt")}
                    </button>
                    {vault.notes[resourceKey(prompt)] && <span className="tiny faint">edited copy saved</span>}
                  </div>
                  <SaveButton resource={prompt} />
                </article>
              ))}
            </div>
          )}
        </div>

        <aside className="aside-card" aria-label="Prompt playground">
          <h2 className="aside-title">{t("labels.playground")}</h2>
          <div className="stack gap-2">
            <div className="field" style={{ height: 34 }}>
              <input
                value={active?.title ?? ""}
                onChange={(event) =>
                  setActive((current) =>
                    current ? { ...current, title: event.target.value } : current,
                  )
                }
                placeholder="Untitled prompt"
                aria-label="Prompt title"
              />
            </div>
            <div className="row gap-2" role="tablist" aria-label="Prompt editor mode">
              <button className={`btn btn-sm${preview ? " btn-ghost" : ""}`} onClick={() => setPreview(false)} aria-pressed={!preview}>
                Write
              </button>
              <button className={`btn btn-sm${preview ? "" : " btn-ghost"}`} onClick={() => setPreview(true)} aria-pressed={preview}>
                Preview
              </button>
            </div>
            {preview ? (
              draft.trim() ? (
                <Markdown text={draft} />
              ) : (
                <p className="small faint">Nothing to preview yet — write some Markdown first.</p>
              )
            ) : (
              <textarea
                className="tool-area"
                style={{ minHeight: 220 }}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="Paste or write a prompt… Markdown supported."
                aria-label="Prompt text"
              />
            )}
            <p className="tiny faint">
              {draft.length} characters · {words(draft)} words · ≈{Math.ceil(draft.length / 4)} tokens (rough estimate)
            </p>
            <div className="row gap-2">
              <button
                className="btn btn-sm"
                onClick={() => {
                  copy(draft);
                }}
                disabled={!draft}
              >
                <Copy size={13} /> {t("action.copy")}
              </button>
              <button
                className="btn btn-sm btn-primary"
                disabled={!active || !draft || !changed}
                onClick={() => {
                  if (!active) return;
                  setNote(active, draft);
                  toast("Your edited copy is saved in this browser.", "success");
                }}
              >
                Save edit
              </button>
              <button
                className="btn btn-sm btn-ghost"
                onClick={() => {
                  setActive(null);
                  setDraft("");
                }}
              >
                <Plus size={13} /> New
              </button>
            </div>
            {active && (
              <p className="tiny faint">
                Based on{" "}
                <a style={{ color: "var(--link)" }} href={href(detailPath(active.source, active.id))}>
                  {active.title}
                </a>
                . Saving stores a personal copy; the original prompt is unchanged.
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
