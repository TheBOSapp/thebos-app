// The state behind the app shell: who is signed in, whether this device is approved,
// which workspace is on screen and how it is synchronised.
import { useCallback, useEffect, useRef, useState } from "react";
import type { AccountInfo } from "@azure/msal-browser";
import { isDataKey, readDocs } from "@/lib/bosData";
import {
  captureInvite,
  clearInvite,
  decodeOrganizationInvite,
  cleanTitle,
  isForOtherAccount,
  isTrusted,
  LOCAL_WORKSPACE_ID,
  newCompanyHandoff,
  newDevice,
  type Organization,
  organizationWorkspace,
  type PersonOption,
  personalWorkspace,
  readInvite,
  rememberHandoff,
  type TrustedDevice,
  type UserProfile,
  type Workspace,
} from "@/lib/cloudCore";
import { confidentialStore, createConfidentialFolder, deleteAppData, openProfile, pairNewDevice, recordFileName, recordStore, updateProfile, verifyCompanyAccess, writeCompanyMarker } from "@/lib/cloudStore";
import { isConsentError } from "@/lib/consent";
import { removeAccountLocks } from "@/lib/appLock";
import { createBlobs } from "@/lib/blobs";
import { deleteDatabases, wipeStorage } from "@/lib/forget";
import { deleteCompanyInCloud, forgetWorkspace, isCompanyGone, mayDeleteOrganization, withoutOrganization, type CloudDeletion } from "@/lib/orgDelete";
import { idbStore, OWNER_KEY, storageOwner, switchStorage, type KeyValue } from "@/lib/localVault";
import {
  authorize,
  cameFromMicrosoft,
  completeMicrosoftLogin,
  GraphError,
  LOCK_RESET_FLAG,
  loginMicrosoft,
  logoutMicrosoft,
  MICROSOFT_CLIENT_ID,
  reauthenticate,
  RETURN_FLAG,
  SignInRequiredError,
} from "@/lib/microsoft";
import { CONFIDENTIAL_KEY, confidentialState, pendingCount, syncWorkspace, type ConfidentialState } from "@/lib/microsoftSync";
import { APP_SCHEMA, type SchemaNotice } from "@/lib/schemaVersion";
import { askAboutCompany, mayOpenWizard, type WizardKind } from "@/lib/entryFlow";

export type SyncStatus = "local" | "offline" | "syncing" | "synced" | "signin" | "error";
export type View =
  | { kind: "loading" }
  | { kind: "login"; error?: string }
  | { kind: "choose"; who: AccountInfo | null }
  | { kind: "invite" }
  | { kind: "consent" }
  | { kind: "pair" }
  | { kind: "blocked"; message: string }
  | { kind: "app" };

const DEVICE_KEY = "__bos_device";
const LOCAL_FLAG = "__bos_local";
/** The choice "online or on this device only" is asked each time the app is opened (and kept while the tab lives, e.g. after an update). */
const CHOICE = "__bos_choice";
/** "Remember me on this phone": start straight in online mode instead of asking every time (the PIN lock guards the screen). */
const AUTO = "__bos_auto";
export const autoOnline = (): boolean => {
  try {
    return localStorage.getItem(AUTO) === "online";
  } catch {
    return false;
  }
};
export function setAutoOnline(on: boolean): void {
  try {
    if (on) localStorage.setItem(AUTO, "online");
    else localStorage.removeItem(AUTO);
  } catch {
    /* ignored */
  }
}
const markerKey = (organization: Organization) => `__bos_marker:${organization.id}`;
export type WizardMode = WizardKind;
/** What the person is told after a company left this account (the app view was closed, so a message in it would vanish). */
export interface RemovedNotice {
  name: string;
  /** "deleted": removed for everybody; "left": only taken off this person's list and this device. */
  kind: "deleted" | "left";
  cloud?: CloudDeletion;
}
const profileKey = (account: AccountInfo) => `__bos_profile:${account.homeAccountId}`;
const activeKey = (account: AccountInfo) => `__bos_active:${account.homeAccountId}`;
const settingsKey = (account: AccountInfo) => `__bos_settings:${account.homeAccountId}`;
const LOCAL: Workspace = { id: LOCAL_WORKSPACE_ID, name: "Tylko to urządzenie", organization: null };
const SETTINGS = ["awth", "awsb"]; // theme and side bar of bos.html

export function deviceId(): string {
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) localStorage.setItem(DEVICE_KEY, (id = crypto.randomUUID()));
  return id;
}

function thisDevice(): TrustedDevice {
  const ua = navigator.userAgent;
  const system = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? "iPad" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac/.test(ua) ? "Mac" : "Urządzenie";
  const browser = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\/|CriOS/.test(ua) ? "Chrome" : "Safari";
  return newDevice(deviceId(), `${system} · ${browser}`);
}

