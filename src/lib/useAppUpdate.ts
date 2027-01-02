import { useCallback, useEffect, useState } from "react";
import { installUpdate } from "@/lib/pwa";
import { announce, isInstalling, readPending, showNotice, skipPending, UPDATE_EVENT, type PendingUpdate } from "@/lib/updateState";

/**
 * The state of "a newer version waits", read from the record kept on this device, so it is there from the very
 * first screen after the app is opened again (even offline) until the update is installed or skipped.
 */
export function useAppUpdate() {
  const [pending, setPending] = useState<PendingUpdate | null>(() => readPending(localStorage));
  const [installing, setBusy] = useState(isInstalling);
  useEffect(() => {
    const sync = () => {
      setPending(readPending(localStorage));
      setBusy(isInstalling());
    };
    sync();
    window.addEventListener(UPDATE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(UPDATE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const skip = useCallback(() => {
    skipPending(localStorage);
    announce();
  }, []);
  return {
    /** A newer version waits (also after "Pomiń"; the account panel keeps the button). */
    available: !!pending,
    /** The notice at the top of the screen: waits and was not skipped. */
    notice: showNotice(pending),
    install: installUpdate,
    /** The update is being installed: buttons show a spinner until the page reloads. */
    installing,
    skip,
  };
}
