// Layers of the shell that "Wstecz" and Esc close before anything else: the account panel, the company wizard,
// the setup guide, the steps of the entry screens. The app inside the frame (public/mod/navhist.js) asks here through
// `window.__bosLayers` whether a layer is open and closes it, so the system "Cofnij" and Esc behave the same everywhere.
import { useEffect, useRef } from "react";

type Layer = { close: () => void };
const layers: Layer[] = [];

declare global {
  interface Window {
    __bosLayers?: { open: () => boolean; closeTop: () => boolean };
  }
}

function tellApp() {
  try {
    const frame = document.querySelector("iframe");
    (frame?.contentWindow as (Window & { bosNav?: { sync?: () => void } }) | null | undefined)?.bosNav?.sync?.();
  } catch {
    /* frame not ready or not the same origin */
  }
}

/* Without the app frame nobody else watches the history, so the shell adds its own entry while a layer is open:
   the system "Cofnij" then closes the layer instead of leaving the app. With the frame, navhist.js does this. */
let guarded = false; // our extra history entry is on top
let ignore = 0; // popstate events caused by our own history.back()
let timer = 0;
let listening = false;

const onGuard = () => !!(window.history.state as { bosLayer?: boolean } | null)?.bosLayer;

function syncHistory() {
  timer = 0;
  if (layers.length && !guarded && !document.querySelector("iframe")) {
    window.history.pushState({ ...(window.history.state as object | null), bosLayer: true }, "");
    guarded = true;
  } else if (!layers.length && guarded) {
    guarded = false;
    if (onGuard()) {
      ignore++;
      window.history.back();
    }
  }
}

/* after the current round of effects: one screen leaving and the next arriving must not move the history twice */
function scheduleHistory() {
  if (!timer) timer = window.setTimeout(syncHistory, 0);
}

function onPop() {
  if (ignore) {
    ignore--;
    return;
  }
  if (!guarded) return;
  guarded = false;
  closeTopLayer();
  scheduleHistory(); // more layers underneath: the next "Cofnij" closes the next one
}

/* Esc in the shell document. Attached with the first layer, so a layer closes with Esc on every screen,
   also where the app shell is not mounted (the install screen). */
function onKey(event: KeyboardEvent) {
  if (event.key !== "Escape" || event.defaultPrevented || event.isComposing) return;
  if (closeTopLayer()) event.preventDefault();
}

/** Adds a layer on top. Returns the function that removes it again. */
export function registerLayer(close: () => void): () => void {
  const layer: Layer = { close };
  if (!layers.length) window.addEventListener("keydown", onKey);
  if (!listening) {
    listening = true;
    window.addEventListener("popstate", onPop);
  }
  layers.push(layer);
  tellApp();
  scheduleHistory();
  return () => {
    const i = layers.indexOf(layer);
    if (i >= 0) layers.splice(i, 1);
    if (!layers.length) window.removeEventListener("keydown", onKey);
    tellApp();
    scheduleHistory();
  };
}

export const hasLayer = (): boolean => layers.length > 0;

/** Closes the layer on top. Returns false when nothing was open. */
export function closeTopLayer(): boolean {
  const top = layers[layers.length - 1];
  if (!top) return false;
  top.close();
  return true;
}

/** A layer that exists while `active` is true. `close` is the way the person closes it. */
export function useBackLayer(active: boolean, close: () => void) {
  const latest = useRef(close);
  latest.current = close;
  useEffect(() => {
    if (!active) return;
    return registerLayer(() => latest.current());
  }, [active]);
}

/** Lets the app inside the frame see and close the same layers (`window.__bosLayers`). Returns the cleanup. */
export function installLayerBridge(): () => void {
  window.__bosLayers = { open: hasLayer, closeTop: closeTopLayer };
  return () => {
    delete window.__bosLayers;
  };
}