function cachedProfile(account: AccountInfo): UserProfile | null {
  try {
    return JSON.parse(localStorage.getItem(profileKey(account)) ?? "null") as UserProfile | null;
  } catch {
    return null;
  }
}

const message = (error: unknown) => (error instanceof Error ? error.message : "Operacja nie powiodła się.");

/** Failures after which an already approved device may go on working from its own copy. */
function isTemporary(error: unknown): boolean {
  // Anything but a definite refusal: captive portals and token servers fail in many different ways.
  return !(error instanceof GraphError && (error.status === 403 || error.status === 404));
}

/** One window at a time: a second one could write its older in-memory data over newer data. */
function claimWindow(): Promise<boolean> {
  if (!navigator.locks) return Promise.resolve(true);
  return new Promise((resolve) => {
    void navigator.locks.request("the-bos-window", { ifAvailable: true }, (lock) => {
      resolve(!!lock);
      return lock ? new Promise<void>(() => {}) : undefined; // held until the window closes
    });
  });
}

/** Theme and similar preferences follow the person between approved devices. */
function mergeSettings(account: AccountInfo, profile: UserProfile): Record<string, string> | null {
  const read = () => Object.fromEntries(SETTINGS.flatMap((k) => (localStorage.getItem(k) === null ? [] : [[k, localStorage.getItem(k)!]])));
  const text = (o: Record<string, string>) => JSON.stringify(SETTINGS.map((k) => o[k] ?? null));
  const last = localStorage.getItem(settingsKey(account));
  const here = read();
  const useRemote = last === null ? Object.keys(profile.settings).length > 0 : text(here) === last;
  if (useRemote) {
    for (const key of SETTINGS) if (profile.settings[key] !== undefined) localStorage.setItem(key, profile.settings[key]!);
    localStorage.setItem(settingsKey(account), text(read()));
    return null;
  }
  localStorage.setItem(settingsKey(account), text(here));
  return text(here) === text(profile.settings) ? null : here;
}

