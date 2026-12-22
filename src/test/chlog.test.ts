import { describe, expect, it } from "vitest";
import source from "../../public/mod/logic.js?raw";
import { CONFIDENTIAL } from "@/lib/bosData";

type Change = { entityType: string; entityId: string; field: string; previousValue: unknown; newValue: unknown; label: string; index?: number };
type Entry = Change & { changeId: string; actorUserId: string; timestamp: string; status: string; revertOf?: string; erased?: boolean };
type Rec = Record<string, unknown>;
type Snap = Record<string, Rec[] | null> & { taskWho?: never };
type Item = { entry: Entry; ok: boolean; reason: string; current: unknown; by: Entry | null };
type Op = { entityType: string; entityId: string; kind: "set" | "remove" | "insert"; field?: string; value?: unknown; index?: number };
type Logic = {
  audSnap: (biz: Rec, prev?: Snap) => Snap;
  audDiff: (a: Snap, b: Snap) => Change[];
  audPlan: (data: unknown, log: Entry[], ids: string[]) => { items: Item[]; ops: Op[] };
  audErase: (e: Entry) => Entry;
  audMentions: (e: Entry, name: string, id?: string) => boolean;
};
const mod: { exports: unknown } = { exports: {} };
new Function("module", source)(mod);
const L = mod.exports as Logic;

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const jan = { id: "p1", n: "Jan Kowalski", role: "Stolarz", dept: "Produkcja", phone: "111", eq: [] as unknown[], duty: [] as unknown[], promo: [] as unknown[] };

/** A company on which people make changes one after another, the way the app records them. */
function company(start: Rec) {
  let biz = clone(start);
  const log: Entry[] = [];
  let n = 0;
  const change = (actor: string, edit: (b: Rec) => void) => {
    const before = L.audSnap(biz);
    edit(biz);
    const when = `2026-12-22T10:00:${String(n).padStart(2, "0")}.000Z`;
    const made: Entry[] = L.audDiff(before, L.audSnap(biz)).map((c) => ({ ...c, changeId: `c${++n}`, actorUserId: actor, timestamp: when, status: "applied" }));
    log.push(...made);
    return made;
  };
  return {
    change,
    log,
    get biz() {
      return biz;
    },
    set biz(b: Rec) {
      biz = b;
    },
    plan: (...ids: string[]) => L.audPlan({ ...L.audSnap(biz), taskWho: [] }, log, ids),
  };
}
const people = (b: Rec) => b["people"] as Rec[];
const base = () => company({ people: [jan], lv: [], tm: [], ed: [], rc: [], ob: [] });

