import {
  ArrowLeft,
  ArrowUpRight,
  Bookmark,
  Boxes,
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FolderPlus,
  GitCompare,
  Github,
  GitFork,
  Heart,
  HeartPulse,
  Link2,
  Plus,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  StickyNote,
  Tags,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { ErrorState, LoadingGrid } from "../components/States";
import { Markdown } from "../components/Markdown";
import { formatPrice, KIND_META, DownloadRow, PriceRow, priced, ResourceCard, savingsPercent, sourceLabel, SourceBadge } from "../components/ResourceCard";
import { AppIcon } from "../components/AppIcon";
import { categoryById } from "../data/categories";
import { useData } from "../data/DataContext";
import { useI18n } from "../i18n";
import { compact, hostOf, relativeTime } from "../lib/format";
import { healthOf, loadHealth } from "../lib/health";
import { useAsync, useCopy, useSeo } from "../lib/hooks";
import { cloneCommand, formatBytes, getLatestRelease, getReadme, isRepoName, zipUrl } from "../lib/releases";
import { resolveResource } from "../lib/resolve";
import { href, navigate } from "../lib/router";
import { similarTo } from "../lib/search";
import {
  addDownload,
  addRecent,
  createCollection,
  isBookmarked,
  resourceKey,
  setNote,
  setPersonalTags,
  toggleBookmark,
  toggleInCollection,
  useVault,
} from "../lib/store";
import { toast } from "../components/Toaster";

export function DetailPage({ source, id }: { source: string; id: string }) {
  const { items } = useData();
  const { t } = useI18n();
  const vault = useVault();
  const [copied, copy] = useCopy();
  const [newCollection, setNewCollection] = useState("");
  const [showCollections, setShowCollections] = useState(false);
  const [noteDraft, setNoteDraft] = useState<string | null>(null);
  const [tagDraft, setTagDraft] = useState<string | null>(null);
  const [readmeRaw, setReadmeRaw] = useState(false);
  const [promptRaw, setPromptRaw] = useState(false);

  const local = items.find((item) => item.source === source && item.id === id);
  const remote = useAsync(
    async () => (local ? local : resolveResource(source, id)),
    [source, id, local?.id],
  );

  const resource = local ?? remote.data;
  const saved = resource ? isBookmarked(vault, resource) : false;
  const category = resource ? categoryById[resource.category] : undefined;
  const kind = resource ? KIND_META[resource.kind] : undefined;

  const repo = useMemo(() => {
    if (!resource) return null;
    if (resource.source === "github" && isRepoName(resource.id)) return resource.id;
    return isRepoName(resource.repo) ? resource.repo : null;
  }, [resource]);

  const releases = useAsync(async () => (repo ? getLatestRelease(repo) : null), [repo]);
  const readme = useAsync(async () => (repo ? getReadme(repo) : null), [repo]);
  const health = useAsync(() => loadHealth(), []);
  const healthEntry = resource && health.data ? healthOf(health.data, resource.url) : undefined;

  useSeo(
    resource ? `${resource.owner ? resource.owner + " / " : ""}${resource.title} — OpenVault` : "Resource — OpenVault",
    resource?.description,
  );

  useEffect(() => {
    if (resource) addRecent(resource);
  }, [resource?.source, resource?.id]);

  const related = resource ? similarTo(resource, items, 3) : [];

  if (!resource && (remote.error || !remote.loading)) {
    return (
      <div className="container page">
        <ErrorState message={remote.error ?? "This resource could not be found."} onRetry={remote.reload} />
        <div className="row" style={{ marginTop: 20 }}>
          <button className="btn btn-sm" onClick={() => navigate("/search")}>
            <ArrowLeft size={13} /> Back to search
          </button>
        </div>
      </div>
    );
  }

  if (!resource) {
    return (
      <div className="container page">
        <LoadingGrid count={2} />
      </div>
    );
  }

  const pageUrl = window.location.href;
  const note = vault.notes[resourceKey(resource)] ?? "";
  const personalTags = vault.tags[resourceKey(resource)] ?? [];

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: resource.title, text: resource.description, url: pageUrl });
        return;
      } catch {
        /* cancelled — fall through to copy */
      }
    }
    copy(pageUrl);
  };

  const startDownload = (title: string, url: string, kindOf: "zip" | "asset" | "release" | "clone", size?: number) => {
    addDownload({ title, url, kind: kindOf, size, source: repo ?? undefined });
    if (kindOf === "clone") {
      copy(url);
      toast("Clone command copied.", "success");
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
    toast("Download handed to your browser. Progress is not observable from this page.", "info");
  };

  const stats: { label: string; value: string }[] = [];
  if (typeof resource.stars === "number") stats.push({ label: "Stars", value: compact(resource.stars) });
  if (typeof resource.forks === "number") stats.push({ label: "Forks", value: compact(resource.forks) });
  if (typeof resource.downloads === "number") stats.push({ label: "Downloads", value: compact(resource.downloads) });
  if (typeof resource.likes === "number") stats.push({ label: "Likes", value: compact(resource.likes) });
  if (resource.language) stats.push({ label: "Language", value: resource.language });
  if (resource.license) stats.push({ label: "License", value: resource.license });
  if (resource.updated) stats.push({ label: "Last updated", value: relativeTime(resource.updated) });
  if (resource.created) stats.push({ label: "Created", value: relativeTime(resource.created) });
  if (resource.ratingText) stats.push({ label: "Rating", value: resource.ratingText });
  else if (typeof resource.rating === "number") stats.push({ label: "Rating", value: String(resource.rating) });
  if (typeof resource.metacritic === "number") stats.push({ label: "Metacritic", value: String(resource.metacritic) });
  if (resource.version) stats.push({ label: "Version", value: resource.version });
  if (resource.firmware) stats.push({ label: "Firmware", value: resource.firmware });

  return (
    <div className="container page">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <a href={href("/")}>Home</a> /<a href={href(category?.path ?? "/explore")}>{category?.title ?? "Explore"}</a> /
        <span className="truncate" style={{ maxWidth: 240 }}>
          {resource.title}
        </span>
      </nav>

      {resource.kind === "game" && (resource.screenshots?.[0] ?? resource.icon) && (
        <figure className="detail-media">
          <img
            className="detail-cover"
            src={resource.screenshots?.[0] ?? resource.icon}
            alt=""
            decoding="async"
          />
          {resource.screenshots && resource.screenshots.length > 1 && (
            <div className="detail-thumbs" aria-hidden="true">
              {resource.screenshots.slice(1, 5).map((shot) => (
                <img key={shot} src={shot} alt="" loading="lazy" decoding="async" />
              ))}
            </div>
          )}
        </figure>
      )}

      <div className="detail-grid">
        <div>
          <div className="row" style={{ marginBottom: 12 }}>
            <SourceBadge resource={resource} />
            {kind && <span className="badge">{kind.label}</span>}
            {resource.curated && (
              <span className="badge badge-curated">
                <Sparkles size={11} /> Hand-picked
              </span>
            )}
            {typeof resource.starsDelta === "number" && resource.starsDelta > 0 && (
              <span className="badge badge-good">
                <Star size={11} /> +{compact(resource.starsDelta)} since last snapshot
              </span>
            )}
            {healthEntry && (
              <span className={`badge ${healthEntry.ok ? "badge-good" : "badge-bad"}`} title={healthEntry.note}>
                <HeartPulse size={11} /> {healthEntry.ok ? "Link reachable" : `Link failed (${healthEntry.status ?? "no response"})`}
              </span>
            )}
            {resource.archived && <span className="badge badge-warn">Archived upstream</span>}
          </div>

          <div className="row" style={{ alignItems: "flex-start", gap: 14 }}>
            {(resource.kind === "app" || resource.icon) && resource.kind !== "game" && (
              <AppIcon resource={resource} size={62} />
            )}
            <div style={{ minWidth: 0 }}>
              <h1 className="detail-title">{resource.title}</h1>
              {resource.owner && (
                <p className="small muted" style={{ marginTop: 6 }}>
                  by <span className="strong" style={{ color: "var(--text-soft)" }}>{resource.owner}</span>
                  {resource.kind === "space" && resource.runtime ? ` · runs on ${resource.runtime}` : ""}
                </p>
              )}
            </div>
          </div>

          <p className="detail-desc">{resource.description}</p>

          <div style={{ marginTop: 12 }}>
            <PriceRow resource={resource} showRating />
            <DownloadRow resource={resource} />
          </div>

          {resource.story && resource.story !== resource.description && (
            <section style={{ marginTop: 20 }}>
              <h2 className="aside-title">Story / overview</h2>
              <p className="detail-desc">{resource.story}</p>
            </section>
          )}

          {resource.requirements && (
            <section style={{ marginTop: 16 }}>
              <h2 className="aside-title">System requirements</h2>
              <p className="small muted" style={{ whiteSpace: "pre-line" }}>
                {typeof resource.requirements === "string"
                  ? resource.requirements
                  : Object.entries(resource.requirements)
                      .filter(([, v]) => v)
                      .map(([k, v]) => `${k}: ${v}`)
                      .join("\n")}
              </p>
            </section>
          )}

          {resource.tags.length > 0 && (
            <div className="row" style={{ marginTop: 16 }}>
              {resource.tags.map((tag) => (
                <a key={tag} className="tag" href={href(`/search?q=${encodeURIComponent(tag)}`)} style={{ padding: "4px 8px" }}>
                  <Tags size={11} style={{ display: "inline", verticalAlign: -1, marginRight: 3 }} />
                  {tag}
                </a>
              ))}
            </div>
          )}

          {resource.platforms && resource.platforms.length > 0 && (
            <div className="row" style={{ marginTop: 12 }}>
              <span className="tiny faint">Platforms:</span>
              {resource.platforms.map((platform) => (
                <span className="platform-chip" key={platform}>
                  {platform}
                </span>
              ))}
            </div>
          )}

          <div className="row gap-3" style={{ marginTop: 22 }}>
            <a className="btn btn-primary" href={resource.url} target="_blank" rel="noopener noreferrer">
              {resource.source === "github" ? <Github size={14} /> : <ExternalLink size={14} />}
              Open original <ArrowUpRight size={13} />
            </a>
            <button className="btn" onClick={() => toggleBookmark(resource)} aria-pressed={saved}>
              <Bookmark size={14} fill={saved ? "currentColor" : "none"} /> {saved ? t("action.saved") : t("action.save")}
            </button>
            <button className="btn" onClick={() => copy(pageUrl)}>
              {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? t("action.copied") : t("action.copyLink")}
            </button>
            <button className="btn" onClick={() => navigate(`/compare?ids=${encodeURIComponent(resourceKey(resource))}`)}>
              <GitCompare size={14} /> {t("action.compare")}
            </button>
            <button className="btn" onClick={share}>
              <Share2 size={14} /> Share
            </button>
            <button className="btn" onClick={() => setShowCollections((value) => !value)} aria-expanded={showCollections}>
              <FolderPlus size={14} /> Collect
            </button>
          </div>

          {showCollections && (
            <div className="aside-card" style={{ marginTop: 16, position: "static" }}>
              <h2 className="aside-title">Add to a collection</h2>
              {vault.collections.length === 0 && (
                <p className="small muted" style={{ marginBottom: 10 }}>
                  No collections yet. Collections are stored in this browser only.
                </p>
              )}
              <div className="stack gap-2">
                {vault.collections.map((collection) => {
                  const inCollection = collection.items.some((item) => resourceKey(item) === resourceKey(resource));
                  return (
                    <label key={collection.id} className="row small" style={{ gap: 8, cursor: "pointer" }}>
                      <input type="checkbox" checked={inCollection} onChange={() => toggleInCollection(collection.id, resource)} />
                      {collection.name}
                      <span className="faint">({collection.items.length})</span>
                    </label>
                  );
                })}
              </div>
              <form
                className="row"
                style={{ marginTop: 12 }}
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!newCollection.trim()) return;
                  const created = createCollection(newCollection);
                  toggleInCollection(created, resource);
                  setNewCollection("");
                }}
              >
                <div className="field" style={{ flex: 1, height: 34 }}>
                  <input
                    value={newCollection}
                    onChange={(event) => setNewCollection(event.target.value)}
                    placeholder="New collection name"
                    aria-label="New collection name"
                  />
                </div>
                <button className="btn btn-sm" type="submit">
                  <Plus size={13} /> Create
                </button>
              </form>
            </div>
          )}

          {stats.length > 0 && (
            <dl className="detail-stats">
              {stats.map((stat) => (
                <div className="detail-stat" key={stat.label}>
                  <dt>{stat.label}</dt>
                  <dd>{stat.value}</dd>
                </div>
              ))}
            </dl>
          )}

          {resource.pipeline && (
            <p className="small muted" style={{ marginTop: 14 }}>
              Pipeline: <span className="strong" style={{ color: "var(--text-soft)" }}>{resource.pipeline}</span>
              {resource.library ? ` · Library: ${resource.library}` : ""}
            </p>
          )}

          {resource.text && (
            <section style={{ marginTop: 28 }}>
              <div className="section-head" style={{ marginBottom: 10 }}>
                <h2 className="h2">Prompt text</h2>
                <div className="row gap-2">
                  <button className="btn btn-sm btn-ghost" onClick={() => setPromptRaw((value) => !value)} aria-pressed={promptRaw}>
                    {promptRaw ? "Rendered" : "Raw"}
                  </button>
                  <button className="btn btn-sm" onClick={() => copy(resource.text ?? "")}>
                    <Copy size={13} /> {t("labels.copyPrompt")}
                  </button>
                </div>
              </div>
              {promptRaw ? <pre className="readme">{resource.text}</pre> : <Markdown text={resource.text} repo={repo} />}
              <p className="tiny faint" style={{ marginTop: 8 }}>
                Rendered as GitHub-flavored Markdown. Open each prompt in the workspace to edit a private copy.
              </p>
            </section>
          )}

          {repo && (
            <section style={{ marginTop: 32 }}>
              <div className="section-head" style={{ marginBottom: 12 }}>
                <div>
                  <h2 className="h2">Download &amp; releases</h2>
                  <p>Downloads are served by GitHub. OpenVault never hosts binaries.</p>
                </div>
                <a className="section-link" href={`https://github.com/${repo}/releases`} target="_blank" rel="noopener noreferrer">
                  All releases <ArrowUpRight size={12} />
                </a>
              </div>

              <div className="row gap-3">
                <button className="btn btn-sm" onClick={() => startDownload(`${resource.title} — source ZIP`, zipUrl(repo), "zip")}>
                  <Download size={13} /> Source ZIP
                </button>
                <button className="btn btn-sm" onClick={() => startDownload(`${resource.title} — clone`, cloneCommand(repo), "clone")}>
                  <Link2 size={13} /> Copy clone command
                </button>
                <a
                  className="btn btn-sm"
                  href={`https://github.com/${repo}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => addDownload({ title: `${resource.title} — repository`, url: `https://github.com/${repo}`, kind: "release", source: repo })}
                >
                  <Github size={13} /> Repository
                </a>
              </div>

              <div className="code-block" style={{ marginTop: 12 }}>
                {cloneCommand(repo)}
              </div>

              <div style={{ marginTop: 18 }}>
                {releases.loading ? (
                  <p className="small faint">Checking releases…</p>
                ) : releases.data ? (
                  <div className="stack gap-2">
                    <div className="row gap-2">
                      <span className="badge badge-good">{releases.data.tag}</span>
                      <span className="small faint">
                        {releases.data.name} · {relativeTime(releases.data.publishedAt)}
                      </span>
                    </div>
                    {releases.data.assets.length === 0 ? (
                      <p className="small faint">This release has no downloadable assets; use the source ZIP or build from source.</p>
                    ) : (
                      releases.data.assets.slice(0, 8).map((asset) => (
                        <div className="dl-item" key={asset.url}>
                          <span className="dl-kind">asset</span>
                          <span className="dl-item-main">
                            <span className="dl-title">{asset.name}</span>
                            <span className="dl-sub">{formatBytes(asset.size)} · {asset.downloadCount} downloads reported</span>
                          </span>
                          <button className="btn btn-sm" onClick={() => startDownload(asset.name, asset.url, "asset", asset.size)}>
                            <Download size={12} /> Get
                          </button>
                        </div>
                      ))
                    )}
                    <p className="tiny faint">
                      Checksums are published by maintainers on the release page when they choose to. OpenVault does not
                      compute or vouch for them.
                    </p>
                  </div>
                ) : (
                  <p className="small faint">No GitHub release published. The source archive is the only direct download.</p>
                )}
              </div>
            </section>
          )}

          {repo && (
            <section style={{ marginTop: 32 }}>
              <div className="section-head" style={{ marginBottom: 10 }}>
                <div>
                  <h2 className="h2">README</h2>
                  <p>Rendered from the repository's default branch, like GitHub renders it.</p>
                </div>
                <div className="row gap-2">
                  {readme.data && (
                    <button className="btn btn-sm btn-ghost" onClick={() => setReadmeRaw((value) => !value)} aria-pressed={readmeRaw}>
                      {readmeRaw ? "Rendered" : "Raw"}
                    </button>
                  )}
                  {readme.data && (
                    <a className="section-link" href={readme.data.url} target="_blank" rel="noopener noreferrer">
                      Open on GitHub <ArrowUpRight size={12} />
                    </a>
                  )}
                </div>
              </div>
              {readme.loading ? (
                <p className="small faint">Loading README…</p>
              ) : readme.data ? (
                <>
                  {readmeRaw ? (
                    <pre className="readme">{readme.data.text}</pre>
                  ) : (
                    <Markdown text={readme.data.text} repo={repo} basePath={readme.data.basePath} />
                  )}
                  {readme.data.truncated && (
                    <p className="tiny faint" style={{ marginTop: 8 }}>
                      Preview truncated for size — open it on GitHub for the full README.
                    </p>
                  )}
                </>
              ) : (
                <p className="small faint">No README could be read from the API.</p>
              )}
            </section>
          )}

          {resource.category === "hacking" && (
            <div className="notice" style={{ marginTop: 22 }}>
              <ShieldAlert size={15} />
              <div>
                <strong style={{ color: "var(--text)" }}>Use responsibly.</strong> This project is indexed for
                defensive security, education and authorized testing. OpenVault does not audit, endorse or execute
                third-party code. Review the license and source before running anything.
              </div>
            </div>
          )}

          {related.length > 0 && (
            <section style={{ marginTop: 40 }}>
              <div className="section-head" style={{ marginBottom: 14 }}>
                <div>
                  <h2 className="h2">Similar projects</h2>
                  <p>Calculated from shared tags and category — not an upstream recommendation.</p>
                </div>
                <a className="section-link" href={href(category?.path ?? "/explore")}>
                  More in {category?.title ?? "Explore"} <ArrowLeft size={12} style={{ transform: "rotate(180deg)" }} />
                </a>
              </div>
              <div className="grid">
                {related.map((item) => (
                  <ResourceCard key={resourceKey(item)} resource={item} />
                ))}
              </div>
            </section>
          )}
        </div>

        <aside>
          <div className="aside-card">
            <h2 className="aside-title">Source &amp; metadata</h2>
            <dl>
              <div className="kv">
                <dt>Source</dt>
                <dd>{sourceLabel(resource)}</dd>
              </div>
              {typeof priced(resource).price === "number" && (
                <div className="kv">
                  <dt>Price</dt>
                  <dd>
                    {formatPrice(priced(resource).price as number)}
                    {typeof priced(resource).normalPrice === "number" &&
                    (priced(resource).normalPrice as number) > (priced(resource).price as number)
                      ? ` (was ${formatPrice(priced(resource).normalPrice as number)}, -${savingsPercent(resource) ?? 0}%)`
                      : ""}
                  </dd>
                </div>
              )}
              {priced(resource).storeName && (
                <div className="kv">
                  <dt>Store</dt>
                  <dd>{priced(resource).storeName}</dd>
                </div>
              )}
              {priced(resource).genre && (
                <div className="kv">
                  <dt>Genre</dt>
                  <dd>{priced(resource).genre}</dd>
                </div>
              )}
              {typeof priced(resource).dealRating === "number" && (
                <div className="kv">
                  <dt>Deal rating</dt>
                  <dd>{(priced(resource).dealRating as number).toFixed(1)}/10</dd>
                </div>
              )}
              {resource.owner && (
                <div className="kv">
                  <dt>Owner</dt>
                  <dd>{resource.owner}</dd>
                </div>
              )}
              <div className="kv">
                <dt>Kind</dt>
                <dd style={{ textTransform: "capitalize" }}>{resource.kind}</dd>
              </div>
              <div className="kv">
                <dt>Category</dt>
                <dd>{category?.title}</dd>
              </div>
              <div className="kv">
                <dt>Host</dt>
                <dd>{hostOf(resource.url) || "—"}</dd>
              </div>
              {resource.license && (
                <div className="kv">
                  <dt>License</dt>
                  <dd>
                    <ShieldCheck size={11} style={{ display: "inline", verticalAlign: -1, marginRight: 3 }} />
                    {resource.license}
                  </dd>
                </div>
              )}
              {resource.updated && (
                <div className="kv">
                  <dt>Updated</dt>
                  <dd>
                    <Clock size={11} style={{ display: "inline", verticalAlign: -1, marginRight: 3 }} />
                    {new Date(resource.updated).toLocaleDateString()}
                  </dd>
                </div>
              )}
              {typeof resource.downloads === "number" && (
                <div className="kv">
                  <dt>Downloads</dt>
                  <dd>
                    <Download size={11} style={{ display: "inline", verticalAlign: -1, marginRight: 3 }} />
                    {resource.downloads.toLocaleString()}
                  </dd>
                </div>
              )}
              {typeof resource.likes === "number" && (
                <div className="kv">
                  <dt>Likes</dt>
                  <dd>
                    <Heart size={11} style={{ display: "inline", verticalAlign: -1, marginRight: 3 }} />
                    {resource.likes.toLocaleString()}
                  </dd>
                </div>
              )}
              {typeof resource.forks === "number" && (
                <div className="kv">
                  <dt>Forks</dt>
                  <dd>
                    <GitFork size={11} style={{ display: "inline", verticalAlign: -1, marginRight: 3 }} />
                    {resource.forks.toLocaleString()}
                  </dd>
                </div>
              )}
            </dl>

            <div className="stack gap-2" style={{ marginTop: 14 }}>
              <a className="btn btn-sm btn-block" href={resource.url} target="_blank" rel="noopener noreferrer">
                <Link2 size={13} /> Original source
              </a>
              {resource.homepage && (
                <a className="btn btn-sm btn-block" href={resource.homepage} target="_blank" rel="noopener noreferrer">
                  <ExternalLink size={13} /> Project homepage
                </a>
              )}
              {resource.source === "huggingface" && (
                <a
                  className="btn btn-sm btn-block"
                  href={`https://huggingface.co/api/${resource.kind === "model" ? "models" : resource.kind + "s"}/${resource.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Boxes size={13} /> Raw Hub metadata
                </a>
              )}
              <button className="btn btn-sm btn-block" onClick={() => copy(pageUrl)}>
                <Link2 size={13} /> {copied ? "Link copied" : "Copy permalink"}
              </button>
            </div>

            <p className="tiny faint" style={{ marginTop: 14, lineHeight: 1.5 }}>
              Metadata is imported from public APIs and treated as untrusted. Verify licensing and safety on the
              original page.
            </p>
          </div>

          <div className="aside-card" style={{ marginTop: 14 }}>
            <h2 className="aside-title">
              <StickyNote size={11} style={{ display: "inline", verticalAlign: -1 }} /> Private note
            </h2>
            <textarea
              className="tool-area"
              style={{ minHeight: 90, fontFamily: "var(--font-sans)", fontSize: 13 }}
              value={noteDraft ?? note}
              onChange={(event) => setNoteDraft(event.target.value)}
              placeholder="Why you saved this, what to try…"
              aria-label="Private note"
            />
            <div className="row gap-2" style={{ marginTop: 8 }}>
              <button
                className="btn btn-sm"
                disabled={noteDraft === null || noteDraft === note}
                onClick={() => {
                  setNote(resource, noteDraft ?? "");
                  setNoteDraft(null);
                  toast("Note saved in this browser.", "success");
                }}
              >
                Save note
              </button>
              {noteDraft !== null && (
                <button className="btn btn-sm btn-ghost" onClick={() => setNoteDraft(null)}>
                  Cancel
                </button>
              )}
            </div>

            <h2 className="aside-title" style={{ marginTop: 16 }}>My tags</h2>
            <div className="field" style={{ height: 34 }}>
              <input
                value={tagDraft ?? personalTags.join(", ")}
                onChange={(event) => setTagDraft(event.target.value)}
                placeholder="comma, separated"
                aria-label="Personal tags"
              />
            </div>
            <div className="row gap-2" style={{ marginTop: 8 }}>
              <button
                className="btn btn-sm"
                disabled={tagDraft === null}
                onClick={() => {
                  setPersonalTags(resource, (tagDraft ?? "").split(","));
                  setTagDraft(null);
                  toast("Tags saved.", "success");
                }}
              >
                Save tags
              </button>
            </div>
            <p className="tiny faint" style={{ marginTop: 8 }}>
              Private to this browser; never sent anywhere.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