export function useCloudSession() {
  const [view, setView] = useState<View>({ kind: "loading" });
  const [account, setAccount] = useState<AccountInfo | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [workspace, setWorkspace] = useState<Workspace>(LOCAL);
  const [mounted, setMounted] = useState(false);
  const [status, setStatus] = useState<SyncStatus>("local");
  const [problem, setProblem] = useState<string | null>(null);
  const [scopes, setScopes] = useState<string[] | null>(null);
  const [pending, setPending] = useState(0);
  const [incoming, setIncoming] = useState(0);
  /** Set while the cloud holds data from a newer version of the app that this one leaves untouched. */
  const [schema, setSchema] = useState<SchemaNotice | null>(null);
  const [invite, setInvite] = useState("");
  const [confidential, setConfidential] = useState<ConfidentialState | null>(null);
  const [wizard, setWizard] = useState<WizardMode | null>(null);
  /** The open company's folder does not exist any more (deleted by its owner). Nothing is removed until the person agrees. */
  const [missing, setMissing] = useState<Organization | null>(null);
  const [removed, setRemoved] = useState<RemovedNotice | null>(null);

  const frame = useRef<HTMLIFrameElement>(null);
  const accountRef = useRef<AccountInfo | null>(null);
  const chosen = useRef<AccountInfo | null>(null); // the account signed in on this device, offered on the start screen
  const workspaceRef = useRef<Workspace>(LOCAL);
  const viewRef = useRef<View["kind"]>("loading");
  const vaultRef = useRef<KeyValue | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  /** The person chose to keep a company whose folder is gone for now: do not ask again until the workspace changes. */
  const keptGone = useRef<string | null>(null);
  viewRef.current = view.kind;

  const vault = () => (vaultRef.current ??= idbStore());
  const blobsRef = useRef<ReturnType<typeof createBlobs> | null>(null);
  /** Photos live in IndexedDB; must run while the app view is closed. */
  const prepareBlobs = async () => {
    const blobs = (blobsRef.current ??= createBlobs(vault()));
    try {
      await blobs.prepare(localStorage);
      (window as unknown as { __bosBlobs?: unknown }).__bosBlobs = blobs.bridge;
    } catch (error) {
      console.warn(error); // without IndexedDB everything stays in localStorage as before
    }
  };

  type Live = { idle?: () => boolean; apply?: () => boolean };
  const live = (): Live | undefined => {
    try {
      return (frame.current?.contentWindow as unknown as { bosLive?: Live } | null | undefined)?.bosLive;
    } catch {
      return undefined;
    }
  };
  /** The person is not typing or editing: new data may be shown without losing their work. */
  const liveIdle = () => !!live()?.idle?.();
  const liveApply = () => {
    try {
      live()?.apply?.();
    } catch (error) {
      console.warn(error);
    }
  };

  /** Sign-in, switching and synchronisation never run at the same time. */
  const exclusive = useCallback(<T,>(task: () => Promise<T>): Promise<T> => {
    const run = queue.current.then(task, task);
    queue.current = run.catch(() => {});
    return run;
  }, []);

  const closeApp = async () => {
    setMounted(false);
    // Wait until React has removed the frame: only then may its data be replaced.
    for (let i = 0; i < 100 && frame.current; i++) await new Promise((r) => setTimeout(r, 20));
    if (frame.current) throw new Error("Nie udało się zamknąć widoku aplikacji.");
  };

  const remember = (who: AccountInfo, next: UserProfile) => {
    localStorage.setItem(profileKey(who), JSON.stringify(next));
    setProfile(next);
  };

  /** bos.html hides the sections this account may not see (public/mod/confidential.js). */
  const hide = (state: ConfidentialState | null) => {
    (window as unknown as { __bosHidden?: boolean }).__bosHidden = state?.split === "hidden";
  };

  const report = (error: unknown) => {
    console.error(error);
    const organization = workspaceRef.current.organization;
    if (organization && organization.mode !== "server" && isCompanyGone(error) && keptGone.current !== organization.id) setMissing(organization);
    if (error instanceof SignInRequiredError) {
      setScopes(error.scopes);
      setStatus("signin");
    } else setStatus(navigator.onLine ? "error" : "offline");
    setProblem(message(error));
  };

  const synchronise = async (who: AccountInfo, ws: Workspace) => {
    if (ws.id === LOCAL_WORKSPACE_ID) return; // local data never goes to any account
    if (!navigator.onLine) {
      setStatus("offline");
      setPending(await pendingCount(localStorage, vault(), ws.id));
      return;
    }
    setStatus("syncing");
    const result = await syncWorkspace({
      store: recordStore(who, ws),
      storage: localStorage,
      vault: vault(),
      workspaceId: ws.id,
      mayApply: () => !frame.current || liveIdle(),
      confidential:
        ws.organization && ws.organization.mode !== "server"
          ? { open: (folder) => confidentialStore(who, folder), owner: ws.organization.role === "owner" }
          : undefined,
    });
    const state = await confidentialState(vault(), ws.id);
    setConfidential(state ?? null);
    setIncoming(result.incoming);
    setSchema(result.newer > 0 ? { records: result.newer, remote: result.newerSchema, app: APP_SCHEMA } : null);
    setPending(result.pending);
    if ((result.applied > 0 || result.conflicts > 0) && frame.current) {
      // Changes from other people appear in the open app straight away.
      await prepareBlobs(); // photos that have just arrived
      liveApply();
    }
    setStatus("synced");
    setProblem(null);
    setScopes(null);
  };

  /** Must run inside `exclusive`. */
  const show = async (who: AccountInfo | null, ws: Workspace, options: { skipSync?: boolean } = {}) => {
    await closeApp();
    const current = workspaceRef.current;
    if (!options.skipSync && who && current.id !== ws.id && current.id !== LOCAL_WORKSPACE_ID && storageOwner(localStorage) === current.id) {
      await synchronise(who, current).catch(console.warn); // unsent changes stay parked with that workspace
    }
    try {
      await switchStorage(localStorage, vault(), ws.id);
    } catch (error) {
      if (current.id !== ws.id) {
        await switchStorage(localStorage, vault(), current.id); // go back to where we were
        if (viewRef.current === "app") setMounted(true);
      }
      throw error;
    }
    await prepareBlobs();
    const state = (await confidentialState(vault(), ws.id)) ?? null;
    setConfidential(state);
    hide(state);
    workspaceRef.current = ws;
    setWorkspace(ws);
    setIncoming(0);
    setSchema(null);
    setMissing(null);
    keptGone.current = null;
    setProblem(null);
    if (who) {
      localStorage.setItem(activeKey(who), ws.organization?.id ?? "");
      await synchronise(who, ws).catch(report);
      void backfillMarker(who, ws.organization);
    } else {
      setPending(0);
      setStatus("local");
    }
    await prepareBlobs(); // photos that have just arrived
    hide((await confidentialState(vault(), ws.id)) ?? null);
    setView({ kind: "app" });
    setMounted(true);
  };

  /** Companies made before the marker existed get one the next time the owner opens them (once per device). */
  const backfillMarker = async (who: AccountInfo, organization: Organization | null) => {
    if (!organization || organization.role !== "owner" || organization.mode === "server" || !navigator.onLine) return;
    try {
      if (localStorage.getItem(markerKey(organization))) return;
      if (await writeCompanyMarker(who, organization)) localStorage.setItem(markerKey(organization), "1");
    } catch {
      /* ignored: the marker only makes joining by folder easier */
    }
  };

  /** This device lost its approval: hide the account's data and ask for a code again. */
  const lock = async (who: AccountInfo) => {
    await closeApp();
    localStorage.removeItem(profileKey(who));
    await switchStorage(localStorage, vault(), LOCAL_WORKSPACE_ID);
    workspaceRef.current = LOCAL;
    setWorkspace(LOCAL);
    setProfile(null);
    setView({ kind: "pair" });
  };

  const enter = async (who: AccountInfo, next: UserProfile) => {
    remember(who, next);
    const settings = mergeSettings(who, next);
    if (settings) void updateProfile(who, (p) => ({ ...p, settings })).catch(console.warn);
    const wanted = next.organizations.find((o) => o.id === localStorage.getItem(activeKey(who)));
    await show(who, wanted ? organizationWorkspace(who.homeAccountId, wanted) : personalWorkspace(who.homeAccountId));
    // No company at all (and no invitation on the way): the question about a company is asked on every entry. It is worked out from
    // the data, not from a remembered "already asked" flag, so it cannot get stuck; the personal account's start screen keeps
    // "Utwórz firmę" / "Dołącz do firmy" buttons for good, and the invitation flow never offers to create one.
    if (askAboutCompany(next.organizations.length, !!captureInvite())) setWizard("start");
  };

  const openAccount = async (who: AccountInfo) => {
    accountRef.current = who;
    setAccount(who);
    setView({ kind: "loading" });
    let next: UserProfile;
    try {
      next = await openProfile(who, thisDevice());
    } catch (error) {
      const cached = cachedProfile(who);
      if (!cached || !isTrusted(cached, deviceId()) || !isTemporary(error)) {
        if (error instanceof SignInRequiredError) setScopes(error.scopes);
        setView({ kind: "blocked", message: navigator.onLine ? message(error) : "Pierwsze uruchomienie na tym urządzeniu wymaga internetu." });
        return;
      }
      next = cached;
    }
    if (!isTrusted(next, deviceId())) return lock(who);
    await enter(who, next);
  };

  /** The "online or only on this device" question. Nothing of an account stays visible until the person chooses. Must run inside `exclusive`. */
  const toChoice = async (who: AccountInfo | null) => {
    await switchStorage(localStorage, vault(), LOCAL_WORKSPACE_ID);
    workspaceRef.current = LOCAL;
    setWorkspace(LOCAL);
    chosen.current = who;
    setView({ kind: "choose", who });
  };

  const start = async () => {
    setInvite(captureInvite());
    if (!(await claimWindow())) {
      return setView({ kind: "blocked", message: "The BOS jest już otwarty w innym oknie lub karcie. Zamknij je i naciśnij „Spróbuj ponownie”." });
    }
    if (!MICROSOFT_CLIENT_ID) return show(null, LOCAL);
    let who: AccountInfo | null = null;
    try {
      who = await completeMicrosoftLogin();
    } catch (error) {
      console.error(error);
      if (isConsentError(error)) return setView({ kind: "consent" });
      return setView({ kind: "login", error: `Logowanie nie powiodło się: ${message(error)}` });
    }
    try {
      // The forgotten PIN is removed only after the Microsoft password was typed again just now.
      if (sessionStorage.getItem(LOCK_RESET_FLAG) === "1") {
        sessionStorage.removeItem(LOCK_RESET_FLAG);
        if (who && cameFromMicrosoft()) removeAccountLocks(who.username);
      }
    } catch {
      /* ignored */
    }
    let returning = false;
    try {
      returning = sessionStorage.getItem(RETURN_FLAG) === "1";
      sessionStorage.removeItem(RETURN_FLAG);
      if (returning) sessionStorage.setItem(CHOICE, "online");
    } catch {
      /* ignored */
    }
    const choice = (() => {
      try {
        return sessionStorage.getItem(CHOICE);
      } catch {
        return null;
      }
    })();
    const waiting = !!captureInvite(); // an invitation: the person wants to join, so no question about the mode
    if (who && (choice === "online" || waiting || autoOnline())) return openAccount(who);
    if (!who && waiting) return setView({ kind: "invite" });
    if (choice === "local") return show(null, LOCAL);
    // Every start asks. Nothing of an account stays visible until the person chooses.
    await toChoice(who);
  };

  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void exclusive(start).catch((error) => setView({ kind: "blocked", message: message(error) }));
  }, []);

  /** One background round: check the approval and the company list, then synchronise. */
  const refresh = useCallback(
    () =>
      exclusive(async () => {
        const who = accountRef.current;
        if (!who || viewRef.current !== "app") return;
        try {
          if (!navigator.onLine) return await synchronise(who, workspaceRef.current);
          const next = await updateProfile(who, () => null);
          if (!isTrusted(next, deviceId())) return await lock(who);
          remember(who, next);
          const settings = mergeSettings(who, next);
          if (settings) remember(who, await updateProfile(who, (p) => ({ ...p, settings })));
          const org = workspaceRef.current.organization;
          if (org && !next.organizations.some((o) => o.id === org.id)) {
            // The company was taken off this account's list on another device. What waits here is sent first; the device copy is
            // dropped only when that worked (or the company does not exist any more), so no work is lost and nothing is left behind.
            const ws = workspaceRef.current;
            let discard = true;
            try {
              await synchronise(who, ws);
            } catch (error) {
              discard = isCompanyGone(error);
            }
            await show(who, personalWorkspace(who.homeAccountId), { skipSync: true });
            if (discard) await forgetWorkspace(vault(), localStorage, ws.id).catch(console.warn);
            return;
          }
          await synchronise(who, workspaceRef.current);
        } catch (error) {
          report(error);
        }
      }),
    [],
  );

  /** A short round: only the data, without the approval check. Skipped while another round is waiting. */
  const lightBusy = useRef(false);
  const light = useCallback(async () => {
    if (lightBusy.current) return;
    lightBusy.current = true;
    try {
      await exclusive(async () => {
        const who = accountRef.current;
        if (!who || viewRef.current !== "app" || !navigator.onLine || workspaceRef.current.id === LOCAL_WORKSPACE_ID) return;
        try {
          await synchronise(who, workspaceRef.current);
        } catch (error) {
          if (error instanceof TypeError) setStatus("offline"); // no connection: the quiet poll just waits
          else report(error);
        }
      });
    } finally {
      lightBusy.current = false;
    }
  }, []);

  useEffect(() => {
    if (view.kind !== "app") return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onStorage = (e: StorageEvent) => {
      // Another window switched workspace: this one must not go on writing into it.
      if (e.key === OWNER_KEY && e.newValue !== workspaceRef.current.id) return window.location.reload();
      if (!isDataKey(e.key)) return;
      clearTimeout(timer);
      timer = setTimeout(() => void light(), 700); // sent a moment after every change or module switch
    };
    const wake = () => void refresh();
    const visible = () => document.visibilityState === "visible" && wake();
    const offline = () => accountRef.current && setStatus("offline");
    window.addEventListener("storage", onStorage);
    window.addEventListener("online", wake);
    window.addEventListener("offline", offline);
    document.addEventListener("visibilitychange", visible);
    const interval = setInterval(wake, 60_000);
    // Others' changes show up within seconds while the window is in use.
    const quick = setInterval(() => document.visibilityState === "visible" && void light(), 5_000);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("online", wake);
      window.removeEventListener("offline", offline);
      document.removeEventListener("visibilitychange", visible);
      clearInterval(interval);
      clearInterval(quick);
      clearTimeout(timer);
    };
  }, [view.kind, refresh, light]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (blobsRef.current?.bridge.pending()) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  useEffect(() => {
    if (wizard && !mayOpenWizard(wizard, !!invite)) setWizard(null); // an invitation arrived while the "create" question was open
  }, [invite, wizard]);

  useEffect(() => {
    const onInvite = () => setInvite(captureInvite());
    window.addEventListener("hashchange", onInvite);
    window.addEventListener("storage", onInvite); // an invitation opened in another window
    return () => {
      window.removeEventListener("hashchange", onInvite);
      window.removeEventListener("storage", onInvite);
    };
  }, []);

  /**
   * Takes a company off this account: from the person's list in OneDrive and from this device (parked copy, sync baseline,
   * confidential state, and the photos no other company uses). The company's own folders are not touched here.
   * Must run inside `exclusive`.
   */
  const detach = async (who: AccountInfo, organization: Organization, options: { skipSync?: boolean } = {}) => {
    const ws = organizationWorkspace(who.homeAccountId, organization);
    const next = await updateProfile(who, (p) => (p.organizations.some((o) => o.id === organization.id) ? withoutOrganization(p, organization.id) : null));
    if (!isTrusted(next, deviceId())) {
      await lock(who);
      throw new Error("To urządzenie wymaga najpierw kodu zatwierdzenia.");
    }
    remember(who, next);
    if (workspaceRef.current.organization?.id === organization.id) {
      await show(who, personalWorkspace(who.homeAccountId), options.skipSync ? { skipSync: true } : {});
    }
    await forgetWorkspace(vault(), localStorage, ws.id);
    try {
      localStorage.removeItem(markerKey(organization));
      if (localStorage.getItem(activeKey(who)) === organization.id) localStorage.setItem(activeKey(who), "");
      // An invitation to the same company waiting in this browser would bring it straight back.
      const waiting = captureInvite();
      if (waiting && decodeOrganizationInvite(waiting).id === organization.id) clearInvite();
    } catch {
      /* the list and the device copy are already clean; these are only leftovers of convenience */
    }
  };

  const joinOrganization = async (organization: Organization, title = "", displayName = ""): Promise<string> => {
    const who = accountRef.current;
    if (!who) throw new Error("Najpierw zaloguj się kontem firmowym.");
    if (!navigator.onLine) throw new Error("Dołączenie wymaga internetu.");
    const mine: Organization = { ...organization, role: "member", ...(cleanTitle(title) ? { title: cleanTitle(title) } : {}) };
    const known = (profile ?? cachedProfile(who))?.organizations.some((o) => o.id === mine.id);
    if (!known) {
      await verifyCompanyAccess(who, mine);
      const trusted = await exclusive(async () => {
        const next = await updateProfile(who, (p) => ({ ...p, organizations: [...p.organizations.filter((o) => o.id !== mine.id), mine] }));
        if (!isTrusted(next, deviceId())) {
          await lock(who);
          return false;
        }
        remember(who, next);
        return true;
      });
      if (!trusted) throw new Error("To urządzenie wymaga najpierw kodu zatwierdzenia.");
    }
    rememberHandoff(newCompanyHandoff("join", mine.title ?? "", { name: displayName || who.name, email: who.username, company: mine.name, org: mine.id }));
    await exclusive(() => show(who, organizationWorkspace(who.homeAccountId, mine)));
    return mine.name;
  };

  return {
    configured: !!MICROSOFT_CLIENT_ID,
    view, account, profile, workspace, mounted, status, problem, scopes, pending, incoming, schema, invite, frame,
    refresh,
    confidential,
    /** Owner only: moves finances and personnel records into a folder shared separately. */
    enableConfidential: () =>
      exclusive(async () => {
        const who = accountRef.current!;
        const ws = workspaceRef.current;
        const organization = ws.organization!;
        if (!navigator.onLine) throw new Error("Ta operacja wymaga internetu.");
        await closeApp();
        try {
          await synchronise(who, ws); // everything current before it is divided
          const folder = await createConfidentialFolder(who, organization);
          const store = recordStore(who, ws);
          const name = recordFileName(CONFIDENTIAL_KEY);
          if (!(await store.list()).some((e) => e.name === name)) {
            // The confidential copies go first; only then are other devices told to divide the data.
            const other = confidentialStore(who, folder);
            const there = new Set((await other.list()).map((e) => e.name));
            const { docs } = readDocs(localStorage, "full");
            for (const [key, value] of Object.entries(docs)) {
              if (key.startsWith("sec/") && !there.has(recordFileName(key))) {
                await other.write(recordFileName(key), { key, value, changedAt: new Date().toISOString() }, null);
              }
            }
            await store.write(name, { key: CONFIDENTIAL_KEY, value: JSON.stringify(folder), changedAt: new Date().toISOString() }, null);
          }
          await synchronise(who, ws);
        } finally {
          await prepareBlobs();
          setMounted(true);
        }
      }),
    login: async () => {
      localStorage.removeItem(LOCAL_FLAG);
      await loginMicrosoft();
    },
    /** From an invitation: Microsoft is told which e-mail to expect, so the person only types the password. */
    loginForInvite: async (hint?: string) => {
      localStorage.removeItem(LOCAL_FLAG);
      try {
        sessionStorage.setItem(CHOICE, "online");
      } catch {
        /* ignored */
      }
      await loginMicrosoft(hint);
    },
    /** Forgotten PIN: ask for the Microsoft password again; coming back removes the PIN. */
    resetLockViaMicrosoft: async () => {
      if (accountRef.current) await reauthenticate(accountRef.current);
    },
    /** "Online": continues with the account already signed in on this device, or goes to Microsoft. */
    chooseOnline: async () => {
      try {
        sessionStorage.setItem(CHOICE, "online");
      } catch {
        /* ignored */
      }
      // Never continue silently with a remembered account: Microsoft always asks which e-mail to use.
      localStorage.removeItem(LOCAL_FLAG);
      await loginMicrosoft();
    },
    useLocally: () => {
      try {
        sessionStorage.setItem(CHOICE, "local");
      } catch {
        /* ignored */
      }
      return exclusive(() => show(null, LOCAL));
    },
    /**
     * "Cofnij": saves what waits, closes the app and shows the online / local question again. It works the same way every time:
     * no reload and no remembered flag, so it does not depend on how the app was entered before.
     */
    backToChoice: () =>
      exclusive(async () => {
        try {
          sessionStorage.removeItem(CHOICE);
          sessionStorage.removeItem(RETURN_FLAG);
        } catch {
          /* ignored */
        }
        const who = accountRef.current ?? chosen.current;
        try {
          await closeApp();
          if (accountRef.current && navigator.onLine) await synchronise(accountRef.current, workspaceRef.current).catch(console.warn);
        } catch (error) {
          console.warn(error);
        }
        accountRef.current = null;
        setAccount(null);
        setProfile(null);
        setWizard(null);
        setMissing(null);
        setSchema(null);
        setProblem(null);
        setPending(0);
        setIncoming(0);
        setStatus("local");
        await toChoice(who);
      }),
    /** Goes to Microsoft to sign in again or to grant the missing permission. */
    signInAgain: async (needed?: string[]) => {
      if (accountRef.current) await authorize(accountRef.current, needed ?? scopes ?? ["User.Read"]);
    },
    retry: () => {
      const who = accountRef.current;
      return who ? exclusive(() => openAccount(who)) : Promise.resolve(window.location.reload());
    },
    pair: async (code: string) => {
      const who = accountRef.current!;
      const next = await pairNewDevice(who, thisDevice(), code);
      await exclusive(() => enter(who, next));
    },
    saveProfile: (change: (p: UserProfile) => UserProfile) =>
      exclusive(async () => {
        const who = accountRef.current!;
        if (!navigator.onLine) throw new Error("Ta operacja wymaga internetu.");
        const next = await updateProfile(who, change);
        if (!isTrusted(next, deviceId())) return lock(who);
        remember(who, next);
      }),
    /** The open company's people (HR / Zespół) as the app lists them, for choosing who an invitation is written for. Empty when the app is not open. */
    people: (): PersonOption[] => {
      try {
        const w = frame.current?.contentWindow as unknown as { bosPeople?: { list?: () => PersonOption[] } } | null | undefined;
        const list = w?.bosPeople?.list?.();
        return Array.isArray(list) ? list : [];
      } catch {
        return [];
      }
    },
    /** Remembers in the company's people list that a link was prepared for this person (shown as "Zaproszono"). */
    markInvited: (personId: string, email: string): void => {
      try {
        const w = frame.current?.contentWindow as unknown as { bosPeople?: { mark?: (id: string, email: string) => void } } | null | undefined;
        w?.bosPeople?.mark?.(personId, email);
      } catch {
        /* ignored: the label is a convenience */
      }
    },
    /** Joins a company (from an invitation or found in a folder) and opens it. Throws a readable message when the folder is not shared yet. */
    joinOrganization,
    /** From an invitation code or link; `title` is optional. */
    joinInvite: (code: string, title = ""): Promise<string> => {
      const invite = readInvite(code);
      const who = accountRef.current;
      // An invitation written for one e-mail is refused for any other account, before anything is written to the profile.
      if (who && isForOtherAccount(invite, who.username)) throw new Error(`To zaproszenie jest przygotowane dla adresu ${invite.hint}. Zaloguj się tym adresem.`);
      // The person the link was written for brings their role (and, for an outside user, their name) with it.
      return joinOrganization(invite.organization, title || invite.person?.role || "", invite.person?.kind === "external" ? invite.person.name : "");
    },
    /** The wizard that asks where the company's data is kept (see CompanyWizard). */
    wizard,
    /** A person who comes from an employee's invitation may only join: creating a new company is blocked until the invitation is dealt with. */
    openWizard: (mode: WizardMode) => {
      if (!mayOpenWizard(mode, !!captureInvite())) return;
      setWizard(mode);
    },
    closeWizard: () => setWizard(null),
    /** "Na razie pracuję sam": closes the question for now. It comes back on the next entry while there is no company. */
    declineWizard: () => setWizard(null),
    /** "Opuść firmę" / "Usuń z listy": only this person forgets the company. Its folders and everybody else's access stay. */
    leaveOrganization: (organization: Organization) =>
      exclusive(async () => {
        const who = accountRef.current!;
        if (!navigator.onLine) throw new Error("Ta operacja wymaga internetu.");
        const ws = workspaceRef.current;
        if (ws.organization?.id === organization.id) {
          try {
            await synchronise(who, ws); // what this device still holds is sent first
          } catch (error) {
            if (!isCompanyGone(error)) throw new Error(`Nie udało się wysłać zmian z tego urządzenia, więc firma zostaje na liście. ${message(error)}`);
          }
        }
        await detach(who, organization, { skipSync: true });
        setRemoved({ name: organization.name, kind: "left" });
      }),
    /** The company's folder is gone (its owner deleted it): take it off the list and off this device. */
    dropMissing: () =>
      exclusive(async () => {
        const who = accountRef.current!;
        const organization = missing;
        if (!organization) return;
        if (!navigator.onLine) throw new Error("Ta operacja wymaga internetu.");
        await detach(who, organization, { skipSync: true });
        setMissing(null);
        setRemoved({ name: organization.name, kind: "left" });
      }),
    keepMissing: () => {
      keptGone.current = missing?.id ?? null;
      setMissing(null);
    },
    /** The notice about a company that left the account. */
    removed,
    dismissRemoved: () => setRemoved(null),
    missing,
    /**
     * "Usuń organizację": removes the company for everybody. Only its owner; the folders (also the confidential one) go to the
     * Microsoft recycle bin. The person's own list and this device are cleaned afterwards. Nothing is removed when the cloud step fails.
     */
    deleteOrganization: () =>
      exclusive(async () => {
        const who = accountRef.current;
        const organization = workspaceRef.current.organization;
        if (!who || !organization) throw new Error("Otwórz firmę, którą chcesz usunąć.");
        if (!mayDeleteOrganization(organization)) throw new Error("Organizację może usunąć tylko jej właściciel.");
        if (!navigator.onLine) throw new Error("Usunięcie organizacji wymaga internetu.");
        const cloud = await deleteCompanyInCloud(who, organization);
        await detach(who, organization, { skipSync: true });
        setRemoved({ name: organization.name, kind: "deleted", cloud });
      }),
    switchWorkspace: (next: Workspace) => exclusive(() => show(accountRef.current, next)),
    /** Reopens the app view so that waiting changes from the cloud can be written in. */
    loadIncoming: () => exclusive(() => show(accountRef.current, workspaceRef.current)),
    dismissInvite: () => {
      clearInvite();
      setInvite("");
    },
    /** "Cofnij" from an invitation: forgets it and shows the question about the mode. No reload. */
    skipInvite: () => {
      clearInvite();
      setInvite("");
      return exclusive(async () => {
        const who = accountRef.current;
        if (who && viewRef.current === "app") {
          // Already signed in (the "join" overlay): the person simply stays in the open app.
          return;
        }
        await toChoice(who ?? chosen.current);
      });
    },
    signOut: () =>
      exclusive(async () => {
        const who = accountRef.current!;
        if (!navigator.onLine) throw new Error("Wylogowanie wymaga internetu.");
        try {
          sessionStorage.removeItem(CHOICE);
        } catch {
          /* ignored */
        }
        await closeApp();
        const ws = workspaceRef.current;
        await synchronise(who, ws).catch(console.warn);
        const unsent = await pendingCount(localStorage, vault(), ws.id);
        if (unsent && !window.confirm(`Niewysłane zmiany: ${unsent}. Zostaną na tym urządzeniu i wyślą się po ponownym zalogowaniu. Wylogować?`)) {
          setMounted(true);
          return;
        }
        localStorage.removeItem(profileKey(who));
        await switchStorage(localStorage, vault(), LOCAL_WORKSPACE_ID);
        setView({ kind: "loading" });
        await logoutMicrosoft(who);
      }),
    /**
     * "Usuń konto": the person leaves. Their profile (the list of companies, approved devices) and the app's own OneDrive folder are
     * deleted first, then every copy on this device, then Microsoft sign-out. Companies are NOT deleted (that is "Usuń organizację").
     * Signing in again with the same e-mail starts from nothing: no old company can show up. Fails, and changes nothing here, when the cloud step fails.
     */
    deleteAccount: () =>
      exclusive(async () => {
        const who = accountRef.current!;
        if (!navigator.onLine) throw new Error("Usunięcie konta wymaga internetu: lista firm jest zapisana w Twoim OneDrive i też musi zniknąć.");
        await deleteAppData(who);
        await closeApp();
        wipeStorage(localStorage, true);
        try {
          sessionStorage.clear();
        } catch {
          /* ignored */
        }
        await deleteDatabases(["the-bos", "bos-ver"]);
        setView({ kind: "loading" });
        await logoutMicrosoft(who).catch(() => {
          wipeStorage(localStorage, false); // offline: the Microsoft sign-in cache goes too
          window.location.reload();
        });
      }),
  };
}

export type CloudSession = ReturnType<typeof useCloudSession>;
