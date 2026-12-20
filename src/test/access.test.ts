import { beforeEach, describe, expect, it } from "vitest";
import {
  adoptLegacyLock,
  biometricAvailable,
  checkSecret,
  hasLegacyLock,
  hasLock,
  LOCAL_SLOT,
  lockConfig,
  lockWait,
  recentlyUnlocked,
  removeAccountLocks,
  removeLock,
  setLockMinutes,
  setSecret,
  siblingSlot,
  slotId,
  slotsOf,
  validPassword,
  validPin,
} from "@/lib/appLock";
import { cleanEmail, decodeOrganizationInvite, encodeOrganizationInvite, readInvite, type Organization } from "@/lib/cloudCore";
import { adminConsentUrl, consentMessage, isConsentError, readConsentReturn } from "@/lib/consent";

const company: Organization = { id: "1", name: "Łąka", mode: "onedrive", role: "owner", driveId: "d", folderId: "f" };

describe("invitation with e-mail and sender", () => {
  it("carries the e-mail and the sender through the link", () => {
    const token = encodeOrganizationInvite(company, { hint: "  Anna@Firma.PL ", by: "Jan Kowalski" });
    const parsed = readInvite(`https://x.test/app/#invite=${token}`);
    expect(parsed.hint).toBe("anna@firma.pl");
    expect(parsed.by).toBe("Jan Kowalski");
    expect(parsed.organization).toEqual({ ...company, role: "member" });
  });
  it("drops an e-mail that is not one, and control characters in the name", () => {
    const parsed = readInvite(encodeOrganizationInvite(company, { hint: "to nie mail", by: "Jan\u0000\nK" }));
    expect(parsed.hint).toBe("");
    expect(parsed.by).not.toMatch(/[\u0000-\u001f]/);
    expect(cleanEmail("a@b")).toBe("");
    expect(cleanEmail("a@b.pl")).toBe("a@b.pl");
  });
  it("still reads an old invitation without the new fields, and never grants ownership", () => {
    const old = encodeOrganizationInvite(company);
    expect(readInvite(old)).toEqual({ organization: { ...company, role: "member" }, hint: "", by: "", person: null });
    expect(decodeOrganizationInvite(old).role).toBe("member");
  });
  it("rejects garbage with a readable message", () => {
    expect(() => readInvite("%%%")).toThrow("Kod firmy jest nieprawidłowy");
  });
});

describe("administrator consent link", () => {
  const options = { clientId: "00001111-aaaa-2222-bbbb-3333cccc4444", redirect: "https://thebosapp.github.io/thebos-app/" };
  it("points at the organizations endpoint with the app's own address and no '+' in the scopes", () => {
    const url = adminConsentUrl(options);
    expect(url.startsWith("https://login.microsoftonline.com/organizations/v2.0/adminconsent?")).toBe(true);
    expect(url).toContain("client_id=00001111-aaaa-2222-bbbb-3333cccc4444");
    expect(url).toContain(`redirect_uri=${encodeURIComponent(options.redirect)}`);
    expect(url).toContain("Files.ReadWrite.All");
    expect(url).not.toContain("Sites.ReadWrite.All");
    expect(url).not.toContain("+");
    expect(adminConsentUrl({ ...options, sharePoint: true })).toContain("Sites.ReadWrite.All");
  });
  it("is empty without a client ID", () => expect(adminConsentUrl({ clientId: "  " })).toBe(""));
  it("builds a message with both links", () => {
    const text = consentMessage({ onedrive: "https://a.test", sharepoint: "https://b.test" }, "Łąka");
    expect(text).toContain("https://a.test");
    expect(text).toContain("https://b.test");
    expect(text).toContain("Łąka");
  });
  it("reads what Microsoft sends back", () => {
    expect(readConsentReturn("?admin_consent=True&tenant=t1&state=bos-consent")).toEqual({ ok: true, tenant: "t1", error: "" });
    expect(readConsentReturn("?error=access_denied&error_description=Odmowa&state=bos-consent")?.ok).toBe(false);
    expect(readConsentReturn("?admin_consent=True&state=other")).toBeNull();
    expect(readConsentReturn("")).toBeNull();
  });
  it("recognises a sign-in that needs the administrator", () => {
    expect(isConsentError(new Error("AADSTS65001: The user or administrator has not consented"))).toBe(true);
    expect(isConsentError({ errorCode: "consent_required", message: "x" })).toBe(true);
    expect(isConsentError(new Error("AADSTS90094: The grant requires admin permission"))).toBe(true);
    expect(isConsentError(new Error("Failed to fetch"))).toBe(false);
  });
});

