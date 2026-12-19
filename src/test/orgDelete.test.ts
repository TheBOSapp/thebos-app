import type { AccountInfo } from "@azure/msal-browser";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Organization, UserProfile } from "@/lib/cloudCore";

const calls: { path: string; method: string | undefined }[] = [];
let failures: Record<string, number> = {};
let listing: { name: string; read: () => Promise<{ value: string } | null> }[] = [];
let listError: unknown = null;

vi.mock("@/lib/microsoft", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/microsoft")>();
  return {
    ...original,
    graphRequest: vi.fn(async (_account: unknown, path: string, init?: { method?: string }) => {
      calls.push({ path, method: init?.method });
      const status = failures[path];
      if (status) throw new original.GraphError(status, `HTTP ${status}`);
      return new Response(null, { status: 204 });
    }),
  };
});
vi.mock("@/lib/cloudStore", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/cloudStore")>();
  return {
    ...original,
    recordStore: () => ({
      list: async () => {
        if (listError) throw listError;
        return listing;
      },
    }),
  };
});

import { GraphError } from "@/lib/microsoft";
import { blobKey } from "@/lib/blobs";
import { recordFileName } from "@/lib/cloudStore";
import { stashKey, memoryStore } from "@/lib/localVault";
import { baseKey, CONFIDENTIAL_KEY, stateKey } from "@/lib/microsoftSync";
import { confirmsName, deleteCompanyInCloud, forgetWorkspace, isCompanyGone, mayDeleteOrganization, withoutOrganization } from "@/lib/orgDelete";

const account = { homeAccountId: "acc-1", username: "ala@firma.pl" } as AccountInfo;
const org = (extra: Partial<Organization> = {}): Organization => ({ id: "o1", name: "Budex sp. z o.o.", mode: "onedrive", role: "owner", driveId: "d1", folderId: "f1", ...extra });
const without = (o: Organization, ...keys: (keyof Organization)[]): Organization => {
  const copy: Record<string, unknown> = { ...o };
  for (const key of keys) delete copy[key];
  return copy as unknown as Organization;
};
const confidentialPointer = () => ({ name: recordFileName(CONFIDENTIAL_KEY), read: async () => ({ value: JSON.stringify({ driveId: "d2", folderId: "f2" }) }) });
const itemPath = (drive: string, folder: string) => `/drives/${drive}/items/${folder}`;

beforeEach(() => {
  calls.length = 0;
  failures = {};
  listing = [];
  listError = null;
});

describe("potwierdzenie nazwy organizacji", () => {
  it("ignoruje wielkość liter i nadmiarowe spacje, ale nie drobne różnice", () => {
    expect(confirmsName("  BUDEX   sp. z o.o. ", "Budex sp. z o.o.")).toBe(true);
    expect(confirmsName("budex", "Budex sp. z o.o.")).toBe(false);
    expect(confirmsName("Budex sp. z o.o", "Budex sp. z o.o.")).toBe(false);
    expect(confirmsName("", "")).toBe(false);
  });
  it("rozpoznaje polskie litery niezależnie od zapisu znaków", () => {
    expect(confirmsName("ŁÓDŹ budowa", "Łódź Budowa")).toBe(true);
    expect(confirmsName("Ło\u0301dz\u0301", "Łódź".normalize("NFD"))).toBe(true);
  });
});

describe("kto może usunąć organizację", () => {
  it("tylko właściciel folderu firmy", () => {
    expect(mayDeleteOrganization({ role: "owner" })).toBe(true);
    expect(mayDeleteOrganization({ role: "member" })).toBe(false);
    expect(mayDeleteOrganization(null)).toBe(false);
  });
  it("lista osoby traci tylko tę firmę", () => {
    const profile = { version: 1, settings: {}, trustedDevices: [], devicePairingCode: null, organizations: [org(), org({ id: "o2", name: "Inna" })] } as UserProfile;
    const next = withoutOrganization(profile, "o1");
    expect(next.organizations.map((o) => o.id)).toEqual(["o2"]);
    expect(profile.organizations).toHaveLength(2);
  });
});

