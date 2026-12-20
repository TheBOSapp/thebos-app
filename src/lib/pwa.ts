/// <reference types="vite-plugin-pwa/client" />
// The only place that registers the app's service worker. Never registers in dev or Lovable previews.

const PREVIEW_LABEL = /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/;
const PREVIEW_HOST = "id-preview--73cb2569-d040-4056-86e9-86acb1996ac8.lovable.app";

function isRefused(): boolean {
  if (!import.meta.env.PROD) return true;
  try {
    if (window.self !== window.top) return true;
  } catch {
    return true;
  }
  const h = window.location.hostname.toLowerCase();
  const label = h.split(".")[0] ?? "";
  const lovableish = [".lovable.app", ".gpt-eng.com", ".gptengineer.run"].some((d) => h.endsWith(d));
  if (lovableish && PREVIEW_LABEL.test(label)) return true;
  if (h === PREVIEW_HOST) return true;
  if (/^project--[a-z0-9-]+-dev\.(lovable\.app|gpt-eng\.com|gptengineer\.run)$/.test(h)) return true;
  for (const d of ["lovableproject.com", "lovableproject-dev.com", "beta.lovable.dev"]) {
    if (h === d || h.endsWith("." + d)) return true;
  }
  if (new URLSearchParams(window.location.search).get("sw") === "off") return true;
  return false;
}

async function unregisterOld() {
  if (!("serviceWorker" in navigator)) return;
  const regs = await navigator.serviceWorker.getRegistrations();
  await Promise.all(
    regs
      .filter((r) => (r.active ?? r.waiting ?? r.installing)?.scriptURL.endsWith("/sw.js"))
      .map((r) => r.unregister()),
  );
}

import { runBeforeUpdate } from "@/lib/beforeUpdate";

type Reg = ServiceWorkerRegistration;
let registration: Reg | undefined;
let notify: (() => void) | undefined;

/** Asks the server for a new version now. "ready": a new version waits, "none": this is the newest, "off": no service worker. */
export async function checkForUpdate(): Promise<"ready" | "none" | "off"> {
  const reg = registration;
  if (!reg) return "off";
  await reg.update().catch(() => {});
  const worker = reg.installing;
  if (worker) {
    await new Promise<void>((done) => {
      const timer = setTimeout(done, 20000);
      worker.addEventListener("statechange", () => {
        if (worker.state === "installed" || worker.state === "redundant" || worker.state === "activated") {
          clearTimeout(timer);
          done();
        }
      });
    });
  }
  if (reg.waiting) {
    notify?.();
    return "ready";
  }
  return "none";
}

export async function setupPwa(onNeedRefresh: (apply: () => void) => void) {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  if (isRefused()) {
    await unregisterOld().catch(() => {});
    return;
  }
  const { registerSW } = await import("virtual:pwa-register");
  const install = () => void runBeforeUpdate().finally(() => void updateSW(true));
  const updateSW = registerSW({
    onNeedRefresh() {
      notify = () => onNeedRefresh(install);
      notify();
    },
    onRegisteredSW(_url, reg) {
      if (!reg) return;
      registration = reg;
      const apply = install;
      // Used by the "Sprawdź aktualizacje" buttons (account panel and app settings).
      (window as unknown as { __bosUpdate: unknown }).__bosUpdate = {
        check: checkForUpdate,
        apply,
        run: () => {
          void checkForUpdate().then((r) => {
            if (r === "ready") apply();
            else window.alert(r === "none" ? "Masz najnowszą wersję aplikacji." : "Aktualizacje nie są dostępne w tym oknie. Odśwież stronę.");
          });
        },
      };
      // The badge must show up by itself: check every minute, when the window gets focus and when the connection returns.
      const poll = () => void reg.update().catch(() => {});
      setInterval(poll, 60 * 1000);
      window.addEventListener("online", poll);
      window.addEventListener("focus", poll);
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") poll();
      });
      void (async () => {
        try {
          const cache = await caches.open(`workbox-runtime-${reg.scope}`);
          if (!(await cache.match(location.pathname))) await cache.add(location.pathname);
        } catch {
          /* ignore */
        }
      })();
    },
  });
}
