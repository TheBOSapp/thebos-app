// A local lock for this device, one "slot" per Microsoft account and role.
// Who someone is comes from the Microsoft account (the login is the e-mail). This lock only decides whether the person holding
// the phone may open the app now, and in which role: a PIN (4-8 digits) or a password, set once on each device.
// A person who is both an employee and an administrator has two slots with two different secrets.
// It hides the app from someone who picks up an unlocked phone. It does NOT encrypt the data kept in the browser:
// anyone with access to the browser's storage can read that. The cloud is protected by the Microsoft account (MFA).

const PREFIX = "__bos_lock:";
const LEGACY_KEY = "__bos_lock";
const EVENT = "bos-lock";
const GRACE = "__bos_unlocked";
/** Minutes in the background after which the lock closes again. -1: only when the app is started. */
export const LOCK_OPTIONS: { minutes: number; label: string }[] = [
  { minutes: 0, label: "Od razu po wyjściu z aplikacji" },
  { minutes: 1, label: "Po 1 minucie" },
  { minutes: 5, label: "Po 5 minutach" },
  { minutes: 15, label: "Po 15 minutach" },
  { minutes: -1, label: "Tylko po uruchomieniu aplikacji" },
];

/** The two roles of one person in one company. A person who is only an employee, or only an administrator, has one slot. */
export type AccessRole = "admin" | "user";
export const ROLE_LABEL: Record<AccessRole, string> = { admin: "Administrator", user: "Pracownik" };
export type SecretKind = "pin" | "pass";

/** Slot of a signed-in account in one role. The e-mail is lower-cased, so the same person always lands in the same slot. */
export const slotId = (account: string, role: AccessRole) => `${account.trim().toLowerCase()}|${role}`;
/** Work only on this device, without an account: one optional lock. */
export const LOCAL_SLOT = "lokalnie|user";
const otherRole = (role: AccessRole): AccessRole => (role === "admin" ? "user" : "admin");
export const siblingSlot = (slot: string) => {
  const at = slot.lastIndexOf("|");
  const role = slot.slice(at + 1) as AccessRole;
  return role === "admin" || role === "user" ? `${slot.slice(0, at)}|${otherRole(role)}` : "";
};

export interface LockConfig {
  v: 2;
  kind: SecretKind;
  salt: string;
  hash: string;
  iter: number;
  /** Number of digits of a PIN (the lock opens by itself after this many); 0 for a password. */
  len: number;
  minutes: number;
  cred?: string;
  fails: number;
  until: number;
}

const ITERATIONS = 150_000;
const FREE_TRIES = 5;

export const validPin = (pin: string) => /^\d{4,8}$/.test(pin);
export const validPassword = (text: string) => text.length >= 6 && text.length <= 128 && text.trim() === text;
export const validSecret = (kind: SecretKind, secret: string) => (kind === "pin" ? validPin(secret) : validPassword(secret));
export const secretRule = (kind: SecretKind) => (kind === "pin" ? "PIN to od 4 do 8 cyfr." : "Hasło musi mieć co najmniej 6 znaków i nie może zaczynać się ani kończyć spacją.");

