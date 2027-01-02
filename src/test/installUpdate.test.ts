import { describe, expect, it } from "vitest";
import { beforeUpdate } from "@/lib/beforeUpdate";
import { installUpdate } from "@/lib/pwa";
import { isInstalling } from "@/lib/updateState";

describe("instalowanie aktualizacji", () => {
  it("kolejne kliknięcia nic nie dodają, a stan „instaluję” jest widoczny od razu", async () => {
    let runs = 0;
    const off = beforeUpdate(() => new Promise(() => void runs++));
    installUpdate();
    installUpdate();
    installUpdate();
    expect(isInstalling()).toBe(true);
    await new Promise((r) => setTimeout(r, 10));
    expect(runs).toBe(1);
    off();
  });
});
