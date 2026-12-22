/**
 * Version of the data schema this build of the app understands.
 *
 * It MUST equal the number of migration steps in public/mod/logic.js (`bosLogic.SCHEMA`, a test checks it).
 * Raise both together when a new release changes the shape of the company data.
 *
 * Two people on two app versions must not silently lose each other's work:
 *  - every record this build writes carries `schemaVersion` (the version of the app that wrote it);
 *  - a record (or a company inside it, `biz.ver`) with a higher number than ours is neither applied here
 *    nor overwritten from here. The person is told to install the update, and the data stays in the cloud as it is.
 */
export const APP_SCHEMA = 5;

/** Highest data version found in a record: the stamp of the app that wrote it or, for a company, `biz.ver` inside it. */
export function schemaOf(docId: string, value: string | null, stamp?: unknown): number {
  let version = typeof stamp === "number" && Number.isFinite(stamp) ? stamp : 0;
  if (value && docId.startsWith("biz/")) {
    try {
      const ver = (JSON.parse(value) as { biz?: { ver?: unknown } } | null)?.biz?.ver;
      if (typeof ver === "number" && Number.isFinite(ver)) version = Math.max(version, ver);
    } catch {
      /* a record that is not JSON has no version to compare */
    }
  }
  return version;
}

export const isNewerThanApp = (version: number) => version > APP_SCHEMA;

export interface SchemaNotice {
  /** Records left untouched because they come from a newer app. */
  records: number;
  /** The highest data version found in the cloud. */
  remote: number;
  /** What this app understands. */
  app: number;
}
