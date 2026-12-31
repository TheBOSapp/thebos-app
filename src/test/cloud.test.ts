import { beforeEach, describe, expect, it } from "vitest";
import { blobKey, blobRefs, createBlobs } from "@/lib/blobs";
import { isWorkspaceKey, readDocs, writeDoc } from "@/lib/bosData";
import {
  applyPairing,
  createProfile,
  decodeOrganizationInvite,
  encodeOrganizationInvite,
  generatePairingCode,
  newDevice,
  organizationWorkspace,
  sanitizeFolderName,
  type Organization,
} from "@/lib/cloudCore";
import { recordFileName, type DataRecord, type RecordStore } from "@/lib/cloudStore";
import { memoryStore, OWNER_KEY, switchStorage } from "@/lib/localVault";
import { merge3, type Conflict } from "@/lib/merge";
import { syncWorkspace } from "@/lib/microsoftSync";
import { APP_SCHEMA, schemaOf } from "@/lib/schemaVersion";

const first = newDevice("a", "A");
const second = newDevice("b", "B");

describe("device pairing", () => {
  it("accepts the active code once", () => {
    const code = generatePairingCode(0);
    const profile = { ...createProfile(first), devicePairingCode: code };
    const result = applyPairing(profile, code.code, second, 1000);
    expect(result.error).toBeNull();
    expect(result.profile.trustedDevices.length).toBe(2);
    expect(result.profile.devicePairingCode).toBeNull();
  });
  it("rejects an expired code and burns it after five wrong tries", () => {
    const code = { ...generatePairingCode(0), code: "123456" };
    let profile = { ...createProfile(first), devicePairingCode: code };
    expect(applyPairing(profile, "123456", second, 11 * 60_000).error).toContain("wygasł");
    for (let i = 0; i < 5; i++) profile = applyPairing(profile, "000000", second, 1000).profile as typeof profile;
    expect(profile.devicePairingCode).toBeNull();
    expect(applyPairing(profile, "123456", second, 1000).error).not.toBeNull();
  });
});

describe("invitations", () => {
  const company: Organization = { id: "1", name: "Łąka", mode: "onedrive", role: "owner", driveId: "d", folderId: "f" };
  it("survives the round trip, as code or link, and never grants ownership", () => {
    const token = encodeOrganizationInvite(company);
    expect(decodeOrganizationInvite(token)).toEqual({ ...company, role: "member" });
    expect(decodeOrganizationInvite(`https://x.test/app/#invite=${token}`).name).toBe("Łąka");
  });
  it("refuses a server without https", () => {
    const token = encodeOrganizationInvite({ id: "1", name: "S", mode: "server", role: "owner", serverUrl: "http://x.test" });
    expect(() => decodeOrganizationInvite(token)).toThrow();
  });
  it("cleans folder names", () => expect(sanitizeFolderName('a/b:c*"')).toBe("a b c"));
});

describe("merging", () => {
  it("combines edits of different fields and list items", () => {
    const base = { t: [{ id: 1, n: "x" }], a: 1, b: 1 };
    const here = { t: [{ id: 1, n: "x" }, { id: 2, n: "here" }], a: 2, b: 1 };
    const there = { t: [{ id: 1, n: "there" }, { id: 3, n: "new" }], a: 1, b: 3 };
    const out = merge3(base, here, there) as typeof base;
    expect(out.a).toBe(2);
    expect(out.b).toBe(3);
    expect(out.t.map((x) => x.id).sort()).toEqual([1, 2, 3]);
    expect(out.t.find((x) => x.id === 1)!.n).toBe("there");
  });
  it("reports a field changed on both sides and keeps this device's value", () => {
    const found: Conflict[] = [];
    const out = merge3({ inv: [{ id: "A", due: "1", note: "x" }] }, { inv: [{ id: "A", due: "2", note: "x" }] }, { inv: [{ id: "A", due: "3", note: "y" }] }, found);
    expect(out).toEqual({ inv: [{ id: "A", due: "2", note: "y" }] });
    expect(found).toEqual([{ path: ["inv", "#A", "due"], local: "2", remote: "3" }]);
  });
  it("keeps a deletion", () => expect(merge3(["a", "b"], ["b"], ["a", "b", "c"])).toEqual(["b", "c"]));
});

