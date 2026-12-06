// Three-way merge of JSON data: what both sides started from, this device, and the cloud.
// Changes to different fields or different list items are combined; for the same field this device wins.
/** The same field changed on both sides to different values: this device's value was kept. */
export interface Conflict {
  /** Object keys; items of lists with ids are written as `#id`. */
  path: string[];
  local: unknown;
  remote: unknown;
}

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

export function canonical(value: unknown): string {
  if (value === undefined) return "undefined";
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  const object = value as Record<string, unknown>;
  return `{${Object.keys(object)
    .filter((k) => object[k] !== undefined)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${canonical(object[k])}`)
    .join(",")}}`;
}

const isObject = (v: unknown): v is { [key: string]: Json } => !!v && typeof v === "object" && !Array.isArray(v);

function idOf(item: unknown): string | null {
  if (!isObject(item)) return null;
  const id = item["id"];
  return typeof id === "string" || typeof id === "number" ? `id:${id}` : null;
}

/** Lists whose items all carry a unique `id` are matched by it; other lists are matched by content. */
function keyer(lists: Json[][]): (item: Json) => string {
  const byId = lists.every((list) => {
    const ids = list.map(idOf);
    return ids.every((id) => id !== null) && new Set(ids).size === ids.length;
  });
  return byId ? (item) => idOf(item)! : canonical;
}

function indexList(list: Json[], key: (item: Json) => string): Map<string, Json> {
  const map = new Map<string, Json>();
  const seen = new Map<string, number>();
  for (const item of list) {
    const k = key(item);
    const n = seen.get(k) ?? 0;
    seen.set(k, n + 1);
    map.set(`${k}\u0000${n}`, item);
  }
  return map;
}

function mergeList(base: Json[], local: Json[], remote: Json[], conflicts?: Conflict[], path: string[] = []): Json[] {
  const key = keyer([base, local, remote]);
  const b = indexList(base, key);
  const l = indexList(local, key);
  const r = indexList(remote, key);
  const result: { k: string; v: Json }[] = [];
  for (const [k, v] of l) {
    if (r.has(k)) result.push({ k, v: merge3(b.get(k), v, r.get(k), conflicts, k.startsWith("id:") ? [...path, `#${k.slice(3).split("\u0000")[0]}`] : undefined) as Json });
    else if (!b.has(k) || canonical(b.get(k)) !== canonical(v)) result.push({ k, v }); // added or edited here
  }
  let after = -1;
  for (const [k, v] of r) {
    const at = result.findIndex((x) => x.k === k);
    if (at >= 0) {
      after = at;
      continue;
    }
    const addedThere = !b.has(k);
    const editedThere = b.has(k) && canonical(b.get(k)) !== canonical(v);
    if (!l.has(k) && (addedThere || editedThere)) result.splice(++after, 0, { k, v });
  }
  return result.map((x) => x.v);
}

export function merge3(base: unknown, local: unknown, remote: unknown, conflicts?: Conflict[], path: string[] | undefined = []): unknown {
  const b = canonical(base);
  const l = canonical(local);
  const r = canonical(remote);
  if (l === r || r === b) return local;
  if (l === b) return remote;
  if (Array.isArray(local) && Array.isArray(remote)) {
    return mergeList(Array.isArray(base) ? (base as Json[]) : [], local as Json[], remote as Json[], conflicts, path);
  }
  if (isObject(local) && isObject(remote)) {
    const from = isObject(base) ? base : {};
    const out: Record<string, unknown> = {};
    for (const k of new Set([...Object.keys(local), ...Object.keys(remote)])) {
      const value = merge3(from[k], local[k], remote[k], conflicts, path && [...path, k]);
      if (value !== undefined) out[k] = value;
    }
    return out;
  }
  if (conflicts && path && path.length && !(isObject(local) || Array.isArray(local))) conflicts.push({ path, local, remote });
  return local; // the same value changed on both sides
}
