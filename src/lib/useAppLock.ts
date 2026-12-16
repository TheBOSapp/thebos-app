import { useCallback, useEffect, useState } from "react";
import { hasLock, lockConfig, onLockChange, recentlyUnlocked } from "@/lib/appLock";

/** Whether the lock screen covers the app. Closed again after the app was in the background for the chosen time. */
export function useAppLock() {
  const [locked, setLocked] = useState(() => hasLock() && !recentlyUnlocked());

  useEffect(() => {
    let hiddenAt = 0;
    const visibility = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
        return;
      }
      const config = lockConfig();
      if (hiddenAt && config && config.minutes >= 0 && Date.now() - hiddenAt >= config.minutes * 60_000) setLocked(true);
      hiddenAt = 0;
    };
    document.addEventListener("visibilitychange", visibility);
    // The lock was removed or set up (here or in another window).
    const off = onLockChange(() => {
      if (!hasLock()) setLocked(false);
    });
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      off();
    };
  }, []);

  const unlock = useCallback(() => setLocked(false), []);
  const lockNow = useCallback(() => {
    if (hasLock()) setLocked(true);
  }, []);
  return { locked, unlock, lockNow };
}
