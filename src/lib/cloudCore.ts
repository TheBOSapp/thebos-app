// Pure rules for Microsoft profiles, device pairing, organisations and invitations.
export type OrganizationMode = "sharepoint" | "onedrive" | "server";
export type OrganizationRole = "owner" | "member";

export interface Organization {
  id: string;
  name: string;
  mode: OrganizationMode;
  role: OrganizationRole;
  driveId?: string;
  folderId?: string;
  siteId?: string;
  serverUrl?: string;
  /** The person's own title in this company (e.g. "Właściciel"). Kept only in their own profile; never travels in an invitation. */
  title?: string;
}

export interface TrustedDevice {
  id: string;
  name: string;
  addedAt: string;
  lastSeenAt: string;
}

export interface DevicePairingCode {
  code: string;
  expiresAt: string;
  attempts?: number;
}

export interface UserProfile {
  version: 1;
  settings: Record<string, string>;
  trustedDevices: TrustedDevice[];
  devicePairingCode: DevicePairingCode | null;
  organizations: Organization[];
}

export interface Workspace {
  /** Also names the on-device copy of the data, so it includes the account. */
  id: string;
  name: string;
  organization: Organization | null;
}

export const LOCAL_WORKSPACE_ID = "local";
export const PAIRING_MINUTES = 10;
export const MAX_PAIRING_ATTEMPTS = 5;

export function personalWorkspace(accountId: string): Workspace {
  return { id: `personal:${accountId}`, name: "Konto osobiste", organization: null };
}

export function organizationWorkspace(accountId: string, organization: Organization): Workspace {
  // The location is part of the name: a device copy of one folder must never be uploaded into another.
  const location = organization.serverUrl ?? `${organization.driveId}/${organization.folderId}`;
  return { id: `org:${accountId}:${organization.id}:${location}`, name: organization.name, organization };
}

/* ---- profile and trusted devices ---- */

export function newDevice(id: string, name: string, now = Date.now()): TrustedDevice {
  const at = new Date(now).toISOString();
  return { id, name, addedAt: at, lastSeenAt: at };
}

export function createProfile(device: TrustedDevice): UserProfile {
  return { version: 1, settings: {}, trustedDevices: [device], devicePairingCode: null, organizations: [] };
}

const isText = (v: unknown): v is string => typeof v === "string" && v.length > 0;

function isOrganization(o: unknown): o is Organization {
  const x = o as Partial<Organization> | null;
  if (!x || !isText(x.id) || !isText(x.name)) return false;
  if (x.mode === "server") return isText(x.serverUrl);
  return (x.mode === "onedrive" || x.mode === "sharepoint") && isText(x.driveId) && isText(x.folderId);
}

export function normalizeProfile(value: unknown): UserProfile {
  if (!value || typeof value !== "object") throw new Error("Plik z listą Twoich firm w OneDrive (user-profile.json) jest uszkodzony.");
  const input = value as Partial<UserProfile>;
  const code = input.devicePairingCode;
  return {
    version: 1,
    settings: input.settings && typeof input.settings === "object" ? input.settings : {},
    trustedDevices: Array.isArray(input.trustedDevices)
      ? input.trustedDevices.filter((d): d is TrustedDevice => !!d && isText(d.id) && typeof d.name === "string")
      : [],
    devicePairingCode: code && isText(code.code) && isText(code.expiresAt) ? code : null,
    organizations: Array.isArray(input.organizations) ? input.organizations.filter(isOrganization) : [],
  };
}

export function isTrusted(profile: UserProfile, deviceId: string): boolean {
  return profile.trustedDevices.some((d) => d.id === deviceId);
}

export function codeFromFraction(fraction: number): string {
  if (!Number.isFinite(fraction) || fraction < 0 || fraction >= 1) throw new Error("Wartość losowa musi być z zakresu [0, 1).");
  return String(Math.floor(fraction * 1_000_000)).padStart(6, "0");
}

export function generatePairingCode(now = Date.now()): DevicePairingCode {
  const values = new Uint32Array(1);
  crypto.getRandomValues(values);
  return {
    code: codeFromFraction((values[0] ?? 0) / 4_294_967_296),
    expiresAt: new Date(now + PAIRING_MINUTES * 60_000).toISOString(),
    attempts: 0,
  };
}

