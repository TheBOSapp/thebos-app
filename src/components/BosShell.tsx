import { useEffect, useRef, useState } from "react";
import { beforeUpdate } from "@/lib/beforeUpdate";
import { setupPwa } from "@/lib/pwa";
import { useAppUpdate } from "@/lib/useAppUpdate";
import { Spinner } from "@/components/Spinner";
import { installLayerBridge, useBackLayer } from "@/lib/backLayers";
import { setAutoOnline, useCloudSession } from "@/lib/useCloudSession";
import { INDICATOR_DOT, syncIndicator } from "@/lib/syncIndicator";
import { parseAccess, useAccessGate } from "@/lib/useAccessGate";
import { LOCAL_SLOT, ROLE_LABEL } from "@/lib/appLock";
import { useAdminConfirm } from "@/lib/useAdminConfirm";
import { clearHandoff, peekHandoff } from "@/lib/cloudCore";
import { deleteDatabases, wipeStorage } from "@/lib/forget";
import { ConsentNeededScreen, InviteEntryScreen, InviteWelcomeScreen, JoinInviteScreen } from "@/components/AccessScreens";
import { AccessGate, AdminConfirm, LocalLockScreen } from "@/components/AccessGate";
import { BlockedScreen, ChooseModeScreen, DevicePairingScreen, LoadingScreen, MicrosoftLoginScreen, SplashScreen } from "@/components/MicrosoftAuthScreens";
import { MicrosoftAccountPanel } from "@/components/MicrosoftAccountPanel";
import { CompanyWizard } from "@/components/CompanyWizard";
import { MissingOrganizationNotice, RemovedNotice } from "@/components/OrganizationRemoval";

// Shared by the Lovable route (src/routes/index.tsx) and the GitHub Pages build (pages/main.tsx).
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