describe("screen lock", () => {
  const ADMIN = slotId("Jan.Kowalski@Firma.pl", "admin");
  const USER = slotId("jan.kowalski@firma.pl", "user");
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  it("accepts a PIN of 4 to 8 digits or a password of at least 6 characters", () => {
    expect(["1234", "12345678", "000000"].every(validPin)).toBe(true);
    expect(["123", "123456789", "12a4", "", " 1234"].some(validPin)).toBe(false);
    expect(["tajne-haslo", "123456", "a b c d"].every(validPassword)).toBe(true);
    expect(["short", " spacja-z-przodu", "spacja-z-tylu ", ""].some(validPassword)).toBe(false);
  });
  it("the slot belongs to the e-mail whatever its letter case, and to one role", () => {
    expect(slotId(" Jan.Kowalski@Firma.pl ", "user")).toBe(USER);
    expect(siblingSlot(USER)).toBe(ADMIN);
    expect(siblingSlot(ADMIN)).toBe(USER);
  });
  it("opens with the right PIN and never stores the PIN itself", async () => {
    await setSecret(USER, "2468", "pin");
    expect(hasLock(USER)).toBe(true);
    expect(JSON.stringify(lockConfig(USER))).not.toContain("2468");
    expect((await checkSecret(USER, "0000")).ok).toBe(false);
    expect(await checkSecret(USER, "2468")).toEqual({ ok: true });
  });
  it("works with a password too, and refuses a weak one", async () => {
    await expect(setSecret(USER, "abc", "pass")).rejects.toThrow(/6 znaków/);
    await setSecret(USER, "dlugie hasło 1", "pass");
    expect(lockConfig(USER)).toMatchObject({ kind: "pass", len: 0 });
    expect((await checkSecret(USER, "dlugie haslo 1")).ok).toBe(false);
    expect(await checkSecret(USER, "dlugie hasło 1")).toEqual({ ok: true });
  });
  it("pauses after five wrong tries, longer each time, and the right secret waits too", async () => {
    await setSecret(USER, "2468", "pin");
    const now = 1_000_000;
    let last = await checkSecret(USER, "1111", now);
    for (let i = 0; i < 3; i++) last = await checkSecret(USER, "1111", now);
    expect(last).toEqual({ ok: false, wait: 0, left: 1 });
    last = await checkSecret(USER, "1111", now);
    expect(last).toEqual({ ok: false, wait: 30, left: 0 });
    expect(lockWait(USER, now + 10_000)).toBe(20);
    expect(await checkSecret(USER, "2468", now + 10_000)).toEqual({ ok: false, wait: 20, left: 0 });
    expect((await checkSecret(USER, "1111", now + 31_000)).ok).toBe(false);
    expect(lockWait(USER, now + 31_000)).toBe(60);
    expect(await checkSecret(USER, "2468", now + 100_000)).toEqual({ ok: true });
    expect(lockWait(USER, now + 100_000)).toBe(0);
  });
  it("keeps two roles of one person apart: different secrets, separate counters", async () => {
    await setSecret(USER, "2468", "pin");
    await expect(setSecret(ADMIN, "2468", "pin")).rejects.toThrow(/drugiej roli/);
    await setSecret(ADMIN, "13579", "pin");
    expect((await checkSecret(ADMIN, "2468")).ok).toBe(false);
    expect((await checkSecret(USER, "13579")).ok).toBe(false);
    expect(lockConfig(ADMIN)?.fails).toBe(1);
    expect(lockConfig(USER)?.fails).toBe(1);
    expect(await checkSecret(ADMIN, "13579")).toEqual({ ok: true });
    expect(lockConfig(USER)?.fails).toBe(1);
    expect(slotsOf("JAN.KOWALSKI@firma.pl").sort()).toEqual([ADMIN, USER].sort());
  });
  it("another person on the same phone has their own slot", async () => {
    await setSecret(USER, "2468", "pin");
    const other = slotId("ewa@firma.pl", "user");
    expect(hasLock(other)).toBe(false);
    await setSecret(other, "2468", "pin"); // the same secret is fine for a different account
    expect(hasLock(other)).toBe(true);
  });
  it("keeps the chosen time and can be removed; 'forgot' removes every secret of the account", async () => {
    await setSecret(USER, "2468", "pin", 15);
    expect(lockConfig(USER)?.minutes).toBe(15);
    setLockMinutes(USER, -1);
    expect(lockConfig(USER)?.minutes).toBe(-1);
    removeLock(USER);
    expect(hasLock(USER)).toBe(false);
    expect(await checkSecret(USER, "anything")).toEqual({ ok: true });
    await setSecret(USER, "2468", "pin");
    await setSecret(ADMIN, "13579", "pin");
    await setSecret(slotId("ewa@firma.pl", "user"), "1111", "pin");
    removeAccountLocks("Jan.Kowalski@firma.pl");
    expect(hasLock(USER) || hasLock(ADMIN)).toBe(false);
    expect(hasLock(slotId("ewa@firma.pl", "user"))).toBe(true);
  });
  it("remembers the unlocked slot for a minute in this tab", async () => {
    await setSecret(USER, "2468", "pin");
    expect(recentlyUnlocked()).toBe(USER);
    expect(recentlyUnlocked(Date.now() + 61_000)).toBe("");
    removeLock(USER);
    expect(recentlyUnlocked()).toBe("");
  });
  it("turns the old device-wide PIN into the secret of the first slot, once", async () => {
    const legacy = { v: 1, salt: "c2FsdA", hash: "aGFzaA", iter: 150000, len: 6, minutes: 15, fails: 3, until: 0 };
    localStorage.setItem("__bos_lock", JSON.stringify(legacy));
    expect(hasLegacyLock()).toBe(true);
    expect(adoptLegacyLock(USER)).toBe(true);
    expect(hasLegacyLock()).toBe(false);
    expect(lockConfig(USER)).toMatchObject({ kind: "pin", len: 6, minutes: 15, fails: 0, hash: "aGFzaA" });
    expect(adoptLegacyLock(ADMIN)).toBe(false);
    expect(hasLock(ADMIN)).toBe(false);
  });
  it("local work has its own optional slot", async () => {
    expect(hasLock(LOCAL_SLOT)).toBe(false);
    await setSecret(LOCAL_SLOT, "2468", "pin");
    expect(hasLock(LOCAL_SLOT)).toBe(true);
  });
  it("does not claim a fingerprint where the browser has none", async () => {
    expect(await biometricAvailable()).toBe(false);
  });
});