describe("dziennik zmian: różnice", () => {
  it("zapisuje po jednym wpisie na zmienione pole, z poprzednią i nową wartością", () => {
    const c = base();
    const made = c.change("hr1", (b) => Object.assign(people(b)[0]!, { role: "Majster", phone: "222" }));
    expect(made.map((m) => [m.field, m.previousValue, m.newValue])).toEqual([["role", "Stolarz", "Majster"], ["phone", "111", "222"]]);
    expect(made[0]).toMatchObject({ entityType: "people", entityId: "p1", label: "Jan Kowalski" });
  });
  it("puste i brakujące wartości to to samo, więc zapis bez zmian nic nie dodaje", () => {
    const c = base();
    expect(c.change("hr1", (b) => Object.assign(people(b)[0]!, { email: "", photo: undefined, eq: [] }))).toEqual([]);
  });
  it("pola techniczne, status dostępności i ślad zaproszenia nie trafiają do dziennika", () => {
    const c = base();
    expect(c.change("hr1", (b) => Object.assign(people(b)[0]!, { _pm: 1, pres: { s: "away" }, inv: { d: "2026-12-22", to: "a@b.pl" } }))).toEqual([]);
    const [add] = c.change("zly", (b) => people(b).push({ id: "p2", n: "Ewa" }));
    people(c.biz)[1]!["pres"] = { s: "busy" };
    expect(c.plan(add!.changeId).items[0]!.ok).toBe(true);
  });
  it("dodanie i usunięcie to wpisy z całym rekordem", () => {
    const c = base();
    const add = c.change("hr1", (b) => people(b).push({ id: "p2", n: "Ewa" }));
    expect(add).toMatchObject([{ field: "*", previousValue: null, newValue: { id: "p2", n: "Ewa" }, index: 1 }]);
    const del = c.change("hr1", (b) => people(b).splice(0, 1));
    expect(del).toMatchObject([{ field: "*", newValue: null, entityId: "p1", index: 0 }]);
  });
  it("liczba dni urlopu wynika z dat i nie ma osobnego wpisu", () => {
    const c = company({ lv: [{ id: "l1", who: "Jan", from: "2026-12-01", to: "2026-12-02", days: 2 }] });
    expect(c.change("hr1", (b) => Object.assign((b["lv"] as Rec[])[0]!, { to: "2026-12-03", days: 3 })).map((m) => m.field)).toEqual(["to"]);
  });
  it("stanowiska rozpoznaje po nazwie, a postęp szkoleń po parze osoba i kurs", () => {
    const c = company({ pos: [{ n: "Murarz", d: ["a"] }], lp: { "p1|k1": 20 } });
    const made = c.change("hr1", (b) => {
      (b["pos"] as Rec[])[0]!["d"] = ["a", "b"];
      (b["lp"] as Rec)["p1|k1"] = 100;
    });
    expect(made.map((m) => [m.entityType, m.entityId, m.field])).toEqual([["pos", "Murarz", "d"], ["lp", "p1|k1", "progress"]]);
  });
  it("przy kolejnej kopii przejmuje niezmienione listy i widzi zmiany w pozostałych", () => {
    const biz = company({ people: [clone(jan)], lv: [], tm: [{ id: "t1", who: "Jan Kowalski", d: "2026-01-02", h: 8 }], ed: [], rc: [], ob: [] }).biz;
    const first = L.audSnap(biz);
    (biz["people"] as Rec[])[0]!["phone"] = "333";
    const second = L.audSnap(biz, first);
    expect(second["tm"]).toBe(first["tm"]);
    expect(second["people"]).not.toBe(first["people"]);
    expect(L.audDiff(first, second)).toMatchObject([{ entityType: "people", field: "phone", previousValue: "111", newValue: "333" }]);
    (biz["tm"] as Rec[]).pop();
    expect(L.audDiff(second, L.audSnap(biz, second))).toMatchObject([{ entityType: "tm", field: "*", newValue: null }]);
  });
});

