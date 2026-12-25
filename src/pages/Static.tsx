import { ArrowUpRight, Check, Copy, Download, Github, Info } from "lucide-react";
import { useState } from "react";
import { categories } from "../data/categories";
import { useData } from "../data/DataContext";
import { issueUrl, site } from "../data/site";
import { useCopy, useSeo } from "../lib/hooks";
import { href } from "../lib/router";
import type { CategoryId, Kind } from "../lib/types";

function Shell({ title, lede, children }: { title: string; lede: string; children: React.ReactNode }) {
  return (
    <div className="container page">
      <div className="stack gap-2" style={{ marginBottom: 28 }}>
        <h1 className="h1">{title}</h1>
        <p className="lede">{lede}</p>
      </div>
      <div className="prose">{children}</div>
    </div>
  );
}

export function AboutPage() {
  useSeo("About — OpenVault", "How OpenVault collects, validates and serves open-source metadata without a database or a backend.");
  const { generatedAt, items, files } = useData();
  return (
    <Shell
      title="About OpenVault"
      lede="A static, open-source discovery engine for the parts of the internet worth bookmarking."
    >
      <h2>What it is</h2>
      <p>
        OpenVault pulls public metadata from the GitHub REST API and the Hugging Face Hub API, normalizes every record
        into one shape, and serves it as plain JSON to a static React app. There is no database, no server runtime and
        no account system. Everything the site displays can be traced back to the JSON files in{" "}
        <code>public/data/</code> or to a live API response.
      </p>

      <h2>How the data is collected</h2>
      <p>
        <code>scripts/collect.mjs</code> runs in GitHub Actions every six hours (and on demand). It:
      </p>
      <ul>
        <li>queries GitHub search for curated topic and star thresholds per category;</li>
        <li>queries the Hugging Face Hub for models, datasets and Spaces by downloads, likes and last update;</li>
        <li>drops records that are archived, forked, private or missing required fields;</li>
        <li>normalizes everything into the same resource schema;</li>
        <li>computes star deltas against the previous snapshot, then writes JSON only when something changed.</li>
      </ul>
      <p>
        Tokens are read from GitHub Actions secrets and used only inside the workflow runtime. They are never written
        into the JSON files, the bundle, or the HTML.
      </p>

      <h2>What “trending” means here</h2>
      <p>
        Only measured values are shown: star and fork counts, download and like counts, and update timestamps. Because
        the index is built from point-in-time snapshots, OpenVault does not claim daily or weekly growth. Sections are
        labelled “most starred”, “most downloaded”, “most liked”, “recently updated” or “rising” (recently created and
        already starred). <strong>Star momentum</strong> appears only when two consecutive snapshots contain the same
        repository, and it is labelled as the delta since the previous snapshot.
      </p>

      <h2>What is in the index right now</h2>
      <p className="mono">
        {items.length.toLocaleString()} records · {Object.keys(files).length} snapshot files ·{" "}
        {generatedAt ? `collected ${new Date(generatedAt).toLocaleString()}` : "no snapshot yet"}
      </p>

      <h2>Design principles</h2>
      <ul>
        <li>Search first: one box, fuzzy matching, and source labels on every result.</li>
        <li>Honest metadata: missing fields are omitted, never invented.</li>
        <li>Link out: the original repository, model card or dataset page is always one click away.</li>
        <li>Local by default: bookmarks, collections and history never leave your browser.</li>
        <li>Respect the sources: results are cached and requests are debounced to stay inside API limits.</li>
      </ul>

      <h2>Stack</h2>
      <p>
        React, TypeScript, Vite, Fuse.js for client-side fuzzy search, Lucide icons, and plain modern CSS. Deployment is
        GitHub Pages with hash-based routing, so no server rewrite rules are needed.
      </p>

      <h2>Contributing</h2>
      <p>
        To suggest a resource, use the <a href={href("/submit")}>submit page</a>. To improve the collector, edit the
        harvest list in <code>scripts/collect.mjs</code>. To add a category, edit{" "}
        <code>src/data/categories.ts</code> and add the matching JSON file.
      </p>

      <h2>Disclaimer</h2>
      <p>
        OpenVault is an index, not a maintainer, auditor or distributor of the listed projects. Licenses, security and
        suitability are the responsibility of each project and the reader. See <a href={href("/terms")}>Terms of Use</a>.
      </p>

      <h2>Security</h2>
      <p>
        Cybersecurity entries are included for defensive security, authorized penetration testing, education and
        vulnerability research. Report an unsafe or misclassified entry through the submit page.
      </p>
    </Shell>
  );
}

