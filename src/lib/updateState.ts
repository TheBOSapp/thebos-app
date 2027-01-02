// Whether a newer version of the app waits for the person, kept on this device (not in the memory of the page),
// so the notice is still there after the app is closed and opened again.
//
// The record says: "while the app still runs build `from`, a newer one is waiting". As soon as the app runs a
// different build (the update was installed), the record is stale and removed. The person can also skip it:
// the notice then stays hidden until a different newer build shows up.

declare const __BOS_BUILD__: string | undefined;

const KEY = "__bos_update";
export const UPDATE_EVENT = "bos-update-changed";

export interface PendingUpdate {
  /** Build that was running when the newer one was found. */
  from: string;
  /** Build that waits on the server, when known (the service worker alone does not tell). */
  id: string | null;
  /** The person chose "Pomiń tę wersję". */
  skipped: boolean;
  at: number;
}

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** Identifier of the build this page was made from ("dev" outside a production build). */
export function currentBuild(): string {
  return typeof __BOS_BUILD__ === "string" && __BOS_BUILD__ ? __BOS_BUILD__ : "dev";
}

function parse(raw: string | null): PendingUpdate | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<PendingUpdate> | null;
    if (!v || typeof v.from !== "string" || !v.from) return null;
    return { from: v.from, id: typeof v.id === "string" && v.id ? v.id : null, skipped: v.skipped === true, at: typeof v.at === "number" ? v.at : 0 };
  } catch {
    return null;
  }
}

function write(store: Store, v: PendingUpdate | null) {
  try {
    if (v) store.setItem(KEY, JSON.stringify(v));
    else store.removeItem(KEY);
  } catch {
    /* storage full or blocked: the notice then works for this page only */
  }
}

/** The waiting update, or null. A record made for another build (already updated) is removed here. */
export function readPending(store: Store, build = currentBuild()): PendingUpdate | null {
  const v = parse(store.getItem(KEY));
  if (!v) return null;
  if (v.from !== build) {
    write(store, null);
    return null;
  }
  return v;
}

/** A newer version was found (by the service worker, or by the identifier on the server). */
export function markAvailable(store: Store, id: string | null, build = currentBuild(), now = Date.now()): PendingUpdate {
  const old = readPending(store, build);
  // Skipping applies to one version: a different newer build asks again.
  const same = !!old && (!id || !old.id || old.id === id);
  const next: PendingUpdate = { from: build, id: id ?? old?.id ?? null, skipped: same ? old!.skipped : false, at: old && same ? old.at : now };
  write(store, next);
  return next;
}

/** The server has nothing newer than this build. */
export function clearPending(store: Store) {
  write(store, null);
}

/** "Pomiń tę wersję": the notice stays hidden until a different newer build appears. */
export function skipPending(store: Store, build = currentBuild()) {
  const v = readPending(store, build);
  if (v) write(store, { ...v, skipped: true });
}

export const showNotice = (v: PendingUpdate | null): boolean => !!v && !v.skipped;

/** Tells the other parts of this page (and other tabs, through the storage event) that the record changed. */
export function announce() {
  try {
    window.dispatchEvent(new Event(UPDATE_EVENT));
  } catch {
    /* no window */
  }
}

// "The update is being installed right now": kept in the memory of the page (the reload that ends the install clears it).
let installing = false;
export const isInstalling = (): boolean => installing;
export function setInstalling(v: boolean) {
  installing = v;
  announce();
}

/** Build identifier that the server publishes in version.json, or null when it cannot be read (offline, no file). */
export async function fetchServerBuild(base: string, fetcher: typeof fetch = fetch): Promise<string | null> {
  try {
    const r = await fetcher(`${base}version.json?t=${Date.now()}`, { cache: "no-store" });
    if (!r.ok) return null;
    const v = (await r.json()) as { id?: unknown };
    return typeof v.id === "string" && v.id ? v.id : null;
  } catch {
    return null;
  }
}

/** Compares the server's build with this one and records the result. Returns true when a newer version waits. */
export async function refreshFromServer(store: Store, base: string, build = currentBuild(), fetcher: typeof fetch = fetch): Promise<boolean> {
  if (build === "dev") return false;
  const remote = await fetchServerBuild(base, fetcher);
  if (remote === null) return !!readPending(store, build); // offline: what is known stays known
  if (remote === build) {
    clearPending(store);
    announce();
    return false;
  }
  markAvailable(store, remote, build);
  announce();
  return true;
}
