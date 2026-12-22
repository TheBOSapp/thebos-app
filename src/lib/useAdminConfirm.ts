import { useEffect, useRef, useState } from "react";
import { hasLock, slotId } from "@/lib/appLock";
import { useBackLayer } from "@/lib/backLayers";

export interface AdminAsk {
  nonce: string;
  slot: string;
}

/**
 * The app (public/mod/chlog.js) asks for the administrator's PIN or password once more before it reverts changes.
 * `email` is the signed-in account only while its administrator role is open ("" otherwise). With a secret set for
 * that role the question is shown; in every other case the answer is "no" at once. When `context` changes (another
 * screen, another role, the app locked itself) an open question is answered "no", so the app can ask again.
 */
export function useAdminConfirm(email: string, context: string, send: (nonce: string, ok: boolean) => void) {
  const [pending, setPending] = useState<AdminAsk | null>(null);
  const current = useRef<AdminAsk | null>(null);
  current.current = pending;
  const reply = useRef(send);
  reply.current = send;

  const answer = (ok: boolean) => {
    const asked = current.current;
    if (!asked) return;
    current.current = null;
    setPending(null);
    reply.current(asked.nonce, ok);
  };
  useBackLayer(!!pending, () => answer(false));
  useEffect(() => () => answer(false), [context]);

  return {
    pending,
    ask: (raw: unknown) => {
      const nonce = String(raw ?? "");
      const slot = email ? slotId(email, "admin") : "";
      if (slot && hasLock(slot)) setPending({ nonce, slot });
      else reply.current(nonce, false);
    },
    approve: () => answer(true),
    cancel: () => answer(false),
  };
}
