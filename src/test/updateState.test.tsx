import { act, cleanup, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { announce, clearPending, markAvailable, readPending, refreshFromServer, showNotice, skipPending } from "@/lib/updateState";
import { useAppUpdate } from "@/lib/useAppUpdate";

vi.mock("@/lib/pwa", () => ({ installUpdate: vi.fn() }));

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};
const served = (id: string | null) => vi.fn(async () => (id === null ? new Response("", { status: 404 }) : new Response(JSON.stringify({ id }))));

beforeEach(() => {
  cleanup();
  localStorage.clear();
});

describe("a waiting update is remembered on the device", () => {
  it("is still there when the app is opened again, and goes away only once the build changes", () => {
    const store = memory();
    markAvailable(store, "b2", "b1");
    expect(showNotice(readPending(store, "b1"))).toBe(true); // closed and opened again, same old build
    expect(showNotice(readPending(store, "b1"))).toBe(true); // and again
    expect(readPending(store, "b2")).toBeNull(); // the update was installed: nothing waits any more
    expect(readPending(store, "b1")).toBeNull(); // and the stale record is gone for good
  });
  it("skipping hides the notice for that version only", () => {
    const store = memory();
    markAvailable(store, "b2", "b1");
    skipPending(store, "b1");
    expect(showNotice(readPending(store, "b1"))).toBe(false);
    expect(readPending(store, "b1")).not.toBeNull(); // the account panel still offers the update
    markAvailable(store, "b2", "b1"); // the same version is found again: still skipped
    expect(showNotice(readPending(store, "b1"))).toBe(false);
    markAvailable(store, "b3", "b1"); // an even newer one: asks again
    expect(showNotice(readPending(store, "b1"))).toBe(true);
  });
  it("a worker that does not say which version it is keeps an earlier skip", () => {
    const store = memory();
    markAvailable(store, "b2", "b1");
    skipPending(store, "b1");
    markAvailable(store, null, "b1");
    expect(showNotice(readPending(store, "b1"))).toBe(false);
    expect(readPending(store, "b1")?.id).toBe("b2");
  });
  it("ignores a damaged record", () => {
    const store = memory();
    store.setItem("__bos_update", "{nie json");
    expect(readPending(store, "b1")).toBeNull();
    store.setItem("__bos_update", JSON.stringify({ id: "b2" }));
    expect(readPending(store, "b1")).toBeNull();
  });
});

describe("comparing with the server", () => {
  it("records a different build, clears the record when the server has the same one", async () => {
    const store = memory();
    expect(await refreshFromServer(store, "/", "b1", served("b2") as unknown as typeof fetch)).toBe(true);
    expect(readPending(store, "b1")?.id).toBe("b2");
    expect(await refreshFromServer(store, "/", "b1", served("b1") as unknown as typeof fetch)).toBe(false);
    expect(readPending(store, "b1")).toBeNull();
  });
  it("offline or without the file it keeps what is known and never invents an update", async () => {
    const store = memory();
    expect(await refreshFromServer(store, "/", "b1", served(null) as unknown as typeof fetch)).toBe(false);
    markAvailable(store, "b2", "b1");
    expect(await refreshFromServer(store, "/", "b1", vi.fn(async () => { throw new Error("offline"); }) as unknown as typeof fetch)).toBe(true);
    expect(readPending(store, "b1")?.id).toBe("b2");
  });
  it("does nothing in a development build", async () => {
    const store = memory();
    expect(await refreshFromServer(store, "/", "dev", served("b2") as unknown as typeof fetch)).toBe(false);
    expect(readPending(store, "dev")).toBeNull();
  });
});

describe("the notice in the app", () => {
  it("appears when an update is found, survives a restart, and hides after skipping", () => {
    const first = renderHook(() => useAppUpdate());
    expect(first.result.current.notice).toBe(false);
    act(() => {
      markAvailable(localStorage, "b2");
      announce();
    });
    expect(first.result.current.notice).toBe(true);
    first.unmount(); // the app is closed...
    const second = renderHook(() => useAppUpdate()); // ...and opened again: visible from the first render
    expect(second.result.current.notice).toBe(true);
    act(() => second.result.current.skip());
    expect(second.result.current.notice).toBe(false);
    expect(second.result.current.available).toBe(true);
    second.unmount();
    expect(renderHook(() => useAppUpdate()).result.current.notice).toBe(false); // skipping also lasts
  });
  it("is gone when the update is no longer pending", () => {
    markAvailable(localStorage, "b2");
    const { result } = renderHook(() => useAppUpdate());
    expect(result.current.available).toBe(true);
    act(() => {
      clearPending(localStorage);
      announce();
    });
    expect(result.current.available).toBe(false);
  });
});
