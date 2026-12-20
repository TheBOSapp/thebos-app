import { beforeEach, describe, expect, it } from "vitest";
import {
  cleanTitle,
  companyMarker,
  clearHandoff,
  peekHandoff,
  newCompanyHandoff,
  normalizeProfile,
  parseCompanyFolderName,
  readInvite,
  readMarker,
  rememberHandoff,
  serverCompanyId,
  encodeOrganizationInvite,
  titleOf,
  titleProblem,
  type Organization,
} from "@/lib/cloudCore";

describe("the person's title", () => {
  it("maps the four choices", () => {
    expect(titleOf({ kind: "prezes" })).toBe("Prezes");
    expect(titleOf({ kind: "wlasciciel" })).toBe("Właściciel");
    expect(titleOf({ kind: "inne", text: "  Wspólnik   zarządzający " })).toBe("Wspólnik zarządzający");
    expect(titleOf({ kind: "pozniej" })).toBe("");
  });
  it("asks for a text when 'Inne' is empty, and only then", () => {
    expect(titleProblem({ kind: "inne", text: "   " })).toMatch(/Wpisz swój tytuł/);
    expect(titleProblem({ kind: "inne", text: "Dyrektor" })).toBeNull();
    expect(titleProblem({ kind: "pozniej" })).toBeNull();
    expect(titleProblem({ kind: "wlasciciel" })).toBeNull();
  });
  it("cleans control characters and limits the length", () => {
    expect(cleanTitle("Ja\u0000\nPrezes")).toBe("Ja Prezes");
    expect(cleanTitle("x".repeat(200))).toHaveLength(60);
    expect(cleanTitle(undefined)).toBe("");
  });
  it("is kept in the person's own profile but never travels in an invitation", () => {
    const own: Organization = { id: "1", name: "Łąka", mode: "onedrive", role: "owner", driveId: "d", folderId: "f", title: "Właściciel" };
    expect(normalizeProfile({ organizations: [own] }).organizations[0]?.title).toBe("Właściciel");
    const parsed = readInvite(encodeOrganizationInvite(own));
    expect(parsed.organization.title).toBeUndefined();
    expect(parsed.organization.role).toBe("member");
  });
});

describe("recognising a company from its folder", () => {
  it("reads a marker and rejects anything else", () => {
    const marker = companyMarker({ id: "abc-123", name: "Kowalski Studio" }, Date.UTC(2026, 11, 16));
    expect(marker).toEqual({ version: 1, id: "abc-123", name: "Kowalski Studio", createdAt: "2026-12-16T00:00:00.000Z" });
    expect(readMarker(marker)).toEqual({ id: "abc-123", name: "Kowalski Studio" });
    expect(readMarker({ version: 2, id: "x", name: "y" })).toBeNull();
    expect(readMarker({ version: 1, id: "", name: "y" })).toBeNull();
    expect(readMarker(null)).toBeNull();
    expect(readMarker("text")).toBeNull();
  });
  it("guesses an old company from the folder name, and ignores the confidential folder", () => {
    expect(parseCompanyFolderName("The BOS - Kowalski Studio - 1A2b3c4d")).toEqual({ name: "Kowalski Studio", id: "1a2b3c4d" });
    expect(parseCompanyFolderName("The BOS - Firma - A - B - 00112233")).toEqual({ name: "Firma - A - B", id: "00112233" });
    expect(parseCompanyFolderName("The BOS - POUFNE - Kowalski - 1a2b3c4d")).toBeNull();
    expect(parseCompanyFolderName("Dokumenty")).toBeNull();
    expect(parseCompanyFolderName("The BOS - Bez identyfikatora")).toBeNull();
  });
  it("gives a server the same id every time", () => {
    expect(serverCompanyId("https://bos.firma.pl/api")).toBe(serverCompanyId("https://bos.firma.pl/api"));
    expect(serverCompanyId("https://bos.firma.pl/api")).not.toBe(serverCompanyId("https://inna.firma.pl/api"));
    expect(serverCompanyId("https://bos.firma.pl/api")).toMatch(/^srv-[0-9a-f]{8}$/);
  });
});

describe("hand-off to the app", () => {
  beforeEach(() => clearHandoff());
  const who = { name: "Jan Kowalski", email: " JAN@Firma.pl ", company: "Kowalski Studio", org: "org-1" };
  it("a new company always hands over, so the app can suggest its name", () => {
    rememberHandoff(newCompanyHandoff("create", "", who));
    expect(peekHandoff("org-1")).toEqual({ kind: "create", title: "", name: "Jan Kowalski", email: "jan@firma.pl", company: "Kowalski Studio", org: "org-1" });
  });
  it("joining hands over only when there is a title", () => {
    rememberHandoff(newCompanyHandoff("join", "", who));
    expect(peekHandoff("org-1")).toBeNull();
    rememberHandoff(newCompanyHandoff("join", "Księgowa", who));
    expect(peekHandoff("org-1")?.title).toBe("Księgowa");
    rememberHandoff(newCompanyHandoff("join", "", who));
    expect(peekHandoff("org-1")).toBeNull();
  });
  it("belongs to one organization and is forgotten when used; nothing is written to the browser", () => {
    rememberHandoff(newCompanyHandoff("create", "Właściciel", who));
    expect(peekHandoff("org-2")).toBeNull();
    expect(peekHandoff("")).toBeNull();
    expect(peekHandoff("org-1")?.title).toBe("Właściciel");
    expect(sessionStorage.length + localStorage.length).toBe(0);
    clearHandoff();
    expect(peekHandoff("org-1")).toBeNull();
  });
});
