import { useEffect, useRef, useState } from "react";

/**
 * GitHub-flavored Markdown, rendered like GitHub renders it.
 * The parser/sanitizer/highlighter live in a lazy chunk (lib/markdown.ts);
 * until it loads — or if it fails — the raw text is shown in a <pre>, so
 * content is never lost. Sanitized HTML only; see lib/markdown.ts.
 */
export function Markdown({
  text,
  repo,
  basePath,
  className,
}: {
  text: string;
  repo?: string | null;
  basePath?: string;
  className?: string;
}) {
  const [html, setHtml] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    setHtml(null);
    import("../lib/markdown")
      .then(({ renderMarkdown }) => {
        if (!cancelled) setHtml(renderMarkdown(text, { repo, basePath }));
      })
      .catch(() => {
        /* keep the plain-text fallback */
      });
    return () => {
      cancelled = true;
    };
  }, [text, repo, basePath]);

  // Copy buttons inside rendered code blocks (event delegation; the buttons
  // are part of the sanitized HTML, so no React handlers exist on them).
  useEffect(() => {
    const root = rootRef.current;
    if (!root || html === null) return;
    const onClick = (event: MouseEvent) => {
      const button = (event.target as HTMLElement).closest<HTMLElement>("[data-md-copy]");
      if (!button) return;
      const code = button.parentElement?.querySelector("code")?.textContent ?? "";
      void navigator.clipboard?.writeText(code).then(() => {
        const original = button.textContent;
        button.textContent = "Copied";
        window.setTimeout(() => {
          button.textContent = original;
        }, 1600);
      });
    };
    root.addEventListener("click", onClick);
    return () => root.removeEventListener("click", onClick);
  }, [html]);

  if (html === null) {
    return <pre className="readme">{text}</pre>;
  }
  return (
    <div
      ref={rootRef}
      className={`markdown-body${className ? ` ${className}` : ""}`}
      dir="auto"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
