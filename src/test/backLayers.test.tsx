import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { closeTopLayer, hasLayer, installLayerBridge, registerLayer, useBackLayer } from "@/lib/backLayers";

afterEach(() => {
  cleanup();
  while (closeTopLayer() && hasLayer()) {
    /* close functions in these tests remove their own layer */
  }
  document.body.innerHTML = "";
});

/** A layer that disappears when closed, the way the shell's screens do. */
function layer(name: string, closed: string[]) {
  const remove = registerLayer(() => {
    closed.push(name);
    remove();
  });
  return remove;
}

const press = (key: string) => {
  const event = new KeyboardEvent("keydown", { key, cancelable: true });
  window.dispatchEvent(event);
  return event;
};

describe("shell layers closed by Esc and the system Back", () => {
  it("closes the newest layer first and says when nothing is open", () => {
    const closed: string[] = [];
    layer("panel", closed);
    layer("guide", closed);
    expect(hasLayer()).toBe(true);
    expect(closeTopLayer()).toBe(true);
    expect(closeTopLayer()).toBe(true);
    expect(closed).toEqual(["guide", "panel"]);
    expect(hasLayer()).toBe(false);
    expect(closeTopLayer()).toBe(false);
  });

  it("a layer exists only while active and is closed with the latest function", () => {
    const first = vi.fn();
    const latest = vi.fn();
    const hook = renderHook(({ active, close }) => useBackLayer(active, close), { initialProps: { active: false, close: first } });
    expect(hasLayer()).toBe(false);
    hook.rerender({ active: true, close: first });
    hook.rerender({ active: true, close: latest });
    closeTopLayer();
    expect(first).not.toHaveBeenCalled();
    expect(latest).toHaveBeenCalledTimes(1);
    hook.rerender({ active: false, close: latest });
    expect(hasLayer()).toBe(false);
  });

  it("Esc closes the top layer on any screen and is left alone when nothing is open", () => {
    const closed: string[] = [];
    expect(press("Escape").defaultPrevented).toBe(false); // nothing open: Esc stays free
    layer("panel", closed);
    layer("guide", closed);
    press("Enter");
    expect(press("Escape").defaultPrevented).toBe(true);
    expect(press("Escape").defaultPrevented).toBe(true);
    expect(closed).toEqual(["guide", "panel"]);
    expect(press("Escape").defaultPrevented).toBe(false);
  });

  it("serves the app frame through window.__bosLayers", () => {
    const closed: string[] = [];
    const uninstall = installLayerBridge();
    expect(window.__bosLayers?.open()).toBe(false);
    layer("panel", closed);
    expect(window.__bosLayers?.open()).toBe(true);
    expect(window.__bosLayers?.closeTop()).toBe(true);
    expect(closed).toEqual(["panel"]);
    uninstall();
    expect(window.__bosLayers).toBeUndefined();
  });

  it("tells the app frame when a layer appears and disappears", () => {
    const frame = document.createElement("iframe");
    document.body.appendChild(frame);
    const sync = vi.fn();
    Object.assign(frame.contentWindow as object, { bosNav: { sync } });
    const remove = registerLayer(() => {});
    remove();
    expect(sync).toHaveBeenCalledTimes(2);
  });
});