/** Checks a code typed on a new device. The returned profile must be saved also after a failure (attempt counter). */
export function applyPairing(
  profile: UserProfile,
  entered: string,
  device: TrustedDevice,
  now = Date.now(),
): { profile: UserProfile; error: string | null } {
  if (isTrusted(profile, device.id)) return { profile, error: null };
  const expected = profile.devicePairingCode;
  if (!expected) return { profile, error: "Brak aktywnego kodu. Wygeneruj kod na zatwierdzonym urządzeniu." };
  if (!(Date.parse(expected.expiresAt) > now)) {
    return { profile: { ...profile, devicePairingCode: null }, error: "Kod wygasł. Wygeneruj nowy kod na zatwierdzonym urządzeniu." };
  }
  if (entered !== expected.code) {
    const attempts = (expected.attempts ?? 0) + 1;
    const burned = attempts >= MAX_PAIRING_ATTEMPTS;
    return {
      profile: { ...profile, devicePairingCode: burned ? null : { ...expected, attempts } },
      error: burned
        ? "Zbyt wiele błędnych prób. Kod został unieważniony. Wygeneruj nowy."
        : `Nieprawidłowy kod. Pozostało prób: ${MAX_PAIRING_ATTEMPTS - attempts}.`,
    };
  }
  return { profile: { ...profile, devicePairingCode: null, trustedDevices: [...profile.trustedDevices, device] }, error: null };
}

export function removeDevice(profile: UserProfile, deviceId: string): UserProfile {
  return { ...profile, devicePairingCode: null, trustedDevices: profile.trustedDevices.filter((d) => d.id !== deviceId) };
}

/* ---- organisations and invitations ---- */

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/g, "");
}

export function textToBase64Url(text: string): string {
  return bytesToBase64Url(new TextEncoder().encode(text));
}

function base64UrlToText(value: string): string {
  const base64 = value.replaceAll("-", "+").replaceAll("_", "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  return new TextDecoder().decode(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)));
}

export function normalizeServerUrl(value: string): string {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error("Podaj pełny adres serwera, np. https://bos.twojafirma.pl/api");
  }
  if (url.protocol !== "https:" || url.username || url.password) throw new Error("Adres serwera musi zaczynać się od https:// i nie może zawierać hasła.");
  return `${url.origin}${url.pathname.replace(/\/+$/, "")}`;
}

/**
 * The one person an invitation is written for. `hr`: somebody from the company's own people list (HR); `external`: another user with
 * their own name and role, e.g. an outside accounting or HR office. Names and roles are only labels; the e-mail (`hint`) is what binds the link.
 */
export interface InvitePerson {
  kind: "hr" | "external";
  name: string;
  role: string;
}

/** Extra data an invitation may carry: the e-mail the person is expected to sign in with, who invited them and who they are. */
export interface InviteMeta {
  hint?: string | undefined;
  by?: string | undefined;
  person?: InvitePerson | undefined;
}

// eslint-disable-next-line no-control-regex
const cleanLabel = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Returns a tidy person, or null when there is nothing usable (a name is the minimum). */
export function cleanInvitePerson(value: unknown): InvitePerson | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const name = cleanLabel(raw["name"], 80);
  if (!name) return null;
  return { kind: raw["kind"] === "external" ? "external" : "hr", name, role: cleanLabel(raw["role"], 60) };
}

const EMAIL = /^[^\s@<>"']{1,64}@[^\s@<>"']{1,120}\.[^\s@<>"']{2,24}$/;

export function cleanEmail(value: string | undefined): string {
  const email = (value ?? "").trim().toLowerCase();
  return EMAIL.test(email) ? email : "";
}

export function encodeOrganizationInvite(organization: Organization, meta: InviteMeta = {}): string {
  const { role: _role, ...shared } = organization;
  const extra: Record<string, string> = {};
  const hint = cleanEmail(meta.hint);
  if (hint) extra["hint"] = hint;
  // eslint-disable-next-line no-control-regex
  const by = (meta.by ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 80);
  if (by) extra["by"] = by;
  const person = cleanInvitePerson(meta.person);
  return textToBase64Url(JSON.stringify({ version: 1, organization: shared, ...extra, ...(person ? { person } : {}) }));
}

export interface ParsedInvite {
  organization: Organization;
  /** The e-mail the invitation was written for, or "". */
  hint: string;
  /** Who sent it, or "". */
  by: string;
  /** The person it is written for, or null for an older, open invitation. */
  person: InvitePerson | null;
}

/** A person of the open company as the app lists them (HR / Zespół). */
export interface PersonOption {
  id: string;
  name: string;
  role: string;
  email: string;
  /** Date the link was last prepared for them, or "". */
  invited: string;
}

export type InviteChoice =
  | { source: "hr"; personId: string }
  | { source: "external"; name: string; role: string; email: string };

export type InviteTarget = { ok: true; hint: string; person: InvitePerson; personId?: string } | { ok: false; problem: string };

/**
 * Who the link is for. An invitation is always written for exactly one person with one e-mail: either someone from the company's own
 * people list (their e-mail comes from there) or another user with a name, a role and an e-mail typed in.
 */