const toB64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
const fromB64 = (text: string) => {
  const base = text.replaceAll("-", "+").replaceAll("_", "/");
  return Uint8Array.from(atob(base.padEnd(Math.ceil(base.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
};

async function derive(secret: string, salt: Uint8Array, iterations: number): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations }, key, 256);
  return toB64(new Uint8Array(bits));
}

const parse = (raw: unknown): LockConfig | null => {
  const r = raw as Partial<LockConfig> | null;
  if (!r || r.v !== 2 || typeof r.hash !== "string" || typeof r.salt !== "string") return null;
  const kind: SecretKind = r.kind === "pass" ? "pass" : "pin";
  return { v: 2, kind, salt: r.salt, hash: r.hash, iter: r.iter ?? ITERATIONS, len: kind === "pin" ? (r.len ?? 4) : 0, minutes: r.minutes ?? 5, ...(r.cred ? { cred: r.cred } : {}), fails: r.fails ?? 0, until: r.until ?? 0 };
};

export function lockConfig(slot: string): LockConfig | null {
  try {
    return parse(JSON.parse(localStorage.getItem(PREFIX + slot) ?? "null"));
  } catch {
    return null;
  }
}

export const hasLock = (slot: string) => lockConfig(slot) !== null;

function save(slot: string, config: LockConfig | null) {
  try {
    if (config) localStorage.setItem(PREFIX + slot, JSON.stringify(config));
    else localStorage.removeItem(PREFIX + slot);
  } catch {
    /* storage unavailable: the lock simply is not kept */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function onLockChange(listener: () => void): () => void {
  window.addEventListener(EVENT, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(EVENT, listener);
    window.removeEventListener("storage", listener);
  };
}

/** Slots (of this account) that have a secret on this device. */
export function slotsOf(account: string): string[] {
  const out: string[] = [];
  const mail = account.trim().toLowerCase();
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i) ?? "";
      if (key.startsWith(`${PREFIX}${mail}|`) && lockConfig(key.slice(PREFIX.length))) out.push(key.slice(PREFIX.length));
    }
  } catch {
    /* ignored */
  }
  return out;
}

/** The old device-wide PIN (one for the whole phone) becomes the secret of this slot. It is kept only once. */
export function adoptLegacyLock(slot: string): boolean {
  try {
    const raw = JSON.parse(localStorage.getItem(LEGACY_KEY) ?? "null") as { v?: number; salt?: string; hash?: string; iter?: number; len?: number; minutes?: number; cred?: string } | null;
    if (!raw || raw.v !== 1 || typeof raw.hash !== "string" || typeof raw.salt !== "string") return false;
    if (!lockConfig(slot)) {
      save(slot, { v: 2, kind: "pin", salt: raw.salt, hash: raw.hash, iter: raw.iter ?? ITERATIONS, len: raw.len ?? 4, minutes: raw.minutes ?? 5, ...(raw.cred ? { cred: raw.cred } : {}), fails: 0, until: 0 });
    }
    localStorage.removeItem(LEGACY_KEY);
    return true;
  } catch {
    return false;
  }
}

export const hasLegacyLock = () => {
  try {
    return localStorage.getItem(LEGACY_KEY) !== null;
  } catch {
    return false;
  }
};

async function matches(config: LockConfig, secret: string) {
  return (await derive(secret, fromB64(config.salt), config.iter)) === config.hash;
}

/**
 * Sets the PIN or password of a slot. A person with two roles must not use the same secret for both:
 * otherwise the employee's PIN would open the administrator too.
 */
export async function setSecret(slot: string, secret: string, kind: SecretKind, minutes?: number): Promise<void> {
  if (!validSecret(kind, secret)) throw new Error(secretRule(kind));
  const sibling = lockConfig(siblingSlot(slot));
  if (sibling && (await matches(sibling, secret))) throw new Error("Ten sam PIN lub hasło jest już ustawiony dla drugiej roli. Wybierz inny, aby łatwo rozróżnić role.");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const old = lockConfig(slot);
  save(slot, {
    v: 2,
    kind,
    salt: toB64(salt),
    hash: await derive(secret, salt, ITERATIONS),
    iter: ITERATIONS,
    len: kind === "pin" ? secret.length : 0,
    minutes: minutes ?? old?.minutes ?? 5,
    ...(old?.cred ? { cred: old.cred } : {}),
    fails: 0,
    until: 0,
  });
  markUnlocked(slot);
}

export function setLockMinutes(slot: string, minutes: number) {
  const config = lockConfig(slot);
  if (config) save(slot, { ...config, minutes });
}

export function removeLock(slot: string) {
  save(slot, null);
  try {
    const grace = JSON.parse(sessionStorage.getItem(GRACE) ?? "null") as { slot?: string } | null;
    if (grace?.slot === slot) sessionStorage.removeItem(GRACE);
  } catch {
    /* ignored */
  }
}

