import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { Toaster } from "./components/Toaster";
import { DataProvider } from "./data/DataContext";
import { I18nProvider } from "./i18n";
import "./styles.css";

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
 * dev server never serves stale assets. `updatefound` is surfaced by the shell.
 */
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL })
      .then((registration) => {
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
