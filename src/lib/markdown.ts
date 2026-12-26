/**
 * GitHub-flavored Markdown rendering, loaded lazily (dynamic import from the
 * Markdown component) so marked + DOMPurify + highlight.js never weigh down
 * the main bundle.
 *
 * Security: README/prompt text is untrusted third-party content. Output is
 * always passed through DOMPurify with an allowlist before it touches the
 * DOM; scripts, event handlers, iframes and javascript: URLs are stripped.
 * Links open in a new tab with noopener; images are lazy + no-referrer.
 *
 * Relative links/images in a repo README resolve against that repository
 * (blob view for links, raw content for images), like GitHub does.
 */
import DOMPurify from "dompurify";
import hljs from "highlight.js/lib/core";
import bash from "highlight.js/lib/languages/bash";
import c from "highlight.js/lib/languages/c";
import cpp from "highlight.js/lib/languages/cpp";
import csharp from "highlight.js/lib/languages/csharp";
import css from "highlight.js/lib/languages/css";
import diff from "highlight.js/lib/languages/diff";
import dockerfile from "highlight.js/lib/languages/dockerfile";
import go from "highlight.js/lib/languages/go";
import java from "highlight.js/lib/languages/java";
import javascript from "highlight.js/lib/languages/javascript";
import json from "highlight.js/lib/languages/json";
import kotlin from "highlight.js/lib/languages/kotlin";
import markdownLang from "highlight.js/lib/languages/markdown";
import php from "highlight.js/lib/languages/php";
import python from "highlight.js/lib/languages/python";
import ruby from "highlight.js/lib/languages/ruby";
import rust from "highlight.js/lib/languages/rust";
import sql from "highlight.js/lib/languages/sql";
import swift from "highlight.js/lib/languages/swift";
import typescript from "highlight.js/lib/languages/typescript";
import xml from "highlight.js/lib/languages/xml";
import yaml from "highlight.js/lib/languages/yaml";
import { Marked } from "marked";

for (const [name, lang] of Object.entries({
  bash, c, cpp, csharp, css, diff, dockerfile, go, java, javascript, json,
  kotlin, markdown: markdownLang, php, python, ruby, rust, sql, swift,
  typescript, xml, yaml,
})) {
  hljs.registerLanguage(name, lang);
}
hljs.registerAliases(["js", "jsx", "mjs", "cjs"], { languageName: "javascript" });
hljs.registerAliases(["ts", "tsx"], { languageName: "typescript" });
hljs.registerAliases(["sh", "shell", "zsh", "console"], { languageName: "bash" });
hljs.registerAliases(["html", "svg", "vue"], { languageName: "xml" });
hljs.registerAliases(["yml"], { languageName: "yaml" });
hljs.registerAliases(["py"], { languageName: "python" });
hljs.registerAliases(["rs"], { languageName: "rust" });
hljs.registerAliases(["md"], { languageName: "markdown" });
hljs.registerAliases(["cs"], { languageName: "csharp" });
hljs.registerAliases(["docker"], { languageName: "dockerfile" });

export interface MarkdownOptions {
  /** "owner/name" — resolves relative links/images like GitHub. */
  repo?: string | null;
  /** Directory of the README inside the repo, e.g. "docs" (default root). */
  basePath?: string;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-");
}

const ALERTS: Record<string, string> = {
  NOTE: "Note",
  TIP: "Tip",
  IMPORTANT: "Important",
  WARNING: "Warning",
  CAUTION: "Caution",
};