describe("zaproszenie przypisane do jednej osoby", () => {
  const company: Organization = { id: "o1", name: "Budex", mode: "onedrive", role: "owner", driveId: "d", folderId: "f" };
  const people = [
    { id: "p1", name: "Anna Nowak", role: "Murarz", email: "Anna@Budex.pl", invited: "" },
    { id: "p2", name: "Jan Bez Maila", role: "Dźwigowy", email: "", invited: "" },
  ];

  it("osoba z HR: e-mail pochodzi z HR, rola i nazwa trafiają do linku", async () => {
    const { inviteTarget } = await import("@/lib/cloudCore");
    const target = inviteTarget({ source: "hr", personId: "p1" }, people);
    expect(target).toEqual({ ok: true, hint: "anna@budex.pl", person: { kind: "hr", name: "Anna Nowak", role: "Murarz" }, personId: "p1" });
    const read = readInvite(encodeOrganizationInvite(company, { hint: "anna@budex.pl", by: "Jan Prezes", person: { kind: "hr", name: "Anna Nowak", role: "Murarz" } }));
    expect(read.hint).toBe("anna@budex.pl");
    expect(read.person).toEqual({ kind: "hr", name: "Anna Nowak", role: "Murarz" });
    expect(read.organization.role).toBe("member");
  });

  it("osoba z HR bez e-maila albo nie z listy nie dostanie zaproszenia", async () => {
    const { inviteTarget } = await import("@/lib/cloudCore");
    expect(inviteTarget({ source: "hr", personId: "p2" }, people)).toMatchObject({ ok: false, problem: expect.stringContaining("nie ma w HR poprawnego adresu") });
    expect(inviteTarget({ source: "hr", personId: "nie-ma" }, people)).toMatchObject({ ok: false });
  });

  it("inny użytkownik wymaga nazwy, roli i e-maila", async () => {
    const { inviteTarget } = await import("@/lib/cloudCore");
    expect(inviteTarget({ source: "external", name: "", role: "Biuro księgowe", email: "biuro@x.pl" }, [])).toMatchObject({ ok: false });
    expect(inviteTarget({ source: "external", name: "Biuro Kowalski", role: "", email: "biuro@x.pl" }, [])).toMatchObject({ ok: false });
    expect(inviteTarget({ source: "external", name: "Biuro Kowalski", role: "Biuro księgowe", email: "to-nie-email" }, [])).toMatchObject({ ok: false });
    expect(inviteTarget({ source: "external", name: " Biuro  Kowalski ", role: "Biuro księgowe", email: "Biuro@X.pl" }, [])).toEqual({ ok: true, hint: "biuro@x.pl", person: { kind: "external", name: "Biuro Kowalski", role: "Biuro księgowe" } });
  });

  it("stare zaproszenia (bez osoby) nadal się czytają", () => {
    const read = readInvite(encodeOrganizationInvite(company, { hint: "x@y.pl" }));
    expect(read.person).toBeNull();
    expect(read.hint).toBe("x@y.pl");
  });

  it("znaki sterujące i nadmierna długość w nazwie i roli są obcinane", () => {
    const read = readInvite(encodeOrganizationInvite(company, { hint: "x@y.pl", person: { kind: "external", name: "A\u0000B\n" + "x".repeat(200), role: "R\u0007" } }));
    expect(read.person?.name.length).toBeLessThanOrEqual(80);
    expect(read.person?.name).not.toMatch(/[\u0000-\u001f]/);
    expect(read.person?.role).toBe("R");
  });

  it("z cudzego konta z takiego zaproszenia nie wolno skorzystać", async () => {
    const { isForOtherAccount } = await import("@/lib/cloudCore");
    expect(isForOtherAccount({ hint: "anna@budex.pl" }, "Anna@Budex.pl")).toBe(false);
    expect(isForOtherAccount({ hint: "anna@budex.pl" }, "ktos@innego.pl")).toBe(true);
    expect(isForOtherAccount({ hint: "" }, "ktos@innego.pl")).toBe(false); // stare, otwarte zaproszenie
  });
});
