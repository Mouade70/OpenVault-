/*
 * OpenVault offline shell.
 *
 * Strategy:
 *  - navigation: network-first (bypassing the HTTP cache), cache fallback
 *    (hash routes are one document)
 *  - hashed build assets (/assets/*): cache-first; their names change every
 *    build, so a cached copy can never shadow a newer deploy
 *  - other same-origin files (icon, manifest, …): stale-while-revalidate
 *  - data JSON: network-first with a cached snapshot fallback
 *  - cross-origin (GitHub/HF APIs): never cached; failures surface in the UI
 *
 * VERSION is stamped at build time by the `openvault-sw-version` Vite plugin
 * (see vite.config.ts): it is a hash of the built shell + asset names, so
 * every deploy that changes the app also changes this file's bytes. That is
 * what makes the browser install the new worker, purge the old caches on
 * activate, and stop serving the previous build. Never hard-code a static
 * version here — a constant VERSION means no update is ever detected and
 * cache-first assets keep the old build alive indefinitely.
 */
const VERSION = "openvault-__BUILD_ID__";
const SHELL = new URL("./", self.registration.scope).href;
const PRECACHE = [SHELL, new URL("manifest.webmanifest", self.registration.scope).href, new URL("icon.svg", self.registration.scope).href];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) =>
        // Fetch the shell fresh so the precache can never pin an older build.
        Promise.all(
          PRECACHE.map((url) =>
            fetch(url, { cache: "no-store" }).then((response) => {
              if (response.ok) return cache.put(url, response);
              return undefined;
            }),
          ),
        ),
      )
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== VERSION).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request, { cache: "no-store" })
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(VERSION).then((cache) => cache.put(SHELL, copy));
          }
          return response;
        })
        .catch(() => caches.match(SHELL).then((cached) => cached ?? Response.error())),
    );
    return;
  }

  if (url.pathname.includes("/data/")) {
    event.respondWith(
      fetch(request, { cache: "no-store" })
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(VERSION).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request).then((cached) => cached ?? Response.error())),
    );
    return;
  }

  if (url.pathname.includes("/assets/")) {
    // Content-hashed filenames: cache-first is safe and fast.
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ??
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(VERSION).then((cache) => cache.put(request, copy));
            }
            return response;
          }),
      ),
    );
    return;
  }

  if (/\.(css|js|svg|woff2?|png|webp|webmanifest)$/.test(url.pathname)) {
    // Unhashed files can change between deploys: serve cache, refresh behind.
    event.respondWith(
      caches.match(request).then((cached) => {
        const network = fetch(request, { cache: "no-store" })
          .then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(VERSION).then((cache) => cache.put(request, copy));
            }
            return response;
          })
          .catch(() => cached ?? Response.error());
        return cached ?? network;
      }),
    );
  }
});
