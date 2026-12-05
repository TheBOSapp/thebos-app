// Photos and attachments are kept in IndexedDB instead of the small localStorage.
// In stored text every large data URL is replaced by a short reference `bosblob:<hash>`;
// bos.html gets the original back through the bridge below (see public/mod/storage.js).
import { isWorkspaceKey, storageKeys } from "@/lib/bosData";
import type { KeyValue } from "@/lib/localVault";

/** Keys of bos.html that can hold photos. */
export const BLOB_KEYS = ["awbos1", "awlist"];
const INLINE = /"(data:[\w.+/-]*(?:;[\w-]+=[^;,"\\]*)*;base64,[A-Za-z0-9+/=]{4000,})"/g;
const REF = /"bosblob:([0-9a-z]+)"/g;

export const blobKey = (hash: string) => `blob:${hash}`;

export function blobHash(data: string): string {
  let a = 0x811c9dc5;
  let b = 0xc2b2ae35;
  for (let i = 0; i < data.length; i++) {
    const c = data.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = Math.imul(b ^ c, 0x85ebca6b) >>> 0;
  }
  return `${a.toString(16).padStart(8, "0")}${b.toString(16).padStart(8, "0")}${data.length.toString(36)}`;
}

export function blobRefs(text: string): string[] {
  return Array.from(text.matchAll(REF), (m) => m[1]!);
}

export interface BlobBridge {
  dehydrate(text: string, retry?: () => void): string;
  hydrate(text: string): string;
  /** Writes still on their way to IndexedDB. */
  pending(): number;
}

export function createBlobs(vault: KeyValue) {
  const cache = new Map<string, string>();
  const hashes = new Map<string, string>();
  const stored = new Set<string>();
  const failed = new Set<string>();
  const writing = new Map<string, Promise<void>>();

  const hashOf = (data: string) => {
    let hash = hashes.get(data);
    if (!hash) hashes.set(data, (hash = blobHash(data)));
    return hash;
  };

  const save = (hash: string, data: string, retry?: () => void) => {
    cache.set(hash, data);
    if (stored.has(hash)) return Promise.resolve();
    let job = writing.get(hash);
    if (!job) {
      job = vault.set(blobKey(hash), data).then(
        () => void stored.add(hash),
        (error) => {
          console.warn(error);
          failed.add(hash); // from now on this one stays inline
          retry?.();
        },
      );
      job = job.finally(() => writing.delete(hash));
      writing.set(hash, job);
    }
    return job;
  };

  const bridge: BlobBridge = {
    dehydrate: (text, retry) =>
      text.replace(INLINE, (whole: string, data: string) => {
        const hash = hashOf(data);
        if (failed.has(hash)) return whole;
        void save(hash, data, retry);
        return `"bosblob:${hash}"`;
      }),
    // A photo that is not on this device yet keeps its reference, so saving does not lose it.
    hydrate: (text) =>
      text.replace(REF, (whole: string, hash: string) => {
        const data = cache.get(hash);
        return data === undefined ? whole : `"${data}"`;
      }),
    pending: () => writing.size,
  };

  /** Run while bos.html is closed: moves inline photos out and loads the ones the open workspace needs. */
  async function prepare(storage: Storage): Promise<void> {
    for (const key of storageKeys(storage)) {
      if (!isWorkspaceKey(key) || !BLOB_KEYS.includes(key)) continue;
      const text = storage.getItem(key)!;
      const found = Array.from(text.matchAll(INLINE), (m) => m[1]!);
      // The text is shortened only after every photo in it is safely stored.
      await Promise.all(found.map((data) => save(hashOf(data), data)));
      if (found.length) storage.setItem(key, bridge.dehydrate(text));
      for (const hash of blobRefs(storage.getItem(key)!)) {
        if (cache.has(hash)) continue;
        const data = await vault.get<string>(blobKey(hash));
        if (data !== undefined) {
          cache.set(hash, data);
          stored.add(hash);
          hashes.set(data, hash);
        }
      }
    }
  }

  return { bridge, prepare };
}