describe("usuwanie folderów firmy w OneDrive", () => {
  it("najpierw folder poufny, potem folder firmy", async () => {
    listing = [confidentialPointer()];
    const result = await deleteCompanyInCloud(account, org());
    expect(result).toEqual({ folder: true, confidential: true, server: false });
    const deletes = calls.filter((c) => c.method === "DELETE").map((c) => c.path);
    expect(deletes).toEqual([itemPath("d2", "f2"), itemPath("d1", "f1")]);
  });

  it("firma bez folderu poufnego usuwa tylko swój folder", async () => {
    const result = await deleteCompanyInCloud(account, org());
    expect(result).toEqual({ folder: true, confidential: false, server: false });
    expect(calls.filter((c) => c.method === "DELETE")).toHaveLength(1);
  });

  it("folder, którego już nie ma (404), nie przerywa, więc ponowna próba kończy robotę", async () => {
    listing = [confidentialPointer()];
    failures = { [itemPath("d1", "f1")]: 404 };
    const result = await deleteCompanyInCloud(account, org());
    expect(result).toEqual({ folder: false, confidential: true, server: false });
  });

  it("folder firmy zniknął wcześniej: lista się nie wczyta (404), a mimo to operacja się kończy bez błędu", async () => {
    listError = new GraphError(404, "nie ma");
    failures = { [itemPath("d1", "f1")]: 404 };
    const result = await deleteCompanyInCloud(account, org());
    expect(result).toEqual({ folder: false, confidential: false, server: false });
  });

  it("błąd inny niż 404 przy odczycie wskaźnika folderu poufnego przerywa, żeby nie zostawić poufnych danych", async () => {
    listError = new GraphError(500, "awaria");
    await expect(deleteCompanyInCloud(account, org())).rejects.toMatchObject({ status: 500 });
    expect(calls.filter((c) => c.method === "DELETE")).toHaveLength(0);
  });

  it("brak uprawnień (403) kończy się po polsku i nie usuwa niczego dalej", async () => {
    failures = { [itemPath("d1", "f1")]: 403 };
    await expect(deleteCompanyInCloud(account, org())).rejects.toThrow(/Brak uprawnień do usunięcia folderu firmy/);
  });

  it("inny błąd Microsoft (np. 500) jest zgłaszany, a nie połykany", async () => {
    failures = { [itemPath("d1", "f1")]: 500 };
    await expect(deleteCompanyInCloud(account, org())).rejects.toMatchObject({ status: 500 });
  });

  it("firma na własnym serwerze: aplikacja niczego nie usuwa, tylko to zgłasza", async () => {
    const result = await deleteCompanyInCloud(account, without(org({ mode: "server", serverUrl: "https://serwer.example" }), "driveId", "folderId"));
    expect(result).toEqual({ folder: false, confidential: false, server: true });
    expect(calls).toHaveLength(0);
  });

  it("bez adresu folderu nie zgaduje", async () => {
    await expect(deleteCompanyInCloud(account, without(org(), "folderId"))).rejects.toThrow(/Brakuje adresu folderu/);
    expect(calls).toHaveLength(0);
  });

  it("isCompanyGone obejmuje 404 i 410, ale nie 403", () => {
    expect(isCompanyGone(new GraphError(404, ""))).toBe(true);
    expect(isCompanyGone(new GraphError(410, ""))).toBe(true);
    expect(isCompanyGone(new GraphError(403, ""))).toBe(false);
    expect(isCompanyGone(new Error("x"))).toBe(false);
  });
});

describe("czyszczenie urządzenia po organizacji", () => {
  const stashWith = (...hashes: string[]) => ({ awbos1: JSON.stringify(hashes.map((h) => `bosblob:${h}`)) });

  it("kasuje kopię, bazę synchronizacji i stan poufny tylko tej firmy", async () => {
    const vault = memoryStore();
    await vault.set(stashKey("ws1"), stashWith());
    await vault.set(baseKey("ws1"), { a: 1 });
    await vault.set(stateKey("ws1"), { b: 2 });
    await vault.set(stashKey("ws2"), stashWith());
    const result = await forgetWorkspace(vault, localStorage, "ws1");
    expect(result.entries).toBe(3);
    expect(await vault.get(stashKey("ws1"))).toBeUndefined();
    expect(await vault.get(baseKey("ws1"))).toBeUndefined();
    expect(await vault.get(stateKey("ws1"))).toBeUndefined();
    expect(await vault.get(stashKey("ws2"))).toBeDefined();
  });

  it("zdjęcia tylko tej firmy znikają, a współdzielone z inną firmą zostają", async () => {
    const vault = memoryStore();
    await vault.set(stashKey("ws1"), stashWith("onlyone", "shared"));
    await vault.set(stashKey("ws2"), stashWith("shared"));
    await vault.set(blobKey("onlyone"), "data:image/png;base64,AAAA");
    await vault.set(blobKey("shared"), "data:image/png;base64,BBBB");
    const result = await forgetWorkspace(vault, localStorage, "ws1");
    expect(result.photos).toBe(1);
    expect(await vault.get(blobKey("onlyone"))).toBeUndefined();
    expect(await vault.get(blobKey("shared"))).toBeDefined();
  });

  it("zdjęcie używane przez firmę otwartą teraz (localStorage) zostaje", async () => {
    localStorage.clear();
    localStorage.setItem("awbos1", JSON.stringify(["bosblob:live"]));
    const vault = memoryStore();
    await vault.set(stashKey("ws1"), stashWith("live"));
    await vault.set(blobKey("live"), "data:image/png;base64,CCCC");
    await forgetWorkspace(vault, localStorage, "ws1");
    expect(await vault.get(blobKey("live"))).toBeDefined();
    localStorage.clear();
  });

  it("pusta pamięć nie powoduje błędu i niczego nie zlicza", async () => {
    const result = await forgetWorkspace(memoryStore(), localStorage, "brak");
    expect(result).toEqual({ entries: 0, photos: 0 });
  });
});