describe("dziennik zmian: cofanie wybranych wpisów", () => {
  it("cofa tylko wskazany wpis, a pozostałe zmiany zostają", () => {
    const c = base();
    const [role] = c.change("zly", (b) => Object.assign(people(b)[0]!, { role: "Prezes" }));
    c.change("dobry", (b) => Object.assign(people(b)[0]!, { phone: "999" }));
    const plan = c.plan(role!.changeId);
    expect(plan.items.map((i) => i.ok)).toEqual([true]);
    expect(plan.ops).toEqual([{ entityType: "people", entityId: "p1", kind: "set", field: "role", value: "Stolarz" }]);
  });
  it("nie nadpisuje pola, które ktoś zmienił później", () => {
    const c = base();
    const [a] = c.change("zly", (b) => (people(b)[0]!["phone"] = "000"));
    const [b2] = c.change("dobry", (b) => (people(b)[0]!["phone"] = "555"));
    const plan = c.plan(a!.changeId);
    expect(plan.ops).toEqual([]);
    expect(plan.items[0]).toMatchObject({ ok: false, reason: "To pole zmieniono później.", current: "555" });
    expect(plan.items[0]!.by!.changeId).toBe(b2!.changeId);
  });
  it("konflikt także wtedy, gdy późniejsze zmiany wróciły do tej samej wartości", () => {
    const c = base();
    const [a] = c.change("zly", (b) => (people(b)[0]!["phone"] = "000"));
    c.change("dobry", (b) => (people(b)[0]!["phone"] = "555"));
    c.change("dobry", (b) => (people(b)[0]!["phone"] = "000"));
    expect(c.plan(a!.changeId).items[0]!.ok).toBe(false);
  });
  it("konflikt, gdy wartość zmieniła się poza dziennikiem (np. starsza aplikacja)", () => {
    const c = base();
    const [a] = c.change("zly", (b) => (people(b)[0]!["phone"] = "000"));
    people(c.biz)[0]!["phone"] = "777";
    expect(c.plan(a!.changeId).items[0]).toMatchObject({ ok: false, reason: "Wartość zmieniła się od tamtej pory." });
  });
  it("łańcuch zmian tej samej osoby cofa się od najnowszej, a sam starszy wpis daje konflikt", () => {
    const c = base();
    const [a] = c.change("zly", (b) => (people(b)[0]!["phone"] = "222"));
    const [z] = c.change("zly", (b) => (people(b)[0]!["phone"] = "333"));
    expect(c.plan(a!.changeId).items[0]!.ok).toBe(false);
    const both = c.plan(a!.changeId, z!.changeId);
    expect(both.items.map((i) => i.ok)).toEqual([true, true]);
    expect(both.ops.map((o) => o.value)).toEqual(["222", "111"]);
  });
  it("później zmienione powiązane pole przez inną osobę blokuje cofnięcie (daty urlopu i jego akceptacja)", () => {
    const c = company({ lv: [{ id: "l1", who: "Jan", from: "2026-12-01", to: "2026-12-02", st: "Oczekuje", note: "" }] });
    const lv = (b: Rec) => (b["lv"] as Rec[])[0]!;
    const [from] = c.change("zly", (b) => (lv(b)["to"] = "2026-12-20"));
    const [note] = c.change("zly", (b) => (lv(b)["note"] = "x"));
    c.change("szef", (b) => (lv(b)["st"] = "Zaakceptowany"));
    const plan = c.plan(from!.changeId, note!.changeId);
    expect(plan.items.find((i) => i.entry.field === "to")).toMatchObject({ ok: false, reason: "Powiązane pole zmieniono później." });
    expect(plan.items.find((i) => i.entry.field === "note")!.ok).toBe(true);
  });
  it("cofnięcie usunięcia przywraca rekord na to samo miejsce", () => {
    const c = company({ people: [jan, { id: "p2", n: "Ewa" }] });
    const [del] = c.change("zly", (b) => people(b).splice(0, 1));
    const plan = c.plan(del!.changeId);
    expect(plan.ops).toMatchObject([{ kind: "insert", entityId: "p1", index: 0 }]);
  });
  it("nie przywraca usuniętej osoby, gdy dodano ją ponownie", () => {
    const c = base();
    const [del] = c.change("zly", (b) => people(b).splice(0, 1));
    c.change("dobry", (b) => people(b).push({ id: "p9", n: "Jan Kowalski" }));
    expect(c.plan(del!.changeId).items[0]!.ok).toBe(false);
  });
  it("nie usuwa dodanej osoby, która ma już urlop dodany przez kogoś innego", () => {
    const c = base();
    const [add] = c.change("zly", (b) => people(b).push({ id: "p2", n: "Ewa Nowa" }));
    c.change("dobry", (b) => (b["lv"] as Rec[]).push({ id: "l1", who: "Ewa Nowa", from: "2026-12-01", to: "2026-12-02" }));
    expect(c.plan(add!.changeId).items[0]).toMatchObject({ ok: false, reason: "Ta osoba ma już powiązane wpisy: urlopy." });
  });
  it("usuwa dodaną osobę razem z jej urlopem, gdy oba wpisy są zaznaczone", () => {
    const c = base();
    const [add] = c.change("zly", (b) => people(b).push({ id: "p2", n: "Ewa Nowa" }));
    const [leave] = c.change("zly", (b) => (b["lv"] as Rec[]).push({ id: "l1", who: "Ewa Nowa", from: "2026-12-01", to: "2026-12-02" }));
    const plan = c.plan(add!.changeId, leave!.changeId);
    expect(plan.ops.map((o) => [o.entityType, o.kind])).toEqual([["lv", "remove"], ["people", "remove"]]);
  });
  it("nie usuwa dodanego rekordu, który ktoś potem poprawił", () => {
    const c = base();
    const [add] = c.change("zly", (b) => people(b).push({ id: "p2", n: "Ewa" }));
    c.change("dobry", (b) => (people(b)[1]!["phone"] = "1"));
    expect(c.plan(add!.changeId).items[0]!.ok).toBe(false);
  });
  it("nie cofa zmiany nazwiska, gdy nowe nazwisko jest już użyte w innych wpisach", () => {
    const c = base();
    const [name] = c.change("zly", (b) => (people(b)[0]!["n"] = "Jan Nowy"));
    c.change("dobry", (b) => (b["tm"] as Rec[]).push({ id: "t1", who: "Jan Nowy", d: "2026-12-01", h: 8 }));
    expect(c.plan(name!.changeId).items[0]!.ok).toBe(false);
  });
  it("późniejsza zmiana, którą już cofnięto, nie blokuje wcześniejszej", () => {
    const c = base();
    const [a] = c.change("zly", (b) => (people(b)[0]!["phone"] = "222"));
    const [other] = c.change("inny", (b) => (people(b)[0]!["phone"] = "333"));
    // the administrator reverts "other": the entry is marked and a revert entry is appended
    other!.status = "reverted";
    c.change("admin", (b) => (people(b)[0]!["phone"] = "222")).forEach((e) => (e.revertOf = other!.changeId));
    expect(c.plan(a!.changeId).items[0]!.ok).toBe(true);
  });
  it("cofniętego i trwale usuniętego wpisu nie da się cofnąć", () => {
    const c = base();
    const [a] = c.change("zly", (b) => (people(b)[0]!["phone"] = "222"));
    const [r] = c.change("zly", (b) => (people(b)[0]!["role"] = "X"));
    a!.status = "reverted";
    L.audErase(r!);
    const plan = c.plan(a!.changeId, r!.changeId);
    expect(plan.ops).toEqual([]);
    expect(plan.items).toHaveLength(1);
    expect(plan.items[0]!.reason).toBe("Dane z tego wpisu zostały trwale usunięte.");
    expect(r).toMatchObject({ previousValue: null, newValue: null, erased: true });
  });
  it("plan niczego nie zmienia w danych wejściowych", () => {
    const c = base();
    const [a] = c.change("zly", (b) => (people(b)[0]!["phone"] = "222"));
    const before = clone(c.biz);
    c.plan(a!.changeId);
    expect(c.biz).toEqual(before);
  });
});

describe("dziennik zmian: prywatność", () => {
  it("rozpoznaje wpisy, które mówią o usuwanej osobie", () => {
    const e = { entityType: "ed", entityId: "e1", field: "*", previousValue: null, newValue: { who: "Ewa" }, label: "Ewa", changeId: "c", actorUserId: "a", timestamp: "", status: "applied" };
    expect(L.audMentions(e, "Ewa", "p2")).toBe(true);
    expect(L.audMentions(e, "Jan", "p1")).toBe(false);
  });
  it("dziennik danych poufnych leży w folderze poufnym", () => {
    expect(CONFIDENTIAL).toContain("chsec");
    expect(CONFIDENTIAL).not.toContain("chlog");
  });
});
