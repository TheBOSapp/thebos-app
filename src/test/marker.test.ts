import { beforeEach, describe, expect, it, vi } from "vitest";
import { COMPANY_MARKER } from "@/lib/cloudCore";

const g = vi.hoisted(() => {
  class GraphError extends Error {
    constructor(
      public status: number,
      message: string,
    ) {
      super(message);
    }
  }
  const calls: { method: string; path: string }[] = [];
  const state = {
    /** `${driveId}/${folderId}` → marker file content (absent = 404) */
    markers: new Map<string, unknown>(),
    /** folderId → children */
    children: new Map<string, { id: string; name: string; folder?: object }[]>(),
    putStatus: 200,
    server: [] as unknown[],
  };
  const route = async (path: string, init: RequestInit = {}) => {
    const method = init.method ?? "GET";
    calls.push({ method, path });
    const marker = /^\/drives\/([^/]+)\/items\/([^/:]+):\/(.+?)(?::\/content.*)?$/.exec(path);
    if (marker && marker[3]!.includes("bos-company")) {
      const key = `${marker[1]}/${marker[2]}`;
      if (method === "PUT") {
        if (state.putStatus >= 400) throw new GraphError(state.putStatus, "x");
        state.markers.set(key, JSON.parse(String(init.body)));
        return { id: "m" };
      }
      if (!state.markers.has(key)) throw new GraphError(404, "nie ma");
      return { id: "m", name: marker[3], "@microsoft.graph.downloadUrl": `https://dl.test/${key}` };
    }
    const kids = /^\/drives\/([^/]+)\/items\/([^/?]+)\/children/.exec(path);
    if (kids) return { value: state.children.get(kids[2]!) ?? [] };
    throw new GraphError(404, `unexpected ${path}`);
  };
  return { GraphError, calls, state, route };
});

vi.mock("@/lib/microsoft", () => ({
  GraphError: g.GraphError,
  graphJson: async (_a: unknown, path: string, init?: RequestInit) => g.route(path, init),
  graphRequest: async (_a: unknown, path: string, init?: RequestInit) => {
    await g.route(path, init);
    return { ok: true, status: 200 };
  },
  identityToken: async () => "token",
  SHARED_SCOPES: ["shared"],
  SHAREPOINT_SCOPES: ["sp"],
  LOGIN_SCOPES: ["login"],
}));

import { checkServer, companyInFolder, findCompanies, readCompanyMarker, writeCompanyMarker } from "@/lib/cloudStore";
import type { Organization } from "@/lib/cloudCore";

const account = { homeAccountId: "h1" } as never;
const company: Organization = { id: "uuid-1", name: "Łąka", mode: "onedrive", role: "owner", driveId: "d", folderId: "f" };

beforeEach(() => {
  g.calls.length = 0;
  g.state.markers.clear();
  g.state.children.clear();
  g.state.putStatus = 200;
  g.state.server = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url.startsWith("https://dl.test/")) return new Response(JSON.stringify(g.state.markers.get(url.slice("https://dl.test/".length))), { status: 200 });
      if (url.endsWith("/records")) return new Response(JSON.stringify({ records: g.state.server }), { status: url.startsWith("https://bad.") ? 403 : 200 });
      return new Response("", { status: 404 });
    }),
  );
});

describe("company marker", () => {
  it("is written into the company folder and can be read back", async () => {
    expect(await writeCompanyMarker(account, company)).toBe(true);
    const put = g.calls.find((c) => c.method === "PUT")!;
    expect(put.path).toContain(`/drives/d/items/f:/${encodeURIComponent(COMPANY_MARKER)}:/content`);
    expect(put.path).toContain("conflictBehavior=fail"); // never overwrites a marker that is already there
    expect(await readCompanyMarker(account, "d", "f")).toEqual({ id: "uuid-1", name: "Łąka" });
  });
  it("counts an existing marker as done, and a refused write as not done (without throwing)", async () => {
    g.state.putStatus = 409;
    expect(await writeCompanyMarker(account, company)).toBe(true);
    g.state.putStatus = 403;
    expect(await writeCompanyMarker(account, company)).toBe(false);
  });
  it("is not written for a server company", async () => {
    expect(await writeCompanyMarker(account, { id: "s", name: "S", mode: "server", role: "owner", serverUrl: "https://x.test" })).toBe(false);
    expect(g.calls).toHaveLength(0);
  });
  it("reads nothing from a folder without one", async () => {
    expect(await readCompanyMarker(account, "d", "nowhere")).toBeNull();
  });
});

describe("finding companies", () => {
  it("recognises a folder by its marker, or by its name when the marker is missing", async () => {
    g.state.markers.set("d/a", { version: 1, id: "uuid-a", name: "Firma A" });
    expect(await companyInFolder(account, "d", { id: "a", name: "dowolna nazwa" })).toEqual({ driveId: "d", folderId: "a", id: "uuid-a", name: "Firma A", marked: true });
    expect(await companyInFolder(account, "d", { id: "b", name: "The BOS - Firma B - 22222222" })).toEqual({ driveId: "d", folderId: "b", id: "22222222", name: "Firma B", marked: false });
    expect(await companyInFolder(account, "d", { id: "c", name: "Zdjęcia" })).toBeNull();
  });
  it("lists the company folders of a library and skips the confidential folder and everything else", async () => {
    g.state.markers.set("d/a", { version: 1, id: "uuid-a", name: "Firma A" });
    g.state.children.set("root", [
      { id: "a", name: "The BOS - Firma A - 11111111", folder: {} },
      { id: "b", name: "The BOS - Firma B - 22222222", folder: {} },
      { id: "p", name: "The BOS - POUFNE - Firma A - 11111111", folder: {} },
      { id: "x", name: "Zdjęcia", folder: {} },
      { id: "f", name: "The BOS - Plik - 33333333" }, // a file, not a folder
    ]);
    const found = await findCompanies(account, "d", { id: "root", name: "root" });
    expect(found.map((c) => [c.name, c.id, c.marked])).toEqual([
      ["Firma A", "uuid-a", true],
      ["Firma B", "22222222", false],
    ]);
  });
  it("returns the folder itself when it is a company folder (a link to the company folder)", async () => {
    g.state.markers.set("d/a", { version: 1, id: "uuid-a", name: "Firma A" });
    const found = await findCompanies(account, "d", { id: "a", name: "The BOS - Firma A - 11111111" });
    expect(found).toHaveLength(1);
    expect(g.calls.some((c) => c.path.includes("/children"))).toBe(false);
  });
  it("finds nothing in an ordinary folder", async () => {
    g.state.children.set("root", [{ id: "x", name: "Zdjęcia", folder: {} }]);
    expect(await findCompanies(account, "d", { id: "root", name: "Moje" })).toEqual([]);
  });
});

describe("company server check", () => {
  it("normalises the address and asks the server for its records", async () => {
    expect(await checkServer(account, " https://bos.firma.pl/api/ ")).toBe("https://bos.firma.pl/api");
  });
  it("refuses an address that is not https, and a server that refuses the account", async () => {
    await expect(checkServer(account, "http://bos.firma.pl/api")).rejects.toThrow(/https/);
    await expect(checkServer(account, "https://bad.firma.pl/api")).rejects.toThrow(/odmówił dostępu/);
  });
});