export function renderMarkdown(source: string, options: MarkdownOptions = {}): string {
  const repo = options.repo ?? null;
  const baseDir = (options.basePath ?? "").replace(/^\/+|\/+$/g, "");

  const resolveLink = (href: string): string => {
    if (!href || href.startsWith("#") || /^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith("//")) return href;
    if (!repo) return href;
    const clean = href.replace(/^\.\//, "");
    return `https://github.com/${repo}/blob/HEAD/${baseDir ? baseDir + "/" : ""}${clean}`;
  };
  const resolveImage = (src: string): string => {
    if (!src || /^[a-z][a-z0-9+.-]*:/i.test(src) || src.startsWith("//")) return src;
    if (!repo) return src;
    const clean = src.replace(/^\.\//, "").replace(/^\//, "");
    return `https://raw.githubusercontent.com/${repo}/HEAD/${baseDir ? baseDir + "/" : ""}${clean}`;
  };

  const marked = new Marked({ gfm: true, breaks: false });
  marked.use({
    renderer: {
      heading({ tokens, depth }) {
        const text = this.parser.parseInline(tokens);
        const plain = text.replace(/<[^>]+>/g, "");
        const id = slugify(plain);
        return `<h${depth} id="${id}">${text}</h${depth}>\n`;
      },
      code({ text, lang }) {
        const language = (lang ?? "").trim().split(/\s+/)[0].toLowerCase();
        let body: string;
        if (language && hljs.getLanguage(language)) {
          body = hljs.highlight(text, { language }).value;
        } else {
          body = escapeHtml(text);
        }
        const label = language ? `<span class="md-code-lang">${escapeHtml(language)}</span>` : "";
        return `<div class="md-code">${label}<button type="button" class="md-copy" data-md-copy aria-label="Copy code">Copy</button><pre><code class="hljs${language ? ` language-${escapeHtml(language)}` : ""}">${body}</code></pre></div>\n`;
      },
      link({ href, title, tokens }) {
        const text = this.parser.parseInline(tokens);
        const url = resolveLink(href ?? "");
        const titleAttr = title ? ` title="${escapeHtml(title)}"` : "";
        if (url.startsWith("#")) return `<a href="${escapeHtml(url)}"${titleAttr}>${text}</a>`;
        return `<a href="${escapeHtml(url)}"${titleAttr} target="_blank" rel="noopener noreferrer">${text}</a>`;
      },
      image({ href, title, text }) {
        const url = resolveImage(href ?? "");
        const titleAttr = title ? ` title="${escapeHtml(title)}"` : "";
        return `<img src="${escapeHtml(url)}" alt="${escapeHtml(text ?? "")}"${titleAttr} loading="lazy" decoding="async" referrerpolicy="no-referrer">`;
      },
      blockquote({ tokens }) {
        const inner = this.parser.parse(tokens);
        const match = inner.match(/^<p>\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(?:<br\s*\/?>)?\s*/i);
        if (match) {
          const kind = match[1].toUpperCase();
          const rest = inner.replace(match[0], "<p>");
          return `<div class="md-alert md-alert-${kind.toLowerCase()}"><p class="md-alert-title">${ALERTS[kind]}</p>${rest}</div>\n`;
        }
        return `<blockquote>${inner}</blockquote>\n`;
      },
      table({ header, rows }) {
        const head = header
          .map((cell) => `<th${cell.align ? ` align="${cell.align}"` : ""}>${this.parser.parseInline(cell.tokens)}</th>`)
          .join("");
        const body = rows
          .map(
            (row) =>
              `<tr>${row
                .map((cell) => `<td${cell.align ? ` align="${cell.align}"` : ""}>${this.parser.parseInline(cell.tokens)}</td>`)
                .join("")}</tr>`,
          )
          .join("");
        return `<div class="md-table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>\n`;
      },
    },
  });

  const rawHtml = marked.parse(source, { async: false }) as string;

  // Raw HTML embedded in READMEs (badges, <details>, <img>, align=…) is kept
  // only through this allowlist. Task-list checkboxes stay disabled.
  const clean = DOMPurify.sanitize(rawHtml, {
    ALLOWED_TAGS: [
      "a", "abbr", "b", "blockquote", "br", "button", "code", "dd", "del",
      "details", "div", "dl", "dt", "em", "h1", "h2", "h3", "h4", "h5", "h6",
      "hr", "i", "img", "input", "kbd", "li", "mark", "ol", "p", "picture",
      "pre", "s", "small", "source", "span", "strong", "sub", "summary",
      "sup", "table", "tbody", "td", "tfoot", "th", "thead", "tr", "u", "ul",
    ],
    ALLOWED_ATTR: [
      "align", "alt", "aria-label", "checked", "class", "colspan", "data-md-copy",
      "decoding", "disabled", "height", "href", "id", "loading", "referrerpolicy",
      "rel", "rowspan", "src", "srcset", "start", "target", "title", "type", "width",
    ],
    ALLOW_DATA_ATTR: false,
  });

  // Post-process: raw HTML in READMEs bypasses the marked renderers, so
  // resolve relative img/link targets here too, and belt-and-braces strip
  // any dangerous URL scheme that survived.
  const doc = new DOMParser().parseFromString(clean, "text/html");
  doc.querySelectorAll("img").forEach((img) => {
    const src = img.getAttribute("src") ?? "";
    if (/^\s*(javascript|data:text\/html|vbscript):/i.test(src)) {
      img.removeAttribute("src");
      return;
    }
    img.setAttribute("src", resolveImage(src));
    img.setAttribute("loading", "lazy");
    img.setAttribute("decoding", "async");
    img.setAttribute("referrerpolicy", "no-referrer");
  });
  doc.querySelectorAll("a").forEach((anchor) => {
    const href = anchor.getAttribute("href") ?? "";
    if (/^\s*(javascript|data:text\/html|vbscript):/i.test(href)) {
      anchor.removeAttribute("href");
      return;
    }
    const resolved = resolveLink(href);
    anchor.setAttribute("href", resolved);
    if (!resolved.startsWith("#")) {
      anchor.setAttribute("target", "_blank");
      anchor.setAttribute("rel", "noopener noreferrer");
    }
  });
  doc.querySelectorAll('input[type="checkbox"]').forEach((box) => {
    box.setAttribute("disabled", "");
  });

  return doc.body.innerHTML;
}