function fakeCloud(): RecordStore {
  const files = new Map<string, { record: DataRecord; version: number }>();
  return {
    list: async () => [...files].map(([name, f]) => ({ name, eTag: String(f.version), read: async () => f.record })),
    write: async (name, record, previous) => {
      const old = files.get(name);
      if ((old ? String(old.version) : null) !== (previous?.eTag ?? null)) throw new Error("conflict");
      const version = (old?.version ?? 0) + 1;
      files.set(name, { record, version });
      return { eTag: String(version) };
    },
  };
}

const business = (name: string) => JSON.stringify([{ id: 7, mode: "own", role: "Prezes", biz: { name, tasks: [] } }]);

describe("workspaces and synchronisation", () => {
  beforeEach(() => localStorage.clear());

  it("never reads foreign keys such as sign-in tokens", () => {
    localStorage.setItem("msal.token", "secret");
    localStorage.setItem("other-app", "x");
    localStorage.setItem("awlist", business("A"));
    expect(Object.keys(readDocs(localStorage).docs)).toEqual(["biz/7"]);
    expect(isWorkspaceKey("msal.token")).toBe(false);
  });

  it("keeps each workspace separate on the device", async () => {
    const vault = memoryStore();
    localStorage.setItem("awlist", business("made before sign-in"));
    await switchStorage(localStorage, vault, "personal:me");
    expect(localStorage.getItem("awlist")).toContain("before");
    await switchStorage(localStorage, vault, "org:me:1:x");
    expect(localStorage.getItem("awlist")).toBeNull();
    await switchStorage(localStorage, vault, "local");
    expect(localStorage.getItem("awlist")).toBeNull();
    await switchStorage(localStorage, vault, "personal:me");
    expect(localStorage.getItem("awlist")).toContain("before");
  });

  it("sends data, receives it elsewhere without touching the local view, and propagates deletion", async () => {
    const cloud = fakeCloud();
    const a = memoryStore();
    const b = memoryStore();
    const run = (vault: ReturnType<typeof memoryStore>) =>
      syncWorkspace({ store: cloud, storage: localStorage, vault, workspaceId: "w", mayApply: () => true });
    localStorage.setItem(OWNER_KEY, "w");
    localStorage.setItem("awlist", business("Firma"));
    await run(a);
    const deviceA = localStorage.getItem("awlist")!;
    localStorage.setItem("awlist", "[]");
    await run(b);
    expect(readDocs(localStorage).docs["biz/7"]).toContain("Firma");
    writeDoc(localStorage, "biz/7", null);
    await run(b);
    localStorage.setItem("awlist", deviceA);
    await run(a);
    expect(localStorage.getItem("awlist")).toBe("[]");
  });

  it("names files uniquely regardless of letter case", () => {
    expect(recordFileName("kv/A").toLowerCase()).not.toBe(recordFileName("kv/a").toLowerCase());
  });

  it("keeps a separate device copy when a company moves", () => {
    const company: Organization = { id: "1", name: "F", mode: "onedrive", role: "owner", driveId: "d", folderId: "f" };
    expect(organizationWorkspace("me", company).id).not.toBe(organizationWorkspace("me", { ...company, folderId: "g" }).id);
  });
});

describe("photos outside localStorage", () => {
  beforeEach(() => localStorage.clear());
  const photo = `data:image/jpeg;base64,${"QUJD".repeat(2000)}`;
  const withPhoto = JSON.stringify([{ id: 7, mode: "own", biz: { name: "F", ph: photo } }]);

  it("moves a photo to the vault and gives it back unchanged", async () => {
    const vault = memoryStore();
    localStorage.setItem("awlist", withPhoto);
    const blobs = createBlobs(vault);
    await blobs.prepare(localStorage);
    const short = localStorage.getItem("awlist")!;
    expect(short.length < 300).toBe(true);
    expect(await vault.get(blobKey(blobRefs(short)[0]!))).toBe(photo);
    expect(blobs.bridge.hydrate(short)).toBe(withPhoto);
    expect(createBlobs(memoryStore()).bridge.hydrate(short)).toBe(short);
  });

  it("sends the photo with the record and brings it to another device", async () => {
    const cloud = fakeCloud();
    const a = memoryStore();
    const b = memoryStore();
    const run = (vault: ReturnType<typeof memoryStore>) =>
      syncWorkspace({ store: cloud, storage: localStorage, vault, workspaceId: "w", mayApply: () => true });
    localStorage.setItem(OWNER_KEY, "w");
    localStorage.setItem("awlist", withPhoto);
    await createBlobs(a).prepare(localStorage);
    await run(a);
    localStorage.setItem("awlist", "[]");
    await run(b);
    const hash = blobRefs(localStorage.getItem("awlist")!)[0]!;
    expect(await b.get(blobKey(hash))).toBe(photo);
    expect((await cloud.list()).length).toBe(2);
    const record = (await Promise.all((await cloud.list()).map((e) => e.read()))).find((r) => r!.key === "biz/7")!;
    expect(record.value!.length < 300).toBe(true);
  });
});

