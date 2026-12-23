// Offline-first synchronisation of one workspace.
// For every record the last version seen in the cloud is remembered ("base"), which tells apart
// changes made here from changes made by others. No clocks are compared and nothing is overwritten blindly.
import { blobKey, blobRefs } from "@/lib/blobs";
import { readDocs, scrubConfidential, writeDoc, type Split } from "@/lib/bosData";
import { isConflict, recordFileName, type ConfidentialFolder, type RecordStore, type RemoteEntry } from "@/lib/cloudStore";
import { storageOwner, type KeyValue } from "@/lib/localVault";
import { canonical, merge3, type Conflict } from "@/lib/merge";
import { APP_SCHEMA, isNewerThanApp, schemaOf } from "@/lib/schemaVersion";

export interface BaseEntry {
  value: string | null;
  name: string;
  eTag: string;
  id?: string | undefined;
  /** `schemaVersion` of the record as last seen in the cloud. */
  schemaVersion?: number | undefined;
}
export type Base = Record<string, BaseEntry>;

export interface SyncResult {
  /** Changes from the cloud written to this device during this run. */
  applied: number;
  /** Changes waiting in the cloud: they are applied only while the app view is closed. */
  incoming: number;
  /** Local changes that could not be sent yet. */
  pending: number;
  /** Fields changed at the same moment by two people: this device's value was kept and the person is told. */
  conflicts: number;
  /** Records left alone because they (or the local copy) come from a newer version of the app. */
  newer: number;
  /** The highest data version among them (0 when none). */
  newerSchema: number;
}

export const baseKey = (workspaceId: string) => `base:${workspaceId}`;

/** The record in the company folder that says where the confidential folder is. */
export const CONFIDENTIAL_KEY = "cfg/confidential";
export interface ConfidentialState {
  folder: ConfidentialFolder;
  split: "full" | "hidden";
  /** The confidential parts have already been removed from this device. */
  scrubbed?: boolean;
}
export const stateKey = (workspaceId: string) => `confidential:${workspaceId}`;
export const confidentialState = (vault: KeyValue, workspaceId: string) => vault.get<ConfidentialState>(stateKey(workspaceId));

export interface Confidential {
  open: (folder: ConfidentialFolder) => RecordStore;
  owner: boolean;
}

const isRefusal = (error: unknown) => {
  const status = (error as { status?: number } | null)?.status;
  return status === 403 || status === 404;
};

interface Place {
  store: RecordStore;
  entries: RemoteEntry[];
}

function mergeDoc(base: string | null, local: string | null, remote: string | null, conflicts?: Conflict[]): string | null {
  if (local === null) return remote; // edited by someone else after being deleted here: keep it
  if (remote === null) return local;
  try {
    return canonical(merge3(base === null ? undefined : JSON.parse(base), JSON.parse(local), JSON.parse(remote), conflicts));
  } catch {
    return local; // plain text records (avatars)
  }
}

/** The app (public/mod/live.js) shows these and lets the person take the other value. */
export const CONFLICTS_KEY = "bosconf";
function noteConflicts(storage: Storage, doc: string, found: Conflict[]) {
  try {
    const old: { doc: string; path: string[]; local: unknown; remote: unknown; at: string }[] = JSON.parse(storage.getItem(CONFLICTS_KEY) || "[]");
    const at = new Date().toISOString();
    const key = (c: { doc: string; path: string[] }) => `${c.doc}\u0000${c.path.join("\u0001")}`;
    const next = new Map(old.map((c) => [key(c), c]));
    for (const c of found) next.set(key({ doc, path: c.path }), { doc, ...c, at });
    storage.setItem(CONFLICTS_KEY, JSON.stringify([...next.values()].slice(-50)));
  } catch {
    /* the notice is a courtesy, never a reason to fail a sync */
  }
}

export async function pendingCount(storage: Storage, vault: KeyValue, workspaceId: string): Promise<number> {
  const base = (await vault.get<Base>(baseKey(workspaceId))) ?? {};
  const { docs, mayDelete } = readDocs(storage, (await confidentialState(vault, workspaceId))?.split);
  let count = Object.entries(docs).filter(([id, value]) => base[id]?.value !== value).length;
  for (const [id, entry] of Object.entries(base)) if (entry.value !== null && !(id in docs) && mayDelete(id)) count++;
  return count;
}

