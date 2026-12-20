import { describe, expect, it, vi } from "vitest";
import { beforeUpdate, runBeforeUpdate } from "@/lib/beforeUpdate";

describe("kopia przed aktualizacją", () => {
  it("uruchamia zarejestrowane czynności i czeka na ich koniec", async () => {
    const order: string[] = [];
    const off = beforeUpdate(async () => {
      await new Promise((r) => setTimeout(r, 20));
      order.push("kopia");
    });
    await runBeforeUpdate(1000);
    order.push("aktualizacja");
    off();
    expect(order).toEqual(["kopia", "aktualizacja"]);
  });

  it("błąd kopii nie blokuje aktualizacji", async () => {
    const off = beforeUpdate(() => {
      throw new Error("brak miejsca");
    });
    await expect(runBeforeUpdate(1000)).resolves.toBeUndefined();
    off();
  });

  it("zbyt wolna kopia nie wstrzymuje aktualizacji dłużej niż limit", async () => {
    const off = beforeUpdate(() => new Promise(() => undefined));
    const started = Date.now();
    await runBeforeUpdate(60);
    expect(Date.now() - started).toBeLessThan(1000);
    off();
  });

  it("wyrejestrowana czynność nie jest już wywoływana", async () => {
    const hook = vi.fn();
    beforeUpdate(hook)();
    await runBeforeUpdate(100);
    expect(hook).not.toHaveBeenCalled();
  });
});
