import { useCallback, useEffect, useState } from "react";
import { adoptLegacyLock, hasLegacyLock, hasLock, LOCAL_SLOT, lockConfig, onLockChange, recentlyUnlocked, slotId, type AccessRole } from "@/lib/appLock";

/** What the app says about the signed-in person in the open company (message "bos-access"). */
export interface AccessInfo {
  email: string;
  /** The person is both an employee and an administrator: two roles, two different PINs or passwords. */
  dual: boolean;
  company: string;
  modes: { id: AccessRole; label: string }[];
}

export function parseAccess(data: unknown): AccessInfo | null {
  const d = data as { email?: unknown; dual?: unknown; company?: unknown; modes?: unknown } | null;
  if (!d || typeof d.email !== "string" || !d.email.trim() || !Array.isArray(d.modes)) return null;
  const modes = d.modes
    .map((m) => m as { id?: unknown; label?: unknown })
    .filter((m): m is { id: AccessRole; label: string } => (m.id === "admin" || m.id === "user") && typeof m.label === "string")
    .map((m) => ({ id: m.id, label: m.label }));
  if (!modes.length) return null;
  return { email: d.email.trim(), dual: modes.length > 1, company: typeof d.company === "string" ? d.company : "", modes };
}

/**
 * Which role of the signed-in account is open, and whether a PIN or password is being asked for.
 * Online: the app announces the roles this person has in the open company; nothing opens before one of them is unlocked
 * (the shell then tells the app which role to open: "bos-enter"). Without an account (work only on this device) there is one
 * optional lock. The lock closes again after the app was in the background for the chosen time.
 */
export function useAccessGate(accountEmail: string) {
  const email = accountEmail.trim().toLowerCase();
  const [access, setAccess] = useState<AccessInfo | null>(null);
  const [role, setRole] = useState<AccessRole | null>(null);
  const [locked, setLocked] = useState(false);
  const [switching, setSwitching] = useState(false);
  /** Counts announcements, so that the shell can tell a fresh app from the one it already told what to do. */
  const [announced, setAnnounced] = useState(0);
  const [localLocked, setLocalLocked] = useState(() => hasLock(LOCAL_SLOT) && recentlyUnlocked() !== LOCAL_SLOT);

  // Another account (or none): nothing carries over.
  useEffect(() => {
    setAccess(null);
    setRole(null);
    setLocked(false);
    setSwitching(false);
  }, [email]);

  const onAccess = useCallback(
    (info: AccessInfo) => {
      if (!email || info.email.toLowerCase() !== email) return;
      // The old single PIN of the phone becomes the secret of one role, once: the only role, or the employee's when there are two.
      if (hasLegacyLock()) adoptLegacyLock(slotId(info.email, info.modes.length === 1 ? info.modes[0]!.id : "user"));
      setAccess(info);
      setAnnounced((n) => n + 1);
      setRole((current) => {
        if (current && info.modes.some((m) => m.id === current)) return current;
        const recent = recentlyUnlocked(); // a reload right after unlocking does not ask again
        return info.modes.find((m) => slotId(info.email, m.id) === recent)?.id ?? null;
      });
    },
    [email],
  );

  const slot = email ? (role && access ? slotId(access.email, role) : null) : LOCAL_SLOT;

  useEffect(() => {
    let hiddenAt = 0;
    const visibility = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
        return;
      }
      const config = slot ? lockConfig(slot) : null;
      if (hiddenAt && config && config.minutes >= 0 && Date.now() - hiddenAt >= config.minutes * 60_000) {
        if (email) setLocked(true);
        else setLocalLocked(true);
      }
      hiddenAt = 0;
    };
    document.addEventListener("visibilitychange", visibility);
    return () => document.removeEventListener("visibilitychange", visibility);
  }, [slot, email]);

  // The local lock was removed or set up (here or in another window).
  useEffect(
    () =>
      onLockChange(() => {
        if (!email && !hasLock(LOCAL_SLOT)) setLocalLocked(false);
      }),
    [email],
  );

  const modeOk = !!role && !!access && access.modes.some((m) => m.id === role);
  const open = !!email && modeOk && !locked && !switching;
  const unlock = useCallback((next?: AccessRole) => {
    if (next) setRole(next);
    setLocked(false);
    setSwitching(false);
    setLocalLocked(false);
  }, []);
  const lockNow = useCallback(() => {
    if (email) setLocked(true);
    else if (hasLock(LOCAL_SLOT)) setLocalLocked(true);
  }, [email]);
  const requestSwitch = useCallback(() => setSwitching(true), []);
  const cancelSwitch = useCallback(() => setSwitching(false), []);

  return {
    /** The screen to show over the app: the choice and the PIN or password of a role, the plain unlock, or none. */
    screen: (email ? (access && !open ? "online" : "none") : localLocked ? "local" : "none") as "online" | "local" | "none",
    access,
    /** The role that is open (null while none is). */
    role: open ? role : null,
    /** The role that was open before the person asked to switch or the app locked itself. */
    lastRole: role,
    switching,
    slot,
    /** Number of times the app announced itself (a new number = a freshly loaded app). */
    announced,
    locked: email ? !!access && !open : localLocked,
    onAccess,
    unlock,
    lockNow,
    requestSwitch,
    cancelSwitch,
  };
}