/** After "Zapomniałem": the person has just typed the Microsoft password again, so all of this account's secrets on this phone go. */
export function removeAccountLocks(account: string) {
  for (const slot of slotsOf(account)) removeLock(slot);
}

/** Seconds the person has to wait after too many wrong tries (0 = may try). */
export function lockWait(slot: string, now = Date.now()): number {
  const config = lockConfig(slot);
  return config && config.until > now ? Math.ceil((config.until - now) / 1000) : 0;
}

export type SecretResult = { ok: true } | { ok: false; wait: number; left: number };

export async function checkSecret(slot: string, secret: string, now = Date.now()): Promise<SecretResult> {
  const config = lockConfig(slot);
  if (!config) return { ok: true };
  const wait = lockWait(slot, now);
  if (wait > 0) return { ok: false, wait, left: 0 };
  if (await matches(config, secret)) {
    save(slot, { ...config, fails: 0, until: 0 });
    markUnlocked(slot);
    return { ok: true };
  }
  const fails = config.fails + 1;
  const pause = fails >= FREE_TRIES ? Math.min(900, 30 * 2 ** (fails - FREE_TRIES)) : 0;
  save(slot, { ...config, fails, until: pause ? now + pause * 1000 : 0 });
  return { ok: false, wait: pause, left: Math.max(0, FREE_TRIES - fails) };
}

/** A page reload right after unlocking (e.g. after an update) does not ask again, for the same slot. */
function markUnlocked(slot: string) {
  try {
    sessionStorage.setItem(GRACE, JSON.stringify({ slot, at: Date.now() }));
  } catch {
    /* ignored */
  }
}

/** The slot unlocked less than a minute ago in this tab, or "". */
export function recentlyUnlocked(now = Date.now()): string {
  try {
    const grace = JSON.parse(sessionStorage.getItem(GRACE) ?? "null") as { slot?: string; at?: number } | null;
    return grace && typeof grace.slot === "string" && now - Number(grace.at ?? 0) < 60_000 ? grace.slot : "";
  } catch {
    return "";
  }
}

export function markUnlockedNow(slot: string) {
  markUnlocked(slot);
}

// ---- fingerprint / face: only a local "the phone's owner is here" check, nothing is verified by a server ----

export async function biometricAvailable(): Promise<boolean> {
  try {
    return !!window.PublicKeyCredential && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
  } catch {
    return false;
  }
}

export async function enableBiometric(slot: string): Promise<boolean> {
  const config = lockConfig(slot);
  if (!config || !(await biometricAvailable())) return false;
  try {
    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rp: { name: "The BOS" },
        user: { id: crypto.getRandomValues(new Uint8Array(16)), name: "bos", displayName: "The BOS" },
        pubKeyCredParams: [
          { type: "public-key", alg: -7 },
          { type: "public-key", alg: -257 },
        ],
        authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged" },
        timeout: 60_000,
        attestation: "none",
      },
    })) as PublicKeyCredential | null;
    if (!credential) return false;
    save(slot, { ...config, cred: toB64(new Uint8Array(credential.rawId)) });
    return true;
  } catch {
    return false;
  }
}

export function disableBiometric(slot: string) {
  const config = lockConfig(slot);
  if (config?.cred) {
    const { cred: _cred, ...rest } = config;
    save(slot, rest);
  }
}

export async function biometricUnlock(slot: string): Promise<boolean> {
  const config = lockConfig(slot);
  if (!config?.cred) return false;
  try {
    const result = await navigator.credentials.get({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        allowCredentials: [{ type: "public-key", id: fromB64(config.cred) as BufferSource }],
        userVerification: "required",
        timeout: 60_000,
      },
    });
    if (!result) return false;
    save(slot, { ...config, fails: 0, until: 0 });
    markUnlocked(slot);
    return true;
  } catch {
    return false;
  }
}
