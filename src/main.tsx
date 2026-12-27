import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { Toaster } from "./components/Toaster";
import { DataProvider } from "./data/DataContext";
import { I18nProvider } from "./i18n";
import "@fontsource-variable/inter/wght.css";
import "@fontsource/ibm-plex-sans-arabic/400.css";
import "@fontsource/ibm-plex-sans-arabic/500.css";
import "@fontsource/ibm-plex-sans-arabic/600.css";
import "@fontsource/ibm-plex-sans-arabic/700.css";
import "./styles.css";
import "./filter-fix.css";
import "./features.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <I18nProvider>
      <DataProvider>
        <App />
        <Toaster />
      </DataProvider>
    </I18nProvider>
  </StrictMode>,
);

/**
 * Offline shell. The service worker only registers in production builds, so the
 * dev server never serves stale assets.
 *
 * Update flow: sw.js is build-stamped (see vite.config.ts), so every deploy
 * that changes the app produces a new worker. `updateViaCache: "none"` makes
 * the update check bypass the HTTP cache, checks run on load, on refocus and
 * hourly, and when the new worker takes control the page reloads once so the
 * user is never stuck on a previous build. The reload only happens when a
 * previous worker already controlled the page (not on first install), and a
 * session flag prevents reload loops.
 */
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadController || reloading) return;
    try {
      const last = Number(sessionStorage.getItem("openvault:sw-reloaded") || 0);
      if (Date.now() - last < 30_000) return;
      sessionStorage.setItem("openvault:sw-reloaded", String(Date.now()));
    } catch {
      /* storage unavailable; the in-memory flag still guards this page */
    }
    reloading = true;
    window.location.reload();
  });

  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`, {
        scope: import.meta.env.BASE_URL,
        updateViaCache: "none",
      })
      .then((registration) => {
        const checkForUpdate = () => {
          registration.update().catch(() => {
            /* offline or transient failure; the next check retries */
          });
        };
        checkForUpdate();
        window.setInterval(checkForUpdate, 60 * 60 * 1000);
        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState === "visible") checkForUpdate();
        });
        registration.addEventListener("updatefound", () => {
          const worker = registration.installing;
          worker?.addEventListener("statechange", () => {
            if (worker.state === "installed" && navigator.serviceWorker.controller) {
              window.dispatchEvent(new Event("openvault:update"));
            }
          });
        });
      })
      .catch(() => {
        /* offline support is optional; the site works without it */
      });
  });
}
