import { APP_SCHEMA } from "@/lib/schemaVersion";
import { describe, expect, it } from "vitest";
import source from "../../public/mod/logic.js?raw";

type Tx = { d: string; amt: number; title: string; party: string };
type Logic = {
  parseMt940: (t: string) => Tx[];
  interest: (a: number, rate: number, from: string, to: string) => { days: number; sum: number };
  remaining: (inv: { gross: number; part?: { amt: number }[] }) => number;
  measure: (l: { qty: number; price: number; done: number }[]) => { plan: number; done: number; pct: number };
  invoiceCsv: (l: Record<string, unknown>[]) => string;
  migrate: (b: Record<string, unknown>) => Record<string, unknown>;
  SCHEMA: number;
  check: (b: Record<string, unknown> | null) => { status: "ok" | "older" | "newer"; ver: number; app: number };
};

const mod: { exports: unknown } = { exports: {} };
new Function("module", source)(mod);
const L = mod.exports as Logic;

describe("MT940", () => {
  const sample = ":20:X\n:25:PL1\n:61:2612050105C100,00NTRFNONREF\n:86:020~00PRZELEW~20Zaplata FV/002/2026~32Beta Sp. z o.o.\n:61:2612060106D50,50NTRFNONREF\n:86:020~20Oplata\n";
  it("czyta datę, kwotę, tytuł i kontrahenta", () => {
    const t = L.parseMt940(sample);
    expect(t).toHaveLength(2);
    expect(t[0]).toMatchObject({ d: "2026-12-05", amt: 100, title: "Zaplata FV/002/2026", party: "Beta Sp. z o.o." });
    expect(t[1]?.amt).toBe(-50.5);
  });
  it("pusty plik nie daje operacji", () => expect(L.parseMt940("")).toEqual([]));
});

describe("odsetki i wpłaty", () => {
  it("odsetki proste za dni po terminie", () => {
    expect(L.interest(1000, 14, "2026-11-01", "2026-12-01")).toEqual({ days: 30, sum: 11.51 });
  });
  it("brak odsetek przed terminem", () => expect(L.interest(1000, 14, "2026-12-01", "2026-11-01").sum).toBe(0));
  it("pozostało do zapłaty po wpłatach częściowych", () => {
    expect(L.remaining({ gross: 1230, part: [{ amt: 100 }, { amt: 30.5 }] })).toBe(1099.5);
    expect(L.remaining({ gross: 100, part: [{ amt: 150 }] })).toBe(0);
  });
});

describe("przedmiar i obmiar", () => {
  it("liczy procent wykonania i nie przekracza przedmiaru", () => {
    expect(L.measure([{ qty: 100, price: 50, done: 40 }])).toEqual({ plan: 5000, done: 2000, pct: 40 });
    expect(L.measure([{ qty: 10, price: 10, done: 99 }]).pct).toBe(100);
    expect(L.measure([]).pct).toBe(0);
  });
});

describe("CSV dla księgowej", () => {
  it("separator średnik, przecinek dziesiętny, cudzysłowy", () => {
    const csv = L.invoiceCsv([{ type: "sprzedażowa", id: "FV/1", issue: "2026-12-01", sale: "", due: "", party: 'A;"B"', nip: "", net: 100, vat: 23, gross: 123, st: "do zapłaty" }]);
    const rows = csv.split("\r\n");
    expect(rows).toHaveLength(2);
    expect(rows[1]).toContain('"A;""B"""');
    expect(rows[1]).toContain("123,00");
  });
});

describe("migracje", () => {
  it("podnosi wersję i jest idempotentna", () => {
    const b = L.migrate({ inv: [{ part: "x" }] });
    expect(b["ver"]).toBe(L.SCHEMA);
    expect((b["inv"] as { part: unknown }[])[0]?.part).toEqual([]);
    const again = JSON.stringify(L.migrate(b));
    expect(again).toBe(JSON.stringify(b));
  });
  it("Sprzedaż i CRM: kto miał CRM, dostaje też Sprzedaż (raz), reszta bez zmian", () => {
    const b = L.migrate({
      acl: { Handlowiec: ["crm", "mkt"], Księgowy: ["fin", "inv"] },
      grants: { "role:Prawnik": ["leg"], u7: ["crm"] },
      modOff: ["crm", "wh"],
    }) as { acl: Record<string, string[]>; grants: Record<string, string[]>; modOff: string[] };
    expect(b.acl["Handlowiec"]).toEqual(["crm", "mkt", "sal"]);
    expect(b.acl["Księgowy"]).toEqual(["fin", "inv"]);
    expect(b.grants["u7"]).toEqual(["crm", "sal"]);
    expect(b.grants["role:Prawnik"]).toEqual(["leg"]);
    expect(b.modOff).toEqual(["crm", "wh", "sal"]);
    const again = JSON.stringify(L.migrate(b));
    expect(again).toBe(JSON.stringify(b));
  });
  it("nie dubluje Sprzedaży, gdy administrator już rozdzielił uprawnienia", () => {
    const b = L.migrate({ ver: 4, acl: { Handlowiec: ["crm"] } }) as { acl: Record<string, string[]> };
    expect(b.acl["Handlowiec"]).toEqual(["crm"]);
  });
});

describe("wersja schematu", () => {
  it("APP_SCHEMA w powłoce (src/lib/schemaVersion.ts) równa się liczbie migracji w mod/logic.js", () => {
    expect(APP_SCHEMA).toBe(L.SCHEMA);
  });
  it("migracja nigdy nie obniża wersji danych z nowszej aplikacji", () => {
    const b = L.migrate({ ver: L.SCHEMA + 3, nowePole: { a: 1 } }) as { ver: number; nowePole: unknown };
    expect(b.ver).toBe(L.SCHEMA + 3);
    expect(b.nowePole).toEqual({ a: 1 });
  });
  it("check rozróżnia dane starsze, aktualne i nowsze", () => {
    expect(L.check({ ver: L.SCHEMA }).status).toBe("ok");
    expect(L.check({}).status).toBe("older");
    expect(L.check({ ver: L.SCHEMA + 1 })).toEqual({ status: "newer", ver: L.SCHEMA + 1, app: L.SCHEMA });
  });
});