describe("confidential folder", () => {
  beforeEach(() => localStorage.clear());
  const company = JSON.stringify([{ id: 7, mode: "own", biz: { name: "F", cash: 500, inv: [{ id: "FV1" }], tasks: [], snap: { cash: 1, tasks: 2 } } }]);
  const biz = () => (JSON.parse(localStorage.getItem("awlist")!) as { biz: { cash: number; inv: unknown[]; name: string } }[])[0]!.biz;

  function setup() {
    const main = fakeCloud();
    const secret = fakeCloud();
    const state = { refused: false };
    const guarded: RecordStore = {
      list: async () => {
        if (state.refused) throw Object.assign(new Error("403"), { status: 403 });
        return secret.list();
      },
      write: secret.write,
    };
    const run = (vault: ReturnType<typeof memoryStore>, owner = false) =>
      syncWorkspace({ store: main, storage: localStorage, vault, workspaceId: "w", mayApply: () => true, confidential: { open: () => guarded, owner } });
    const enable = () => main.write(recordFileName("cfg/confidential"), { key: "cfg/confidential", value: '{"driveId":"d","folderId":"s"}', changedAt: "" }, null);
    const texts = async (s: RecordStore) => (await Promise.all((await s.list()).map((e) => e.read()))).map((r) => r!.value).join("");
    return { main, secret, state, run, enable, texts };
  }

  it("moves finances apart, hides them without access and keeps them with access", async () => {
    const t = setup();
    const owner = memoryStore();
    const member = memoryStore();
    const accountant = memoryStore();
    localStorage.setItem(OWNER_KEY, "w");
    localStorage.setItem("awlist", company);
    await t.run(owner, true);
    const ownerCopy = company;
    await t.enable();
    await t.run(owner, true);
    expect(await t.texts(t.main)).not.toContain("FV1");
    expect(await t.texts(t.secret)).toContain("FV1");
    expect(biz().cash).toBe(500);

    // an employee who had the data before loses it, and cannot damage it
    localStorage.setItem("awlist", ownerCopy);
    t.state.refused = true;
    await t.run(member);
    expect(biz().cash).toBe(0);
    expect(biz().inv.length).toBe(0);
    const edited = JSON.parse(localStorage.getItem("awlist")!);
    edited[0].biz.name = "G";
    localStorage.setItem("awlist", JSON.stringify(edited));
    await t.run(member);

    // a new device with access gets everything
    t.state.refused = false;
    localStorage.setItem("awlist", "[]");
    await t.run(accountant);
    expect(biz().cash).toBe(500);
    expect(biz().inv.length).toBe(1);
    expect(biz().name).toBe("G");
    await t.run(accountant);
    expect(await t.texts(t.secret)).toContain("FV1");
    expect(await t.texts(t.main)).not.toContain("FV1");
  });

  const withAccounts = JSON.stringify([
    { id: 7, mode: "own", biz: { name: "F", cash: 500, bacc: [{ id: "A1", iban: "PL-KONTO" }], dun: { rate: 14, cases: { FV9: { note: "SPRAWA" } } }, tasks: [] } },
  ]);
  const full = () => (JSON.parse(localStorage.getItem("awlist")!) as { biz: { bacc?: unknown[]; dun?: { cases?: object } } }[])[0]!.biz;

  it("moves bank accounts and collections out of a company record written before they were confidential", async () => {
    const t = setup();
    const owner = memoryStore();
    localStorage.setItem(OWNER_KEY, "w");
    localStorage.setItem("awlist", withAccounts);
    await t.run(owner, true); // no confidential folder yet: everything is in the company record
    expect(await t.texts(t.main)).toContain("PL-KONTO");
    const old = await t.texts(t.main);
    await t.enable();

    // a new device with access meets the old-format record first: nothing may be lost
    localStorage.setItem("awlist", "[]");
    const fresh = memoryStore();
    await t.run(fresh);
    expect(old).toContain("SPRAWA");
    expect(full().bacc?.length).toBe(1);
    await t.run(fresh);
    expect(await t.texts(t.main)).not.toContain("PL-KONTO");
    expect(await t.texts(t.main)).not.toContain("SPRAWA");
    expect(await t.texts(t.secret)).toContain("PL-KONTO");
    expect(await t.texts(t.secret)).toContain("SPRAWA");
    expect(full().bacc?.length).toBe(1);
    expect(Object.keys(full().dun?.cases ?? {})).toEqual(["FV9"]);

    // without access they are gone from the device
    t.state.refused = true;
    await t.run(memoryStore());
    expect(full().bacc).toEqual([]);
    expect(full().dun).toEqual({});
  });

  it("the owner's device that already synced the old format moves accounts without losing them", async () => {
    const t = setup();
    const owner = memoryStore();
    localStorage.setItem(OWNER_KEY, "w");
    localStorage.setItem("awlist", withAccounts);
    await t.run(owner, true); // the base of this device still has the accounts in the company record
    await t.enable();
    // the folder already holds a confidential record of the old shape
    await t.secret.write(recordFileName("sec/7"), { key: "sec/7", value: '{"data":{"cash":500},"id":7,"snap":{}}', changedAt: "" }, null);
    await t.run(owner, true);
    await t.run(owner, true);
    expect(full().bacc?.length).toBe(1);
    expect(await t.texts(t.main)).not.toContain("PL-KONTO");
    expect(await t.texts(t.secret)).toContain("PL-KONTO");
    expect(await t.texts(t.secret)).toContain("SPRAWA");
  });

  it("a confidential record written before the move does not wipe accounts already on the device", async () => {
    localStorage.setItem("awlist", withAccounts);
    writeDoc(localStorage, "sec/7", JSON.stringify({ id: 7, data: { cash: 9 }, snap: {} }), "full");
    expect(full().bacc?.length).toBe(1);
  });

  it("never wipes the owner's data when the folder cannot be opened", async () => {
    const t = setup();
    localStorage.setItem(OWNER_KEY, "w");
    localStorage.setItem("awlist", company);
    await t.enable();
    t.state.refused = true;
    let failed = false;
    await t.run(memoryStore(), true).catch(() => (failed = true));
    expect(failed).toBe(true);
    expect(biz().cash).toBe(500);
  });
});