const KIND_BY_CATEGORY: Record<CategoryId, Kind> = {
  prompts: "prompt",
  skills: "skill",
  tools: "tool",
  ai: "resource",
  hacking: "tool",
  scripts: "script",
  apps: "app",
  opensource: "repo",
  huggingface: "model",
  developers: "resource",
  games: "game",
  ps4: "tool",
  ps5: "tool",
};

export function SubmitPage() {
  useSeo("Submit a resource — OpenVault", "Suggest an open-source repository, model, dataset, tool or prompt library for the OpenVault index.");
  const [copied, copy] = useCopy();
  const [form, setForm] = useState({
    title: "",
    url: "",
    category: "tools" as CategoryId,
    description: "",
    tags: "",
    owner: "",
  });
  const [errors, setErrors] = useState<string[]>([]);

  const entry = {
    id: form.title.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "resource-id",
    source: "curated",
    kind: KIND_BY_CATEGORY[form.category],
    category: form.category,
    title: form.title.trim() || "Resource name",
    ...(form.owner.trim() ? { owner: form.owner.trim() } : {}),
    description: form.description.trim() || "One or two sentences on what this is and who it helps.",
    url: form.url.trim() || "https://example.com",
    tags: form.tags
      .split(",")
      .map((tag) => tag.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 8),
    curated: true,
  };

  const json = JSON.stringify(entry, null, 2);
  const targetFile = `public/data/${form.category}.json`;

  const validate = () => {
    const next: string[] = [];
    if (form.title.trim().length < 2) next.push("A name is required.");
    if (!/^https?:\/\/.+\..+/.test(form.url.trim())) next.push("A valid http(s) URL is required.");
    if (form.description.trim().length < 20) next.push("Describe the resource in at least 20 characters.");
    if (!entry.tags.length) next.push("Add at least one tag.");
    setErrors(next);
    return next.length === 0;
  };

  const body = [
    "### Resource submission",
    "",
    `**Name:** ${form.title || "(missing)"}`,
    `**URL:** ${form.url || "(missing)"}`,
    `**Category:** ${form.category}`,
    `**Tags:** ${form.tags || "(none)"}`,
    "",
    `**Why it belongs in OpenVault:** ${form.description || "(missing)"}`,
    "",
    "```json",
    json,
    "```",
  ].join("\n");

  const issue = issueUrl(`Resource: ${form.title || "new submission"}`, body);

  const download = () => {
    const blob = new Blob([json + "\n"], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${entry.id}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="container page">
      <div className="stack gap-2" style={{ marginBottom: 26 }}>
        <h1 className="h1">Submit a resource</h1>
        <p className="lede">
          Submissions are pull requests against a JSON file — the same format the collector writes. No form backend, no
          account, no queue.
        </p>
      </div>

      <div className="detail-grid">
        <form
          className="stack gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (validate()) copy(body);
          }}
        >
          <label className="stack gap-2">
            <span className="small strong">Name</span>
            <div className="field">
              <input
                value={form.title}
                onChange={(event) => setForm({ ...form, title: event.target.value })}
                placeholder="e.g. ripgrep"
              />
            </div>
          </label>

          <label className="stack gap-2">
            <span className="small strong">Original URL</span>
            <div className="field">
              <input
                value={form.url}
                onChange={(event) => setForm({ ...form, url: event.target.value })}
                placeholder="https://github.com/…"
                inputMode="url"
              />
            </div>
          </label>

          <div className="row gap-4" style={{ alignItems: "flex-start" }}>
            <label className="stack gap-2" style={{ flex: 1, minWidth: 180 }}>
              <span className="small strong">Category</span>
              <select
                className="select"
                style={{ height: 38 }}
                value={form.category}
                onChange={(event) => setForm({ ...form, category: event.target.value as CategoryId })}
              >
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="stack gap-2" style={{ flex: 1, minWidth: 180 }}>
              <span className="small strong">Owner / author (optional)</span>
              <div className="field">
                <input
                  value={form.owner}
                  onChange={(event) => setForm({ ...form, owner: event.target.value })}
                  placeholder="e.g. BurntSushi"
                />
              </div>
            </label>
          </div>

          <label className="stack gap-2">
            <span className="small strong">Description</span>
            <div className="field" style={{ height: "auto", padding: 10 }}>
              <textarea
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
                placeholder="What is it, and why does it deserve a place in the index?"
                rows={4}
                style={{ flex: 1, border: 0, outline: 0, background: "none", resize: "vertical" }}
              />
            </div>
          </label>

          <label className="stack gap-2">
            <span className="small strong">Tags</span>
            <div className="field">
              <input
                value={form.tags}
                onChange={(event) => setForm({ ...form, tags: event.target.value })}
                placeholder="cli, rust, search"
              />
            </div>
          </label>

          {errors.length > 0 && (
            <div className="notice notice-amber">
              <Info size={14} />
              <div>
                {errors.map((error) => (
                  <div key={error}>{error}</div>
                ))}
              </div>
            </div>
          )}

          <div className="row">
            <button className="btn btn-primary" type="submit">
              {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Copied" : "Copy submission"}
            </button>
            {issue ? (
              <a className="btn" href={issue} target="_blank" rel="noopener noreferrer">
                <Github size={14} /> Open a GitHub issue <ArrowUpRight size={12} />
              </a>
            ) : (
              <span className="small faint">
                Set <code>repo</code> in <code>src/data/site.ts</code> to enable issue submissions.
              </span>
            )}
            <button className="btn" type="button" onClick={download}>
              <Download size={14} /> Download JSON
            </button>
          </div>
        </form>

        <aside>
          <div className="aside-card">
            <h3 className="aside-title">Preview</h3>
            <p className="small muted" style={{ marginBottom: 10 }}>
              Appended to <code className="small">{targetFile}</code> into <code className="small">items[]</code>.
            </p>
            <pre
              className="mono"
              style={{
                margin: 0,
                padding: 12,
                background: "var(--bg-muted)",
                borderRadius: 8,
                overflow: "auto",
                maxHeight: 380,
                fontSize: 11.5,
                lineHeight: 1.55,
              }}
            >
              {json}
            </pre>
            <p className="tiny faint" style={{ marginTop: 12, lineHeight: 1.55 }}>
              Curated entries carry no star or download counts — the collector only adds metrics it can verify from a
              public API.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

export function PrivacyPage() {
  useSeo("Privacy policy — OpenVault", "OpenVault has no accounts, no analytics and no tracking. Here is exactly what is stored in your browser.");
  return (
    <Shell title="Privacy policy" lede="No accounts, no analytics, no tracking pixels. Here is exactly what happens.">
      <h2>What OpenVault stores</h2>
      <p>
        OpenVault stores a small amount of data in your browser using <code>localStorage</code> and{" "}
        <code>sessionStorage</code>. It never leaves your device.
      </p>
      <ul>
        <li>
          <code>openvault:v1</code> — bookmarks, collections, recently viewed resources and search history.
        </li>
        <li>
          <code>openvault:theme</code> — your light or dark preference.
        </li>
        <li>
          <code>openvault:cache:*</code> — session-only API response cache, cleared when the tab closes.
        </li>
      </ul>
      <p>
        You can delete all of it at any time from your browser’s site-data settings. Nothing is synced, and there is no
        way for us to read it.
      </p>

      <h2>Third-party requests</h2>
      <p>
        When you use live search, your browser calls <code>api.github.com</code> and <code>huggingface.co/api</code>{" "}
        directly. Those services receive your IP address and user agent under their own privacy policies. OpenVault does
        not proxy, log or store those requests.
      </p>
      <p>
        Clicking a result opens the original project’s website, which is governed by that project’s policy.
      </p>

      <h2>What we do not do</h2>
      <ul>
        <li>No analytics, telemetry, fingerprinting or advertising.</li>
        <li>No accounts, newsletters or email capture.</li>
        <li>No cookies set by the site itself.</li>
        <li>No sale or sharing of data — there is no data to sell.</li>
      </ul>

      <h2>Data collection for the index</h2>
      <p>
        The index is built by a GitHub Actions workflow that calls public APIs with its own tokens. It collects public
        project metadata only, never personal data. The resulting JSON files are committed to a public repository.
      </p>

      <h2>Changes</h2>
      <p>
        If this policy changes, the change lands in the public repository history with a dated commit. See{" "}
        <a href={href("/terms")}>Terms of Use</a> for the licence and disclaimer.
      </p>
    </Shell>
  );
}

export function TermsPage() {
  useSeo("Terms of use — OpenVault", "OpenVault is an informational index of public open-source metadata, provided as-is.");
  return (
    <Shell
      title="Terms of use"
      lede="OpenVault is an informational index. It is provided as-is, without warranty, and it does not endorse what it links to."
    >
      <h2>The service</h2>
      <p>
        OpenVault is a static website that displays public metadata about third-party projects. It is not affiliated
        with GitHub, Hugging Face or any listed project unless explicitly stated.
      </p>

      <h2>Accuracy</h2>
      <p>
        Metadata is imported from public APIs and can be incomplete, delayed or wrong. Counts are snapshots, not live
        counters. Missing values are omitted rather than estimated. Verify anything important at the original source
        before relying on it.
      </p>

      <h2>Third-party projects</h2>
      <p>
        Every listed project keeps its own licence and terms. OpenVault does not distribute their code, does not
        guarantee its safety, and does not grant any rights to it. Some projects may be gated, private or removed after
        a snapshot is taken.
      </p>

      <h2>Security and acceptable use</h2>
      <ul>
        <li>
          Cybersecurity entries are indexed for defensive security, authorized penetration testing, education and
          vulnerability research.
        </li>
        <li>
          Do not use them against systems you do not own or have written permission to test.
        </li>
        <li>OpenVault never executes or packages third-party code. You run things at your own risk.</li>
        <li>Do not use this site to harass, attack or surveil anyone.</li>
      </ul>

      <h2>Submissions</h2>
      <p>
        By submitting a resource you confirm it is public, accurately described, and that you have the right to share
        the link. Entries may be edited or removed at any time — for example for spam, malware, licence violations, or
        misclassification.
      </p>

      <h2>Removal requests</h2>
      <p>
        Project owners can request removal of a listing. Include the URL and the reason. Removal of an entry does not
        remove anything from the upstream service; it only removes it from this index.
      </p>

      <h2>No warranty</h2>
      <p>
        The site and its data are provided “as is”, without warranty of any kind, express or implied, including
        merchantability, fitness for a particular purpose and non-infringement. To the maximum extent permitted by law,
        the maintainers are not liable for any damages arising from use of the site or of any listed project.
      </p>

      <h2>Licence</h2>
      <p>
        The site’s source code and the generated JSON index are published in a public repository. Project descriptions,
        names and metrics belong to their respective owners. Check the repository for the exact licence.
      </p>
    </Shell>
  );
}

export function NotFoundPage() {
  useSeo("Page not found — OpenVault", "That page does not exist.");
  return (
    <div className="container page" style={{ textAlign: "center", paddingBlock: "80px 100px" }}>
      <p className="mono faint">404</p>
      <h1 className="display" style={{ marginTop: 10 }}>
        This page is not in the vault.
      </h1>
      <p className="lede" style={{ margin: "14px auto 0" }}>
        The link may be stale, or the resource was removed upstream. Try the search, or start from a category.
      </p>
      <div className="row" style={{ justifyContent: "center", marginTop: 26 }}>
        <a className="btn btn-primary" href={href("/search")}>
          Search OpenVault
        </a>
        <a className="btn" href={href("/explore")}>
          Explore categories
        </a>
        <a className="btn" href={href("/")}>
          Home
        </a>
      </div>
      <p className="small faint" style={{ marginTop: 40 }}>
        {site.name} · {site.tagline}
      </p>
    </div>
  );
}