/**
 * Photos never change (their name is their content), so they are only copied where missing.
 * `photos` are those in this folder, `elsewhere` those that can be fetched from the other one.
 */
async function syncPhotos(store: RecordStore, vault: KeyValue, photos: Map<string, RemoteEntry>, elsewhere: Map<string, RemoteEntry>, local: string[], remote: (string | null)[]) {
  const mine = new Set(local.flatMap(blobRefs));
  const theirs = new Set(remote.flatMap((value) => (value ? blobRefs(value) : [])));
  for (const hash of new Set([...mine, ...theirs])) {
    const key = `blob/${hash}`;
    const name = recordFileName(key);
    const there = photos.get(name);
    const source = there ?? elsewhere.get(name);
    const here = await vault.get<string>(blobKey(hash));
    if (here !== undefined && !there) {
      try {
        await store.write(name, { key, value: here, changedAt: new Date().toISOString() }, null);
      } catch (error) {
        if (!isConflict(error)) throw error; // somebody else has just sent it
      }
    } else if (here === undefined && source) {
      const record = await source.read();
      if (record?.key === key && record.value) await vault.set(blobKey(hash), record.value);
    }
  }
}

export async function syncWorkspace(options: {
  store: RecordStore;
  storage: Storage;
  vault: KeyValue;
  workspaceId: string;
  /** True only while bos.html is not running; otherwise it would overwrite incoming data with what it holds in memory. */
  mayApply: () => boolean;
  /** Only for company folders that may have a confidential part. */
  confidential?: Confidential | undefined;
}): Promise<SyncResult> {
  const { store, storage, vault, workspaceId, mayApply, confidential } = options;
  const assertOwner = () => {
    if (storageOwner(storage) !== workspaceId) throw new Error("W trakcie synchronizacji zmieniono firmę. Spróbuj ponownie.");
  };
  assertOwner();
  const base = (await vault.get<Base>(baseKey(workspaceId))) ?? {};
  const save = () => vault.set(baseKey(workspaceId), base);

  const main: Place = { store, entries: await store.list() };
  let secret: Place | null = null;
  let split: Split;
  let waiting = 0;
  if (confidential) {
    let state = await confidentialState(vault, workspaceId);
    const config = main.entries.find((e) => e.name === recordFileName(CONFIDENTIAL_KEY));
    const read = config ? await config.read() : null;
    const folder = read?.value ? (JSON.parse(read.value) as ConfidentialFolder) : state?.folder;
    if (folder) {
      const other = confidential.open(folder);
      try {
        secret = { store: other, entries: await other.list() };
        state = { folder, split: "full" };
      } catch (error) {
        if (!isRefusal(error)) throw error;
        if (confidential.owner) throw new Error("Nie można otworzyć folderu poufnego. Sprawdź, czy istnieje w OneDrive i czy masz do niego dostęp.");
        state = { folder, split: "hidden", scrubbed: state?.split === "hidden" && !!state.scrubbed };
      }
      if (state.split === "hidden" && !state.scrubbed) {
        if (mayApply()) {
          assertOwner();
          scrubConfidential(storage);
          state.scrubbed = true;
        } else waiting = 1;
      }
      split = state.split;
      await vault.set(stateKey(workspaceId), state);
    }
  }
  const entries = [...main.entries, ...(secret?.entries ?? [])].filter((e) => !e.name.startsWith("cfg-"));
  const placeOf = (id: string): Place => (id.startsWith("sec/") ? secret! : main);
  const byName = new Map(Object.entries(base).map(([id, b]) => [b.name, id]));
  const remote = new Map<string, BaseEntry>();
  const photos = new Map<string, RemoteEntry>();
  for (const entry of entries) {
    if (entry.name.startsWith("blob-")) {
      photos.set(entry.name, entry); // read only when this device lacks the photo
      continue;
    }
    const known = byName.get(entry.name);
    if (known && base[known]!.eTag === entry.eTag) {
      remote.set(known, base[known]!);
      continue;
    }
    const record = await entry.read();
    // A file under another name for the same key (e.g. an OneDrive conflict copy) is ignored.
    if (!record || recordFileName(record.key) !== entry.name) continue;
    remote.set(record.key, { value: record.value, name: entry.name, eTag: entry.eTag, id: entry.id, schemaVersion: record.schemaVersion });
  }
  // Files removed by hand in OneDrive are sent again rather than deleting data here.
  for (const id of Object.keys(base)) if (!remote.has(id)) delete base[id];

  assertOwner();
  const local = readDocs(storage, split);
  const result: SyncResult = { applied: 0, incoming: waiting, pending: 0, conflicts: 0, newer: 0, newerSchema: 0 };
  let failure: unknown = null;
  // Photos first, so that no record ever points at a photo that has not arrived.
  try {
    for (const place of secret ? [main, secret] : [main]) {
      const names = new Set(place.entries.map((e) => e.name));
      const here = new Map([...photos].filter(([name]) => names.has(name)));
      const own = <T,>(items: [string, T][]) => items.filter(([id]) => placeOf(id) === place).map(([, v]) => v);
      const missing = new Map([...photos].filter(([name]) => !here.has(name)));
      await syncPhotos(place.store, vault, here, missing, own(Object.entries(local.docs)), own([...remote]).map((r) => r.value));
    }
  } catch (error) {
    failure = error;
  }
  if (failure) throw failure;

  // Companies come before their confidential parts.
  const ids = [...new Set([...Object.keys(local.docs), ...remote.keys()])].sort((a, b) => Number(a.startsWith("sec/")) - Number(b.startsWith("sec/")));
  for (const id of ids) {
    const b = base[id];
    const r = remote.get(id);
    const was = b?.value ?? null;
    let here: string | null = local.docs[id] ?? null;
    if (here === null && was !== null && !local.mayDelete(id)) here = was;
    const there = r ? r.value : was;

    // The confidential part of a company that has been deleted.
    if (id.startsWith("sec/") && remote.get(`biz/${id.slice(4)}`)?.value === null) continue;

    if (here === there) {
      if (r) base[id] = r;
      continue;
    }
    // Data from a newer version of the app: neither applied here nor overwritten from here (and reported, so that nothing is lost silently).
    const version = Math.max(r ? schemaOf(id, r.value, r.schemaVersion) : 0, here !== null ? schemaOf(id, here) : 0);
    if (isNewerThanApp(version)) {
      result.newer++;
      result.newerSchema = Math.max(result.newerSchema, version);
      continue;
    }
    // The first meeting with a confidential record: the folder's version wins over a device that never saw it.
    const changedHere = here !== was && !(id.startsWith("sec/") && was === null && !!r);
    const changedThere = !!r && there !== was;
    if (changedThere && !mayApply()) {
      result.incoming++;
      continue;
    }
    const all: Conflict[] = [];
    const merged = changedHere && changedThere ? mergeDoc(was, here, there, all) : changedThere ? there : here;
    const found = all.filter((c) => !c.path.includes("snap")); // `snap` holds the app's own bookkeeping, not anything a person typed
    try {
      let next = r;
      if (merged !== there || !r) {
        const name = r?.name ?? recordFileName(id);
        const written = await placeOf(id).store.write(name, { key: id, value: merged, changedAt: new Date().toISOString(), schemaVersion: APP_SCHEMA }, r ? { eTag: r.eTag, id: r.id } : null);
        next = { value: merged, name, eTag: written.eTag, id: written.id, schemaVersion: APP_SCHEMA };
      }
      if (found.length) {
        noteConflicts(storage, id, found);
        result.conflicts += found.length;
      }
      if (merged !== here) {
        assertOwner();
        if (!mayApply()) {
          result.incoming++;
          continue;
        }
        if (!writeDoc(storage, id, merged, split)) continue; // retried once its company is here
        result.applied++;
      }
      base[id] = next!;
      await save();
    } catch (error) {
      if (!isConflict(error)) failure = error; // a conflict is simply retried in the next round
    }
  }
  await save();
  if (failure) throw failure;
  assertOwner();
  result.pending = await pendingCount(storage, vault, workspaceId);
  return result;
}