export function BosShell() {
  const session = useCloudSession();
  const appUpdate = useAppUpdate();
  useEffect(() => installLayerBridge(), []);
  const [installEvt, setInstallEvt] = useState<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [splash, setSplash] = useState(() => {
    try {
      return sessionStorage.getItem("__bos_splash") !== "1";
    } catch {
      return true;
    }
  });
  const enter = () => {
    try {
      sessionStorage.setItem("__bos_splash", "1");
    } catch {
      /* ignored */
    }
    setSplash(false);
  };
  const back = session.backToChoice;
  // The app inside the frame shows the sync status in its own top bar: it says hello, we send the status,
  // and a tap on it asks us to open the account panel. Until it has said hello, a small pill is shown instead.
  const [hosted, setHosted] = useState(false);
  const [late, setLate] = useState(false);
  const [open, setOpen] = useState(false);
  const [focusLock, setFocusLock] = useState(false);
  // "Mam zaproszenie do firmy" is a screen of its own on top of the online / local question; "Cofnij" simply closes it.
  const [entering, setEntering] = useState(false);
  // The invitation box of this company opens at once when the app asks for it ("Zaproś osobę").
  const [inviteOrg, setInviteOrg] = useState("");
  const { view, account } = session;
  const accountName = account?.username || account?.name || "";
  // Signed in, nothing opens before the PIN or password of one of this person's roles; the app then gets "bos-enter".
  const gate = useAccessGate(accountName);
  const entered = useRef("");
  // Asked by the app before it reverts changes; see useAdminConfirm.
  const admin = useAdminConfirm(gate.role === "admin" && gate.access ? gate.access.email : "", `${view.kind}|${gate.role ?? ""}`, (nonce, ok) =>
    session.frame.current?.contentWindow?.postMessage({ type: "bos-admin-confirmed", nonce, ok }, window.location.origin),
  );
  useEffect(() => setEntering(false), [view.kind]);
  const [online, setOnline] = useState(() => (typeof navigator === "undefined" ? true : navigator.onLine));
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);
  const ind = syncIndicator({ status: session.status, signedIn: !!account, online, updateNeeded: !!session.schema });
  const label = ind.label;
  const post = () => {
    const w = session.frame.current?.contentWindow;
    if (w) w.postMessage({ type: "bos-status", status: session.status, label, ind, schema: session.schema, pending: session.pending, signedIn: !!account, account: account ? account.username || account.name || "" : "", workspace: account ? session.workspace.name : "", org: account && session.workspace.organization ? { id: session.workspace.organization.id, name: session.workspace.organization.name, role: session.workspace.organization.role, mode: session.workspace.organization.mode } : null }, window.location.origin);
  };
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      const type = (e.data as { type?: string } | null)?.type;
      if (type === "bos-back") void back();
      else if (type === "bos-account") {
        setInviteOrg("");
        setFocusLock((e.data as { focus?: string }).focus === "lock");
        setOpen(true);
      } else if (type === "bos-invite") {
        setFocusLock(false);
        setInviteOrg(session.workspace.organization?.id ?? "");
        setOpen(true);
      }
      else if (type === "bos-company") {
        const wanted = (e.data as { mode?: string }).mode;
        session.openWizard(wanted === "join" ? "join" : "create");
      } else if (type === "bos-signout") void session.signOut().catch((err: Error) => window.alert(err.message));
      else if (type === "bos-delete-org") {
        // "Usuń organizację" from the app's administration menu. The app has already asked for the company name and made the
        // download (if wanted); the shell re-checks that this is the open company and that this person owns it.
        const frameWindow = session.frame.current?.contentWindow;
        const wanted = (e.data as { id?: string }).id;
        void (async () => {
          try {
            if (!wanted || wanted !== session.workspace.organization?.id) throw new Error("To nie jest aktualnie otwarta firma.");
            await session.deleteOrganization();
          } catch (error) {
            frameWindow?.postMessage({ type: "bos-delete-org-result", ok: false, message: error instanceof Error ? error.message : "Nie udało się usunąć organizacji." }, window.location.origin);
          }
        })();
      }
      else if (type === "bos-access") {
        const info = parseAccess(e.data);
        if (info) gate.onAccess(info);
      } else if (type === "bos-confirm-admin") admin.ask((e.data as { nonce?: unknown }).nonce);
      else if (type === "bos-role") gate.requestSwitch();
      else if (type === "bos-welcome-done") clearHandoff();
      else if (type === "bos-hello") {
        setHosted(true);
        entered.current = ""; // a freshly loaded app has not been told which role to open
        post();
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  });
  useEffect(() => {
    const frame = session.frame.current?.contentWindow;
    if (!gate.role || !gate.access || !frame || entered.current === gate.role) return;
    entered.current = gate.role;
    frame.postMessage({ type: "bos-enter", mode: gate.role, welcome: peekHandoff(session.workspace.organization?.id ?? "") }, window.location.origin);
  }, [gate.role, gate.announced]);
  useEffect(post, [ind.color, ind.label, session.schema, session.pending, session.mounted, account, session.workspace.name, session.workspace.organization?.id, session.workspace.organization?.role]);
  useEffect(() => {
    if (session.wizard) setOpen(false); // the account panel gives way to the company wizard
  }, [session.wizard]);
  useEffect(() => {
    if (view.kind !== "app") setHosted(false);
    setLate(false);
    const t = setTimeout(() => setLate(true), 4000);
    return () => clearTimeout(t);
  }, [view.kind]);

  // Before any update is installed the open company gets a safety copy (IndexedDB on this device, see public/mod/safety.js).
  useEffect(
    () =>
      beforeUpdate(() => {
        const w = session.frame.current?.contentWindow as unknown as { bosSafety?: { beforeUpdate?: () => unknown } } | null | undefined;
        return w?.bosSafety?.beforeUpdate?.();
      }),
    [session.frame],
  );

  useEffect(() => {
    void setupPwa();
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvt(e as InstallEvent);
    };
    const onInstalled = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    setInstalled(window.matchMedia("(display-mode: standalone)").matches);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  // A pending invitation shows its own "join the company" screen once the person is signed in.
  const joining = !!session.invite && session.view.kind === "app" && !!account;

  // Esc and the system "Cofnij" close these before anything in the app moves back (src/lib/backLayers.ts).
  useBackLayer(open && view.kind === "app", () => {
    setOpen(false);
    setInviteOrg("");
  });
  useBackLayer(!!session.wizard && view.kind === "app" && !!account && !joining, session.closeWizard);

  const wipeLocal = async () => {
    wipeStorage(localStorage, false);
    try {
      sessionStorage.clear();
    } catch {
      /* ignored */
    }
    await deleteDatabases(["the-bos", "bos-ver"]);
    window.location.reload();
  };

  return (
    <>
    <div className="fixed inset-0 bg-background" inert={gate.locked || !!admin.pending}>
      {splash && <SplashScreen onDone={enter} />}
      {/* The frame leaves the page whenever stored data is swapped or updated. */}
      {session.mounted && view.kind === "app" && (
        <iframe ref={session.frame} src={`${import.meta.env.BASE_URL}bos.html`} title="The BOS" className="h-full w-full border-0" />
      )}
      {(view.kind === "loading" || (view.kind === "app" && !session.mounted)) && <LoadingScreen />}
      {view.kind === "invite" && <InviteWelcomeScreen code={session.invite} onLogin={session.loginForInvite} onSkip={session.skipInvite} />}
      {view.kind === "consent" && <ConsentNeededScreen onBack={() => void back()} />}
      {view.kind === "login" && (
        <MicrosoftLoginScreen onLogin={session.login} onLocal={() => session.useLocally()} onBack={() => void back()} error={view.error} invited={!!session.invite} />
      )}
      {view.kind === "choose" && !entering && (
        <ChooseModeScreen
          accountName={view.who?.username || view.who?.name || ""}
          onOnline={session.chooseOnline}
          onLocal={() => session.useLocally()}
          onInvite={() => setEntering(true)}
          invited={!!session.invite}
        />
      )}
      {view.kind === "choose" && entering && <InviteEntryScreen onBack={() => setEntering(false)} />}
      {view.kind === "pair" && <DevicePairingScreen accountName={accountName} onPair={session.pair} onLogout={session.signOut} />}
      {view.kind === "blocked" && (
        <BlockedScreen
          message={view.message}
          onRetry={() => void session.retry()}
          onSignIn={session.scopes ? () => void session.signInAgain() : null}
          onLogout={account ? () => void session.signOut().catch((e: Error) => window.alert(e.message)) : null}
        />
      )}

      {(appUpdate.notice || appUpdate.installing) && (
        <div role="status" className="fixed left-1/2 top-3 z-[70] flex w-max max-w-[calc(100vw-1rem)] -translate-x-1/2 items-center gap-2 rounded-full bg-foreground py-1.5 pl-4 pr-2 text-sm text-background shadow-lg">
          <span>{appUpdate.installing ? "Aplikacja zaraz się odświeży" : "Jest nowa wersja aplikacji"}</span>
          <button onClick={appUpdate.install} disabled={appUpdate.installing} aria-busy={appUpdate.installing} className="rounded-full bg-blue-600 px-3 py-1 font-medium text-white transition-transform hover:bg-blue-500 active:scale-95 disabled:cursor-progress motion-reduce:transition-none">
            {appUpdate.installing ? <><Spinner />Instaluję…</> : "Zainstaluj"}
          </button>
          {!appUpdate.installing && (
            <button onClick={appUpdate.skip} className="rounded-full px-2 py-1 text-xs text-background/80 underline hover:text-background">
              Pomiń tę wersję
            </button>
          )}
        </div>
      )}

      {view.kind === "app" && session.incoming > 0 && (
        <div role="status" className="fixed left-1/2 top-16 z-40 flex w-max max-w-[calc(100vw-1rem)] -translate-x-1/2 items-center gap-3 rounded-full border bg-card px-4 py-2 text-sm text-card-foreground shadow-lg">
          <span>Są nowe dane od innych</span>
          <button onClick={() => void session.loadIncoming()} className="rounded-full bg-primary px-3 py-1 font-medium text-primary-foreground">
            Wczytaj
          </button>
        </div>
      )}

      {view.kind === "app" && session.mounted && !hosted && late && (
        <button
          onClick={() => setOpen((o) => !o)}
          aria-label="Konto, firmy i synchronizacja"
          className="fixed right-3 top-3 z-40 flex max-w-[60vw] items-center gap-2 rounded-full border bg-card/95 px-3 py-1.5 text-xs text-card-foreground shadow-md backdrop-blur"
        >
          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${INDICATOR_DOT[ind.color]}`} />
          <span className="truncate">{label}</span>
        </button>
      )}

      {joining && (
        <div className="fixed inset-0 z-[60]">
          <JoinInviteScreen
            code={session.invite}
            accountName={accountName}
            onJoin={session.joinInvite}
            onSignInAgain={(scopes) => session.signInAgain(scopes)}
            onOtherAccount={(email) => session.loginForInvite(email)}
            onDone={(remember) => {
              setAutoOnline(remember);
              session.dismissInvite();
            }}
            onLater={session.dismissInvite}
          />
        </div>
      )}

      {view.kind === "app" && session.status === "signin" && !joining && (
        <div role="status" className="fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md items-center gap-3 rounded-2xl border bg-card p-3 text-sm text-card-foreground shadow-lg">
          <span className="flex-1">Logowanie wygasło. Pracujesz dalej, a zmiany wyślą się po zalogowaniu.</span>
          <button className="min-h-11 rounded-xl bg-primary px-4 font-semibold text-primary-foreground" onClick={() => void session.signInAgain().catch((e: Error) => window.alert(e.message))}>
            Zaloguj
          </button>
        </div>
      )}

      {view.kind === "app" && !joining && <MissingOrganizationNotice session={session} />}
      {view.kind === "app" && <RemovedNotice session={session} />}

      {session.wizard && view.kind === "app" && account && !joining && (
        <div className="fixed inset-0 z-[65] bg-background">
          <CompanyWizard session={session} mode={session.wizard} onClose={session.closeWizard} />
        </div>
      )}

      {open && view.kind === "app" && (
        <MicrosoftAccountPanel
          session={session}
          onClose={() => {
            setOpen(false);
            setInviteOrg("");
          }}
          openInvite={inviteOrg}
          focusLock={focusLock}
          install={!installed && installEvt ? () => void installEvt.prompt().then(() => setInstallEvt(null)) : null}
          installed={installed}
          onUpdate={appUpdate.available || appUpdate.installing ? appUpdate.install : null}
          updating={appUpdate.installing}
          onBack={() => void back()}
          onLockNow={gate.lockNow}
          lockSlot={gate.slot}
          lockRole={gate.access?.dual && gate.role ? ROLE_LABEL[gate.role] : undefined}
        />
      )}
    </div>
    {gate.screen === "online" && gate.access && (
      <AccessGate
        access={gate.access}
        preferred={gate.lastRole}
        switching={gate.switching}
        accountName={accountName}
        onUnlock={(role) => gate.unlock(role)}
        onCancelSwitch={gate.cancelSwitch}
        onForgot={session.resetLockViaMicrosoft}
        onWipeLocal={wipeLocal}
      />
    )}
    {admin.pending && gate.screen === "none" && <AdminConfirm slot={admin.pending.slot} onOk={admin.approve} onCancel={admin.cancel} />}
    {gate.screen === "local" && <LocalLockScreen slot={LOCAL_SLOT} onUnlock={() => gate.unlock()} onWipeLocal={wipeLocal} />}
    </>
  );
}