describe("wersja schematu danych (dwie osoby na różnych wersjach aplikacji)", () => {
  beforeEach(() => localStorage.clear());

  const cloudWithFiles = () => {
    const files = new Map<string, { record: DataRecord; version: number }>();
    const store: RecordStore = {
      list: async () => [...files].map(([name, f]) => ({ name, eTag: String(f.version), read: async () => f.record })),
      write: async (name, record, previous) => {
        const old = files.get(name);
        if ((old ? String(old.version) : null) !== (previous?.eTag ?? null)) throw new Error("conflict");
        const version = (old?.version ?? 0) + 1;
        files.set(name, { record, version });
        return { eTag: String(version) };
      },
    };
    return { store, files };
  };
  const biz = (name: string, ver?: number) => JSON.stringify([{ id: 7, mode: "own", role: "Prezes", biz: { name, ...(ver === undefined ? {} : { ver }) } }]);
  const run = (store: RecordStore, vault: ReturnType<typeof memoryStore>) =>
    syncWorkspace({ store, storage: localStorage, vault, workspaceId: "w", mayApply: () => true });

  it("podpisuje każdy zapisany rekord wersją schematu tej aplikacji", async () => {
    const { store, files } = cloudWithFiles();
    localStorage.setItem(OWNER_KEY, "w");
    localStorage.setItem("awlist", biz("Firma"));
    const result = await run(store, memoryStore());
    expect(result.newer).toBe(0);
    const record = files.get(recordFileName("biz/7"))!.record;
    expect(record.schemaVersion).toBe(APP_SCHEMA);
  });

  it("rekord z nowszą wersją nie jest wczytywany ani nadpisywany, a osoba jest o tym informowana", async () => {
    const { store, files } = cloudWithFiles();
    const vault = memoryStore();
    localStorage.setItem(OWNER_KEY, "w");
    // ktoś na nowszej aplikacji zapisał firmę z nowym polem
    const newerValue = JSON.stringify({ biz: { name: "Firma z przyszłości", nowePole: "ważne" }, id: 7, setup: false });
    files.set(recordFileName("biz/7"), { record: { key: "biz/7", value: newerValue, changedAt: "2026-12-18T00:00:00Z", schemaVersion: APP_SCHEMA + 1 }, version: 1 });
    // ta aplikacja ma własną, starszą kopię i zmienia ją
    localStorage.setItem("awlist", biz("Moja zmiana"));
    const result = await run(store, vault);
    expect(result.newer).toBe(1);
    expect(result.newerSchema).toBe(APP_SCHEMA + 1);
    expect(files.get(recordFileName("biz/7"))!.record.value).toBe(newerValue); // chmura nietknięta
    expect(files.get(recordFileName("biz/7"))!.version).toBe(1); // nic nie zapisano
    expect(localStorage.getItem("awlist")).toContain("Moja zmiana"); // nic nie wczytano
    expect(result.pending).toBe(1); // zmiana z tego urządzenia czeka na aktualizację aplikacji
  });

  it("rozpoznaje nowszą wersję także po biz.ver wewnątrz firmy (bez podpisu rekordu)", async () => {
    const { store, files } = cloudWithFiles();
    localStorage.setItem(OWNER_KEY, "w");
    const value = JSON.stringify({ biz: { name: "X", ver: APP_SCHEMA + 2 }, id: 7, setup: false });
    files.set(recordFileName("biz/7"), { record: { key: "biz/7", value, changedAt: "2026-12-18T00:00:00Z" }, version: 1 });
    localStorage.setItem("awlist", "[]");
    const result = await run(store, memoryStore());
    expect(result.newer).toBe(1);
    expect(result.newerSchema).toBe(APP_SCHEMA + 2);
    expect(localStorage.getItem("awlist")).toBe("[]");
  });

  it("nie wysyła lokalnej kopii, która pochodzi z nowszej wersji (np. po cofnięciu aplikacji)", async () => {
    const { store, files } = cloudWithFiles();
    localStorage.setItem(OWNER_KEY, "w");
    localStorage.setItem("awlist", biz("Z nowszej", APP_SCHEMA + 1));
    const result = await run(store, memoryStore());
    expect(result.newer).toBe(1);
    expect(files.size).toBe(0);
  });

  it("stare rekordy (bez podpisu albo ze starszą wersją) działają jak dotąd i dostają podpis przy zapisie", async () => {
    const { store, files } = cloudWithFiles();
    const vault = memoryStore();
    localStorage.setItem(OWNER_KEY, "w");
    const old = JSON.stringify({ biz: { name: "Stara" }, id: 7, setup: false });
    files.set(recordFileName("biz/7"), { record: { key: "biz/7", value: old, changedAt: "2026-01-01T00:00:00Z", schemaVersion: APP_SCHEMA - 1 }, version: 1 });
    localStorage.setItem("awlist", "[]");
    const first = await run(store, vault);
    expect(first.newer).toBe(0);
    expect(first.applied).toBe(1);
    expect(localStorage.getItem("awlist")).toContain("Stara");
    // zmiana tutaj → zapis z nowym podpisem
    localStorage.setItem("awlist", biz("Stara po zmianie"));
    await run(store, vault);
    expect(files.get(recordFileName("biz/7"))!.record.schemaVersion).toBe(APP_SCHEMA);
  });
});

describe("schemaOf", () => {
  it("bierze większą z wartości: podpis rekordu albo biz.ver", () => {
    expect(schemaOf("biz/1", JSON.stringify({ biz: { ver: 3 } }), 2)).toBe(3);
    expect(schemaOf("biz/1", JSON.stringify({ biz: { ver: 1 } }), 5)).toBe(5);
    expect(schemaOf("acc/1", "{}", undefined)).toBe(0);
    expect(schemaOf("biz/1", "nie json", undefined)).toBe(0);
    expect(schemaOf("biz/1", null, 4)).toBe(4);
  });
});
