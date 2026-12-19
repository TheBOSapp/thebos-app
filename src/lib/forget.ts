// "Usuń konto" (device side): removes everything that was stored here about a Microsoft account. Companies are not touched (see orgDelete.ts).
// Data in OneDrive / SharePoint is never touched, only the copies and the remembered sign-in on this device.
import { isWorkspaceKey, storageKeys } from "@/lib/bosData";

/** Keys of this app that are not company data but still say who used the device (profile, device id, choice…). */
const isAppKey = (key: string) => key.startsWith("__bos") || key === "awth" || key === "awsb" || key.startsWith("bos_") || key === "bosconf";
const isMicrosoftKey = (key: string) => key.startsWith("msal.") || key.includes("login.windows.net") || key.includes("login.microsoftonline.com");

/** Removes company data and remembered account data. Microsoft's own sign-in cache is kept when `keepMicrosoft` (logout clears it itself). */
export function wipeStorage(storage: Storage, keepMicrosoft: boolean): number {
  let removed = 0;
  // the number on the app icon would otherwise keep describing a company that is no longer on this device
  try {
    const nav = typeof navigator === "undefined" ? undefined : (navigator as Navigator & { clearAppBadge?: () => Promise<void> });
    void nav?.clearAppBadge?.().catch(() => undefined);
  } catch {
    /* no badge support */
  }
  for (const key of storageKeys(storage)) {
    if (isMicrosoftKey(key) ? keepMicrosoft : !(isWorkspaceKey(key) || isAppKey(key))) continue;
    storage.removeItem(key);
    removed++;
  }
  return removed;
}

export function deleteDatabases(names: string[]): Promise<void> {
  if (typeof indexedDB === "undefined") return Promise.resolve();
  return Promise.all(
    names.map(
      (name) =>
        new Promise<void>((resolve) => {
          try {
            const request = indexedDB.deleteDatabase(name);
            request.onsuccess = request.onerror = request.onblocked = () => resolve();
          } catch {
            resolve();
          }
        }),
    ),
  ).then(() => undefined);
}

/** Six digits to retype before the irreversible step. */
export function confirmationCode(random: () => number = Math.random): string {
  return String(Math.floor(random() * 900000) + 100000);
}