export function inviteTarget(choice: InviteChoice, people: readonly PersonOption[]): InviteTarget {
  if (choice.source === "hr") {
    const found = people.find((p) => p.id === choice.personId);
    if (!found) return { ok: false, problem: "Wybierz osobę z listy HR." };
    const hint = cleanEmail(found.email);
    if (!hint) return { ok: false, problem: `${found.name} nie ma w HR poprawnego adresu e-mail. Uzupełnij go w Zespole albo wybierz „Inny użytkownik”.` };
    return { ok: true, hint, person: { kind: "hr", name: found.name, role: found.role }, personId: found.id };
  }
  const name = cleanLabel(choice.name, 80);
  const role = cleanLabel(choice.role, 60);
  const hint = cleanEmail(choice.email);
  if (!name) return { ok: false, problem: "Wpisz nazwę osoby lub firmy, np. „Biuro Rachunkowe Kowalski”." };
  if (!role) return { ok: false, problem: "Wpisz rolę tej osoby, np. „Biuro księgowe” albo „Zewnętrzny HR”." };
  if (!hint) return { ok: false, problem: "Wpisz poprawny adres e-mail, którym ta osoba się zaloguje." };
  return { ok: true, hint, person: { kind: "external", name, role } };
}

/**
 * An invitation written for one e-mail may only be used by that account. The check is made in the app (there is no server to refuse it);
 * the real gate is still the sharing of the company folder, which the owner gives to that address only.
 */
export function isForOtherAccount(invite: Pick<ParsedInvite, "hint">, accountEmail: string): boolean {
  return !!invite.hint && !!accountEmail && invite.hint !== accountEmail.trim().toLowerCase();
}

/** Accepts the bare code or the whole invitation link. The joining person is always a member. */
export function readInvite(input: string): ParsedInvite {
  try {
    let token = input.trim();
    const marker = token.indexOf("#invite=");
    if (marker >= 0) token = decodeURIComponent(token.slice(marker + "#invite=".length));
    token = token.replace(/\s+/g, "");
    const parsed = JSON.parse(base64UrlToText(token)) as { version?: number; organization?: Record<string, unknown>; hint?: unknown; by?: unknown; person?: unknown };
    const raw = parsed.organization;
    if (parsed.version !== 1 || !raw) throw new Error("invalid");
    const organization = { ...raw, role: "member" } as unknown as Organization;
    if (!isOrganization(organization)) throw new Error("invalid");
    const out: Organization = { id: organization.id, name: organization.name.slice(0, 120), mode: organization.mode, role: "member" };
    if (organization.mode === "server") out.serverUrl = normalizeServerUrl(organization.serverUrl!);
    else {
      out.driveId = organization.driveId!;
      out.folderId = organization.folderId!;
      if (isText(organization.siteId)) out.siteId = organization.siteId;
    }
    // eslint-disable-next-line no-control-regex
    const by = typeof parsed.by === "string" ? parsed.by.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 80) : "";
    return { organization: out, hint: cleanEmail(typeof parsed.hint === "string" ? parsed.hint : ""), by, person: cleanInvitePerson(parsed.person) };
  } catch {
    throw new Error("Kod firmy jest nieprawidłowy lub uszkodzony.");
  }
}

export function decodeOrganizationInvite(input: string): Organization {
  return readInvite(input).organization;
}

export function appUrl(): string {
  return `${window.location.origin}${import.meta.env.BASE_URL}`;
}

export function organizationInviteLink(token: string): string {
  return `${appUrl()}#invite=${encodeURIComponent(token)}`;
}

const INVITE_KEY = "__bos_invite";

