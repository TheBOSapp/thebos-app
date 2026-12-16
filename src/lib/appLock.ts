// A screen lock for this device: PIN (and, where the phone offers it, fingerprint or face).
// It hides the app from someone who picks up an unlocked phone. It does NOT encrypt the data kept in the browser:
// anyone with access to the browser's storage can read that. The cloud is protected by the Microsoft account (MFA).

const KEY = "__bos_lock";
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

export interface LockConfig {
  v: 1;
  salt: string;
  hash: string;
  iter: number;
  len: number;
  minutes: number;
  cred?: string;
  fails: number;
  until: number;
}

const ITERATIONS = 150_000;
const FREE_TRIES = 5;

export const validPin = (pin: string) => /^\d{4,8}$/.test(pin);

const toB64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
const fromB64 = (text: string) => {
  const base = text.replaceAll("-", "+").replaceAll("_", "/");
  return Uint8Array.from(atob(base.padEnd(Math.ceil(base.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
};

async function derive(pin: string, salt: Uint8Array, iterations: number): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations }, key, 256);
  return toB64(new Uint8Array(bits));
}

export function lockConfig(): LockConfig | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<LockConfig> | null;
    if (!raw || raw.v !== 1 || typeof raw.hash !== "string" || typeof raw.salt !== "string") return null;
    return { v: 1, salt: raw.salt, hash: raw.hash, iter: raw.iter ?? ITERATIONS, len: raw.len ?? 4, minutes: raw.minutes ?? 5, ...(raw.cred ? { cred: raw.cred } : {}), fails: raw.fails ?? 0, until: raw.until ?? 0 };
  } catch {
    return null;
  }
}

export const hasLock = () => lockConfig() !== null;

function save(config: LockConfig | null) {
  try {
    if (config) localStorage.setItem(KEY, JSON.stringify(config));
    else localStorage.removeItem(KEY);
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

export async function setPin(pin: string, minutes?: number): Promise<void> {
  if (!validPin(pin)) throw new Error("PIN to 4–8 cyfr.");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const old = lockConfig();
  save({ v: 1, salt: toB64(salt), hash: await derive(pin, salt, ITERATIONS), iter: ITERATIONS, len: pin.length, minutes: minutes ?? old?.minutes ?? 5, ...(old?.cred ? { cred: old.cred } : {}), fails: 0, until: 0 });
  markUnlocked();
}

export function setLockMinutes(minutes: number) {
  const config = lockConfig();
  if (config) save({ ...config, minutes });
}

export function removeLock() {
  save(null);
  try {
    sessionStorage.removeItem(GRACE);
  } catch {
    /* ignored */
  }
}

/** Seconds the person has to wait after too many wrong PINs (0 = may try). */
export function lockWait(now = Date.now()): number {
  const config = lockConfig();
  return config && config.until > now ? Math.ceil((config.until - now) / 1000) : 0;
}

export type PinResult = { ok: true } | { ok: false; wait: number; left: number };

export async function checkPin(pin: string, now = Date.now()): Promise<PinResult> {
  const config = lockConfig();
  if (!config) return { ok: true };
  const wait = lockWait(now);
  if (wait > 0) return { ok: false, wait, left: 0 };
  const same = (await derive(pin, fromB64(config.salt), config.iter)) === config.hash;
  if (same) {
    save({ ...config, fails: 0, until: 0 });
    markUnlocked();
    return { ok: true };
  }
  const fails = config.fails + 1;
  const pause = fails >= FREE_TRIES ? Math.min(900, 30 * 2 ** (fails - FREE_TRIES)) : 0;
  save({ ...config, fails, until: pause ? now + pause * 1000 : 0 });
  return { ok: false, wait: pause, left: Math.max(0, FREE_TRIES - fails) };
}

/** A page reload right after unlocking (e.g. "Cofnij") does not ask again. */
function markUnlocked() {
  try {
    sessionStorage.setItem(GRACE, String(Date.now()));
  } catch {
    /* ignored */
  }
}

export function recentlyUnlocked(now = Date.now()): boolean {
  try {
    return now - Number(sessionStorage.getItem(GRACE) ?? 0) < 60_000;
  } catch {
    return false;
  }
}

export function markUnlockedNow() {
  markUnlocked();
}

// ---- fingerprint / face: only a local "the phone's owner is here" check, nothing is verified by a server ----

export async function biometricAvailable(): Promise<boolean> {
  try {
    return !!window.PublicKeyCredential && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
  } catch {
    return false;
  }
}

export async function enableBiometric(): Promise<boolean> {
  const config = lockConfig();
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
    save({ ...config, cred: toB64(new Uint8Array(credential.rawId)) });
    return true;
  } catch {
    return false;
  }
}

export function disableBiometric() {
  const config = lockConfig();
  if (config?.cred) {
    const { cred: _cred, ...rest } = config;
    save(rest);
  }
}

export async function biometricUnlock(): Promise<boolean> {
  const config = lockConfig();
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
    save({ ...config, fails: 0, until: 0 });
    markUnlocked();
    return true;
  } catch {
    return false;
  }
}
