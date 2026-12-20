// What must happen BEFORE a new version takes over: the open company's data is copied (a safety copy on this device).
// Every way of installing an update goes through `install` in pwa.ts, so none can skip it.
type BeforeUpdate = () => unknown;
const hooks = new Set<BeforeUpdate>();
const HOOK_WAIT_MS = 4000;

/** Registers something to run (and be waited for, at most a few seconds) before an update is installed. Returns the way to unregister it. */
export function beforeUpdate(hook: BeforeUpdate): () => void {
  hooks.add(hook);
  return () => void hooks.delete(hook);
}

/** Runs the registered hooks; a failing or slow one never blocks the update. */
export async function runBeforeUpdate(wait = HOOK_WAIT_MS): Promise<void> {
  const all = Promise.allSettled([...hooks].map((hook) => Promise.resolve().then(hook)));
  await Promise.race([all, new Promise((done) => setTimeout(done, wait))]);
}