/** Remembers an invitation from the address bar, so it survives the Microsoft sign-in redirect and installation. */
export function captureInvite(): string {
  try {
    const match = /^#invite=(.+)$/.exec(window.location.hash);
    if (match?.[1]) {
      localStorage.setItem(INVITE_KEY, decodeURIComponent(match[1]));
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
    return localStorage.getItem(INVITE_KEY) ?? "";
  } catch {
    return "";
  }
}

/** Pasted text (the whole link or just the code) becomes the pending invitation. Throws a readable message when it is not one. */
export function rememberInvite(text: string): ParsedInvite {
  const parsed = readInvite(text);
  localStorage.setItem(INVITE_KEY, text.trim());
  return parsed;
}

export function clearInvite(): void {
  localStorage.removeItem(INVITE_KEY);
}

export function sanitizeFolderName(name: string): string {
  return name.replace(/["*:<>?/\\|#%]/g, " ").replace(/\s+/g, " ").trim().replace(/\.+$/, "").slice(0, 80) || "Firma";
}

/* ---- the person's title in a company ---- */

export type TitleKind = "prezes" | "wlasciciel" | "inne" | "pozniej";
export interface TitleChoice {
  kind: TitleKind;
  /** Only for "inne". */
  text?: string;
}

export const TITLE_OPTIONS: { kind: TitleKind; label: string; hint: string }[] = [
  { kind: "prezes", label: "Prezes", hint: "np. spółka z o.o. lub S.A." },
  { kind: "wlasciciel", label: "Właściciel", hint: "np. jednoosobowa działalność" },
  { kind: "inne", label: "Inne", hint: "wpisz własny tytuł" },
  { kind: "pozniej", label: "Na razie nie", hint: "tylko konto administratora; swoje konto osobowe dodasz później w Zespole" },
];

// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f]/g;

export function cleanTitle(value: string | undefined): string {
  return (value ?? "").replace(CONTROL, " ").replace(/\s+/g, " ").trim().slice(0, 60);
}

/** The text to store as the person's title, or "" when they chose not to add one. */
export function titleOf(choice: TitleChoice): string {
  if (choice.kind === "prezes") return "Prezes";
  if (choice.kind === "wlasciciel") return "Właściciel";
  if (choice.kind === "inne") return cleanTitle(choice.text);
  return "";
}

/** A readable message when the choice cannot be used, otherwise null. */
export function titleProblem(choice: TitleChoice): string | null {
  if (choice.kind === "inne" && !cleanTitle(choice.text)) return "Wpisz swój tytuł albo wybierz „Na razie nie”.";
  return null;
}

/* ---- finding a company in a folder ---- */

/** Written once into the company folder, so that someone who only has access to the folder can recognise the company. */
export const COMPANY_MARKER = ".bos-company.json";

export interface CompanyMarker {
  version: 1;
  id: string;
  name: string;
  createdAt: string;
}

export function companyMarker(organization: Pick<Organization, "id" | "name">, now = Date.now()): CompanyMarker {
  return { version: 1, id: organization.id, name: organization.name, createdAt: new Date(now).toISOString() };
}

export function readMarker(value: unknown): { id: string; name: string } | null {
  const v = value as Partial<CompanyMarker> | null;
  if (!v || typeof v !== "object" || v.version !== 1 || !isText(v.id) || !isText(v.name)) return null;
  return { id: v.id.slice(0, 80), name: v.name.slice(0, 120) };
}

/** "The BOS - Nazwa firmy - 1a2b3c4d": the folder made by older versions has no marker, but the name still says who it is. */
export function parseCompanyFolderName(folder: string): { name: string; id: string } | null {
  const m = /^The BOS - (.+) - ([0-9a-f]{8})$/i.exec(folder.trim());
  if (!m || /^POUFNE - /.test(m[1]!)) return null;
  return { name: m[1]!, id: m[2]!.toLowerCase() };
}

/** A stable id for a company that lives on a server and has no folder marker: the same address always gives the same id. */
export function serverCompanyId(serverUrl: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < serverUrl.length; i++) hash = Math.imul(hash ^ serverUrl.charCodeAt(i), 0x01000193) >>> 0;
  return `srv-${hash.toString(16).padStart(8, "0")}`;
}

/* ---- hand-off from the wizard to bos.html ---- */

/**
 * What the person said about themselves while creating or joining a company. It lives only in the memory of the page
 * (nothing is written to the browser): the shell sends it to the app together with "bos-enter" and forgets it when the app
 * says it was used ("bos-welcome-done"). Reloading the page before the first business exists loses it; nothing else depends on it.
 */
export interface NewCompanyHandoff {
  kind: "create" | "join";
  title: string;
  /** The person's name (from the Microsoft account). */
  name: string;
  email: string;
  /** The company's name, suggested as the name of the first business. */
  company: string;
  /** The organization this belongs to: it is handed over only when that organization is the open one. */
  org: string;
}

export function newCompanyHandoff(
  kind: "create" | "join",
  title: string,
  who: { name?: string | undefined; email?: string | undefined; company?: string | undefined; org?: string | undefined },
): NewCompanyHandoff {
  return { kind, title: cleanTitle(title), name: cleanTitle(who.name), email: cleanEmail(who.email), company: cleanTitle(who.company), org: who.org ?? "" };
}

let pendingHandoff: NewCompanyHandoff | null = null;

export function rememberHandoff(handoff: NewCompanyHandoff): void {
  // A new company always hands over (the app suggests its name); joining only when there is a title to add.
  pendingHandoff = handoff.kind === "create" || handoff.title ? handoff : null;
}

/** The hand-off for the open organization, or null. */
export function peekHandoff(org: string): NewCompanyHandoff | null {
  return pendingHandoff && pendingHandoff.org === org ? pendingHandoff : null;
}

export function clearHandoff(): void {
  pendingHandoff = null;
}
