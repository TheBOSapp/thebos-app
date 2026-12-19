import { describe, expect, it } from "vitest";
import { syncIndicator } from "@/lib/syncIndicator";
import type { SyncStatus } from "@/lib/useCloudSession";

const base = { signedIn: true, online: true };

describe("syncIndicator", () => {
  it("zielony, gdy synchronizacja działa, także w trakcie rundy (nic nie miga)", () => {
    const a = syncIndicator({ ...base, status: "synced" });
    const b = syncIndicator({ ...base, status: "syncing" });
    expect(a.color).toBe("green");
    expect(b).toEqual(a);
  });
  it("czerwony przy braku internetu (przeglądarka offline albo status offline)", () => {
    expect(syncIndicator({ ...base, online: false, status: "synced" }).color).toBe("red");
    expect(syncIndicator({ ...base, status: "offline" }).color).toBe("red");
  });
  it("żółty przy błędzie synchronizacji i wygasłym logowaniu: aplikacja działa", () => {
    expect(syncIndicator({ ...base, status: "error" }).color).toBe("yellow");
    const s = syncIndicator({ ...base, status: "signin" });
    expect(s.color).toBe("yellow");
    expect(s.detail).toMatch(/Aplikacja działa/);
  });
  it("szary w trybie offline (lokalnie), nawet bez internetu", () => {
    expect(syncIndicator({ signedIn: false, online: true, status: "local" }).color).toBe("grey");
    expect(syncIndicator({ signedIn: false, online: false, status: "local" }).color).toBe("grey");
    expect(syncIndicator({ ...base, status: "local" }).color).toBe("grey");
  });
  it("każdy kolor ma stały, niepusty tekst", () => {
    const all: SyncStatus[] = ["local", "offline", "syncing", "synced", "signin", "error"];
    const labels = new Set(all.map((status) => syncIndicator({ ...base, status }).label));
    for (const l of labels) expect(l.length).toBeGreaterThan(3);
    expect(syncIndicator({ ...base, status: "syncing" }).label).toBe(syncIndicator({ ...base, status: "synced" }).label);
  });
});
