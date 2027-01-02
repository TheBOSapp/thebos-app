import { useEffect, useState } from "react";
import { generatePairingCode, removeDevice } from "@/lib/cloudCore";
import { confirmationCode } from "@/lib/forget";
import { deviceId, type CloudSession } from "@/lib/useCloudSession";
import { OrganizationManager } from "@/components/OrganizationManager";
import { SetupGuide } from "@/components/SetupGuide";
import { LockSettings } from "@/components/AccessGate";
import { Spinner } from "@/components/Spinner";

const primary = "w-full min-h-11 rounded-xl bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground shadow-sm hover:opacity-90 disabled:opacity-50 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background transition-transform active:scale-[.98] motion-reduce:transition-none motion-reduce:active:scale-100";
const secondary = "w-full min-h-11 rounded-xl border bg-background px-3 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background transition-transform active:scale-[.98] motion-reduce:transition-none motion-reduce:active:scale-100";

export function MicrosoftAccountPanel(props: {
  session: CloudSession;
  onClose: () => void;
  installed: boolean;
  install: (() => void) | null;
  onUpdate: (() => void) | null;
  /** The update is being installed. */
  updating?: boolean;
  onBack?: () => void;
  onLockNow?: () => void;
  /** The lock of the open role (signed in) or of work on this device only; null until a role is unlocked. */
  lockSlot?: string | null;
  lockRole?: string | undefined;
  focusLock?: boolean;
  /** Id of the company whose invitation box opens at once. */
  openInvite?: string;
}) {
  const { session } = props;
  const { account, profile } = session;
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guide, setGuide] = useState(false);
  const [forgetting, setForgetting] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [checking, setChecking] = useState(false);
  const owned = (profile?.organizations ?? []).filter((o) => o.role === "owner");
  const pairing = profile?.devicePairingCode ?? null;
  const remaining = pairing ? Math.max(0, Date.parse(pairing.expiresAt) - now) : 0;

  // "Ustawienia → Blokada" opens this panel right at the lock section.
  useEffect(() => {
    if (props.focusLock) document.querySelector('[aria-label="Blokada aplikacji"]')?.scrollIntoView({ block: "start" });
  }, [props.focusLock]);
  useEffect(() => {
    if (!pairing) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [pairing?.code, pairing?.expiresAt]);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Operacja nie powiodła się.");
    } finally {
      setBusy(false);
    }
  }

  function remove(id: string, name: string) {
    const own = id === deviceId();
    const last = profile!.trustedDevices.length === 1;
    const question = own
      ? last
        ? "To jedyne powiązane urządzenie. Po wylogowaniu następne logowanie zostanie przyjęte bez kodu. Kontynuować?"
        : "Odłączyć to urządzenie? Aby wrócić, trzeba będzie podać nowy kod."
      : `Odłączyć „${name}”? To urządzenie będzie musiało podać nowy kod.`;
    if (!window.confirm(question)) return;
    void run(() => session.saveProfile((p) => removeDevice(p, id)));
  }

  return (
    <div role="dialog" aria-label="Konto i firmy" className="fixed bottom-[calc(7.5rem+env(safe-area-inset-bottom))] left-3 z-50 max-h-[calc(100dvh-9rem)] w-[min(26rem,calc(100vw-1.5rem))] overflow-y-auto rounded-xl border bg-card p-4 text-card-foreground shadow-xl md:bottom-14 md:max-h-[calc(100dvh-5rem)]">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">{account ? "Konto Microsoft" : "Konto i synchronizacja"}</h2>
          {account && <p className="break-all text-xs text-muted-foreground">{account.username || account.name}</p>}
        </div>
        <button onClick={props.onClose} aria-label="Zamknij" className="px-2 text-muted-foreground">✕</button>
      </div>

      {!account || !profile ? (
        <div className="space-y-2 text-sm">
          <p className="text-muted-foreground">Dane zapisują się tylko na tym urządzeniu.</p>
          {session.configured ? (
            <button className={primary} onClick={() => void run(session.login)} disabled={busy}>Zaloguj przez Microsoft</button>
          ) : (
            <p className="rounded-md bg-muted p-2 text-xs">Logowanie Microsoft nie jest jeszcze skonfigurowane. Skontaktuj się z właścicielem aplikacji, aby je włączył.</p>
          )}
          {session.invite && <p className="rounded-md bg-muted p-2 text-xs">Masz zaproszenie do firmy. Zaloguj się, aby dołączyć.</p>}
        </div>
      ) : (
        <>
          <div className="space-y-2 text-sm">
            <p className="rounded-md bg-muted p-2 text-xs">
              Pracujesz teraz w: <b>{session.workspace.name}</b>.{session.pending > 0 && ` Zmiany do wysłania: ${session.pending}.`}
            </p>
            {session.problem && <p role="alert" className="rounded-md border border-amber-500 p-2 text-xs">{session.problem}</p>}
            {session.status === "signin" && <button className={primary} onClick={() => void run(() => session.signInAgain())}>Zaloguj ponownie</button>}
            <button onClick={() => void run(session.refresh)} className={primary} disabled={busy}>Synchronizuj teraz</button>
          </div>

          <div className="mt-4">
            <OrganizationManager session={session} openInvite={props.openInvite ?? ""} />
          </div>

          <section className="mt-4 space-y-3 border-t pt-4">
            <div>
              <h3 className="font-semibold">Kod logowania na nowe urządzenie</h3>
              <p className="mt-1 text-xs text-muted-foreground">Na nowym urządzeniu zaloguj się tym samym kontem Microsoft i wpisz ten kod. Działa raz, przez 10 minut.</p>
            </div>
            {pairing && remaining > 0 ? (
              <div className="rounded-lg border bg-background p-4 text-center">
                <div data-testid="pairing-code" className="text-3xl font-bold tracking-[0.3em]">{pairing.code}</div>
                <p className="mt-2 text-xs text-muted-foreground">
                  Ważny jeszcze {Math.floor(remaining / 60_000)}:{String(Math.floor((remaining % 60_000) / 1000)).padStart(2, "0")}
                </p>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">Brak aktywnego kodu.</p>
            )}
            <button className={secondary} disabled={busy} onClick={() => void run(() => session.saveProfile((p) => ({ ...p, devicePairingCode: generatePairingCode() })))}>
              Wygeneruj nowy kod
            </button>
          </section>

          <section className="mt-4 space-y-2 border-t pt-4">
            <h3 className="font-semibold">Powiązane urządzenia</h3>
            {profile.trustedDevices.map((device) => (
              <div key={device.id} className="flex items-center justify-between gap-2 rounded-md border p-2 text-xs">
                <div>
                  <b>{device.name}</b>
                  {device.id === deviceId() && <span className="text-muted-foreground"> · to urządzenie</span>}
                  <p className="text-muted-foreground">Dodano: {new Date(device.addedAt).toLocaleDateString("pl-PL")}</p>
                </div>
                <button className="text-muted-foreground underline" onClick={() => remove(device.id, device.name)} disabled={busy}>Odłącz</button>
              </div>
            ))}
          </section>

          <section className="mt-4 space-y-2 border-t pt-4 text-sm">
            <h3 className="font-semibold">Usuń konto</h3>
            <p className="text-xs text-muted-foreground">
              Konto <b className="break-all">{account.username || account.name}</b> przestaje istnieć w The BOS: znika Twój profil w OneDrive (lista firm i zatwierdzone urządzenia) i wszystkie kopie na tym urządzeniu.
              Po ponownym zalogowaniu tym adresem aplikacja zaczyna od zera i nie pokaże dawnych firm.
            </p>
            {forgetting === null ? (
              <button className={`${secondary} border-destructive text-destructive`} disabled={busy} onClick={() => { setForgetting(confirmationCode()); setTyped(""); }}>
                Usuń konto…
              </button>
            ) : (
              <div className="space-y-2 rounded-md border border-destructive p-3" role="alertdialog" aria-label="Usuwanie konta">
                <p className="text-xs">
                  Zostaniesz wylogowany, a z tego urządzenia i z Twojego OneDrive zniknie konto, jego profil i kopie danych, <b>także to, czego jeszcze nie wysłano{session.pending > 0 ? ` (zmiany do wysłania: ${session.pending})` : ""}</b>.
                  Tego nie da się cofnąć. Wymaga internetu.
                </p>
                <p className="rounded-md bg-muted p-2 text-xs">
                  <b>To nie usuwa firm.</b>{" "}
                  {owned.length > 0 ? (
                    <>Jesteś właścicielem: <b>{owned.map((o) => o.name).join(", ")}</b>. Ich dane zostają w folderach OneDrive / SharePoint, a inni dalej z nich korzystają. Jeśli firma ma zniknąć, usuń ją najpierw w aplikacji: Ustawienia → Firma → „Usuń organizację…”.</>
                  ) : (
                    <>Dane firm, w których pracujesz, zostają u ich właścicieli. Usuwa się tylko Twoje konto.</>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">
                  Zgody dla aplikacji możesz cofnąć samodzielnie na stronie Microsoft: <a className="underline" href="https://account.live.com/consent/Manage" target="_blank" rel="noopener noreferrer">konto prywatne</a> lub <a className="underline" href="https://myaccount.microsoft.com/applications" target="_blank" rel="noopener noreferrer">konto firmowe</a>. Samo konto Microsoft zostaje.
                </p>
                <label className="block text-xs" htmlFor="forget-code">Aby potwierdzić, przepisz kod: <b className="text-base tracking-widest">{forgetting}</b></label>
                <input id="forget-code" inputMode="numeric" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value.replace(/\D/g, "").slice(0, 6))} className="w-full rounded-md border bg-background px-3 py-2 text-base tracking-widest" />
                <div className="flex gap-2">
                  <button className={secondary} onClick={() => setForgetting(null)} disabled={busy}>Anuluj</button>
                  <button className="w-full rounded-md bg-destructive px-3 py-2 text-sm font-medium text-destructive-foreground disabled:opacity-50" disabled={busy || typed !== forgetting} onClick={() => void run(() => session.deleteAccount())}>
                    Usuń konto na zawsze
                  </button>
                </div>
              </div>
            )}
          </section>

          <button onClick={() => void run(session.signOut)} className={`${secondary} mt-4`} disabled={busy}>Wyloguj</button>
        </>
      )}

      <LockSettings slot={props.lockSlot ?? null} roleLabel={props.lockRole} signedIn={!!account} onLockNow={() => { props.onClose(); props.onLockNow?.(); }} />

      <section className="mt-4 space-y-2 border-t pt-4 text-sm">
        <button className={secondary} onClick={() => setGuide(true)}>Instrukcja krok po kroku</button>
        {guide && <SetupGuide onClose={() => setGuide(false)} />}
        {props.onUpdate ? (
          <button onClick={props.onUpdate} disabled={props.updating} aria-busy={props.updating} className={primary}>
            {props.updating ? <><Spinner />Instaluję aktualizację…</> : "Zainstaluj aktualizację"}
          </button>
        ) : (
          <button
            className={secondary}
            disabled={checking}
            aria-busy={checking}
            onClick={() => {
              const u = (window as unknown as { __bosUpdate?: { run: () => Promise<void> } }).__bosUpdate;
              if (!u) return window.location.reload();
              setChecking(true);
              void u.run().finally(() => setChecking(false));
            }}
          >
            {checking ? <><Spinner />Sprawdzam…</> : "Sprawdź aktualizacje"}
          </button>
        )}
        {props.onBack && <button onClick={props.onBack} className={secondary}>‹ Cofnij do wyboru: online / lokalnie</button>}
        {props.installed ? (
          <p className="text-xs text-muted-foreground">Aplikacja jest zainstalowana na tym urządzeniu.</p>
        ) : props.install ? (
          <button onClick={props.install} className={secondary}>Zainstaluj aplikację</button>
        ) : (
          <p className="text-xs text-muted-foreground">Instalacja: iPhone/iPad — Safari „Udostępnij → Do ekranu początkowego”; komputer — ikona instalacji w Chrome/Edge.</p>
        )}
      </section>
      {error && <p role="alert" className="mt-3 rounded-md bg-muted p-2 text-xs">{error}</p>}
      {busy && <p className="mt-2 text-xs text-muted-foreground">Trwa przetwarzanie…</p>}
    </div>
  );
}
