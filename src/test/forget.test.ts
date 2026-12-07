import { beforeEach, describe, expect, it } from "vitest";
import { confirmationCode, wipeStorage } from "@/lib/forget";

describe("usuwanie konta z urządzenia", () => {
  beforeEach(() => localStorage.clear());

  it("usuwa dane konta, firmy i zapamiętane ustawienia, ale nie cudze klucze", () => {
    localStorage.setItem("__bos_profile:abc", "{}");
    localStorage.setItem("__bos_device", "id");
    localStorage.setItem("awbos1", "{}");
    localStorage.setItem("bos_errlog", "[]");
    localStorage.setItem("inne", "zostaje");
    const n = wipeStorage(localStorage, true);
    expect(n).toBeGreaterThanOrEqual(4);
    expect(localStorage.getItem("__bos_profile:abc")).toBeNull();
    expect(localStorage.getItem("awbos1")).toBeNull();
    expect(localStorage.getItem("inne")).toBe("zostaje");
  });

  it("pamięć logowania Microsoft zostaje, dopóki robi to wylogowanie", () => {
    localStorage.setItem("msal.account.keys", "[]");
    wipeStorage(localStorage, true);
    expect(localStorage.getItem("msal.account.keys")).toBe("[]");
    wipeStorage(localStorage, false);
    expect(localStorage.getItem("msal.account.keys")).toBeNull();
  });

  it("kod to sześć cyfr", () => {
    expect(confirmationCode(() => 0)).toBe("100000");
    expect(confirmationCode(() => 0.999999)).toMatch(/^\d{6}$/);
  });
});
