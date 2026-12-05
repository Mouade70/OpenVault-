import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

/**
 * GitHub Pages serves 404.html for unknown paths. Hash routes live after the "#",
 * so any stray path should bounce back to the app root — which depends on the base
 * path, so the file is generated at build time instead of living in public/.
 */
function notFoundRedirect(base: string, outDir: string): Plugin {
  return {
    name: "openvault-404",
    apply: "build",
    closeBundle() {
      const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>OpenVault — page not found</title>
    <meta name="robots" content="noindex" />
    <link rel="icon" type="image/svg+xml" href="${base}favicon.svg" />
    <style>
      body { margin:0; min-height:100vh; display:grid; place-items:center; text-align:center;
             font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;
             background:#fff; color:#0a0a0b; padding:24px; }
      h1 { font-size:1.5rem; letter-spacing:-0.02em; margin:0 0 8px; }
      p { color:#6d6d75; font-size:14px; margin:0 0 20px; }
      a { display:inline-block; background:#101012; color:#fff; text-decoration:none;
          padding:9px 16px; border-radius:8px; font-size:13.5px; }
      @media (prefers-color-scheme: dark) {
        body { background:#0b0b0c; color:#f4f4f5; }
        p { color:#a8a8b2; }
        a { background:#f4f4f5; color:#0b0b0c; }
      }
    </style>
    <script>location.replace(${JSON.stringify(base)} + "#/404");</script>
  </head>
  <body>
    <div>
      <h1>OpenVault</h1>
      <p>Redirecting to the vault…</p>
      <a href="${base}#/">Open OpenVault</a>
    </div>
  </body>
</html>
`;
      writeFileSync(resolve(outDir, "404.html"), html, "utf8");
    },
  };
}

export default defineConfig(({ command }) => {
  const base = process.env.BASE_PATH || "/";
  const outDir = "dist";
  return {
    base,
    plugins: [react(), ...(command === "build" ? [notFoundRedirect(base, outDir)] : [])],
    build: {
      target: "es2020",
      cssCodeSplit: false,
      outDir,
      chunkSizeWarningLimit: 900,
    },
  };
});
