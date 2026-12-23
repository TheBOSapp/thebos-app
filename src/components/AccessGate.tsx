import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  biometricAvailable,
  biometricUnlock,
  checkSecret,
  disableBiometric,
  enableBiometric,
  hasLock,
  LOCK_OPTIONS,
  lockConfig,
  lockWait,
  onLockChange,
  removeLock,
  ROLE_LABEL,
  secretRule,
  setLockMinutes,
  setSecret,
  slotId,
  validSecret,
  type AccessRole,
  type SecretKind,
} from "@/lib/appLock";
import { autoOnline, setAutoOnline } from "@/lib/useCloudSession";
import type { AccessInfo } from "@/lib/useAccessGate";
import { focus, link, press, primary, secondary, useAction } from "@/components/MicrosoftAuthScreens";

/** The PIN or password that unlocks the app on this device, for the Microsoft account and one role. See src/lib/appLock.ts. */

export function PinPad(props: { value: string; onChange: (value: string) => void; max: number; min?: number; onSubmit?: () => void; submitLabel?: string; disabled?: boolean; left?: ReactNode }) {
  const { value, onChange, max } = props;
  const box = useRef<HTMLDivElement>(null);
  const add = (digit: string) => !props.disabled && value.length < max && onChange(value + digit);
  const del = () => !props.disabled && onChange(value.slice(0, -1));
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const active = document.activeElement;
      if (active && active !== document.body && !box.current?.contains(active)) return;
      if (/^\d$/.test(e.key)) add(e.key);
      else if (e.key === "Backspace") del();
      else if (e.key === "Enter") props.onSubmit?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  const slots = Math.max(props.min ?? 4, Math.min(max, value.length));
  const key = `min-h-16 rounded-2xl border bg-card text-2xl font-semibold hover:bg-muted disabled:opacity-40 ${focus} ${press}`;
  return (
    <div ref={box} className="w-full space-y-4">
      <div className="flex justify-center gap-3" aria-label={`Wpisano cyfr: ${value.length}`} role="img">
        {Array.from({ length: slots }, (_, i) => (
          <span key={i} className={`h-4 w-4 rounded-full border-2 border-foreground ${i < value.length ? "bg-foreground" : ""}`} />
        ))}
      </div>
      <div className="mx-auto grid max-w-[16rem] grid-cols-3 gap-3">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <button key={d} type="button" className={key} onClick={() => add(d)} disabled={props.disabled} aria-label={`Cyfra ${d}`}>{d}</button>
        ))}
        <div className="flex items-center justify-center">{props.left}</div>
        <button type="button" className={key} onClick={() => add("0")} disabled={props.disabled} aria-label="Cyfra 0">0</button>
        <button type="button" className={key} onClick={del} disabled={props.disabled || !value} aria-label="Usuń ostatnią cyfrę">⌫</button>
      </div>
      {props.onSubmit && props.submitLabel && (
        <button type="button" className={primary} onClick={props.onSubmit} disabled={props.disabled || value.length < (props.min ?? 4)}>{props.submitLabel}</button>
      )}
    </div>
  );
}

const field = `min-h-12 w-full rounded-xl border bg-background px-3 text-base ${focus}`;

/** A password field with a "show" switch (a phone keyboard makes typing a long password error-prone). */
function PasswordField(props: { value: string; onChange: (value: string) => void; label: string; autoComplete: "current-password" | "new-password"; onEnter?: () => void; disabled?: boolean }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="w-full space-y-1 text-left">
      <label className="block text-sm font-medium">
        {props.label}
        <input
          type={shown ? "text" : "password"}
          className={`${field} mt-1`}
          value={props.value}
          autoComplete={props.autoComplete}
          disabled={props.disabled}
          onChange={(e) => props.onChange(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && props.onEnter?.()}
        />
      </label>
      <label className="flex min-h-11 items-center gap-2 text-xs text-muted-foreground">
        <input type="checkbox" className="h-5 w-5" checked={shown} onChange={(e) => setShown(e.target.checked)} />
        Pokaż hasło
      </label>
    </div>
  );
}

/**
 * Asks for the current secret of a slot (PIN pad or password field) and calls onOk when it is right.
 * Wrong tries are counted per slot; after five the slot waits (src/lib/appLock.ts).
 */
function SecretEntry(props: { slot: string; onOk: () => void; tryBiometric?: boolean; submitLabel?: string }) {
  const config = lockConfig(props.slot);
  const kind: SecretKind = config?.kind ?? "pin";
  const len = config?.len ?? 4;
  const [value, setValue] = useState("");
  const [message, setMessage] = useState("");
  const [wait, setWait] = useState(() => lockWait(props.slot));
  const [busy, setBusy] = useState(false);
  const triedBio = useRef(false);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setInterval(() => setWait(lockWait(props.slot)), 1000);
    return () => clearInterval(timer);
  }, [wait > 0, props.slot]);

  useEffect(() => {
    if (!props.tryBiometric || triedBio.current || !config?.cred) return;
    triedBio.current = true;
    void biometricUnlock(props.slot).then((ok) => ok && props.onOk());
  }, []);

  async function submit(secret: string) {
    if (busy) return;
    setBusy(true);
    try {
      const result = await checkSecret(props.slot, secret);
      if (result.ok) return props.onOk();
      setValue("");
      setWait(result.wait);
      setMessage(result.wait > 0 ? "Zbyt wiele prób. Poczekaj chwilę." : `${kind === "pin" ? "Nieprawidłowy PIN" : "Nieprawidłowe hasło"}. Pozostało prób: ${result.left}.`);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (kind === "pin" && value.length === len && wait <= 0) void submit(value);
  }, [value]);

  const bio = config?.cred ? (
    <button
      type="button"
      aria-label="Odblokuj odciskiem palca lub twarzą"
      className={`min-h-16 w-full rounded-2xl border bg-card text-sm font-medium ${focus} ${press}`}
      onClick={() => void biometricUnlock(props.slot).then((ok) => ok && props.onOk())}
    >
      Odcisk / twarz
    </button>
  ) : undefined;

  return (
    <div className="w-full space-y-3">
      {kind === "pin" ? (
        <PinPad value={value} onChange={(v) => { setValue(v); setMessage(""); }} max={len} min={len} disabled={wait > 0 || busy} left={bio} />
      ) : (
        <>
          <PasswordField value={value} onChange={(v) => { setValue(v); setMessage(""); }} label="Hasło" autoComplete="current-password" onEnter={() => value && void submit(value)} disabled={wait > 0} />
          <button type="button" className={primary} disabled={wait > 0 || busy || !value} onClick={() => void submit(value)}>{props.submitLabel ?? "Odblokuj"}</button>
          {bio && <div className="mx-auto max-w-[16rem]">{bio}</div>}
        </>
      )}
      <p role="status" aria-live="polite" className="min-h-5 text-center text-sm text-destructive">
        {wait > 0 ? `Spróbuj za ${wait} s.` : message}
      </p>
    </div>
  );
}

/** Choosing a PIN or a password for a slot: typed twice, then (if the device can) a fingerprint or face. */
export function SecretSetup(props: { slot: string; onDone: () => void; onCancel?: () => void; intro?: ReactNode }) {
  const [kind, setKind] = useState<SecretKind>(lockConfig(props.slot)?.kind ?? "pin");
  const [first, setFirst] = useState("");
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [stage, setStage] = useState<"secret" | "bio">("secret");
  const [busy, setBusy] = useState(false);
  const noun = kind === "pin" ? "PIN" : "hasło";

  function pick(next: SecretKind) {
    setKind(next);
    setFirst("");
    setValue("");
    setError("");
  }

  async function next() {
    if (!validSecret(kind, value)) return setError(secretRule(kind));
    if (!first) {
      setFirst(value);
      setValue("");
      return setError("");
    }
    if (value !== first) {
      setFirst("");
      setValue("");
      return setError(kind === "pin" ? "Wpisane PIN-y różnią się. Wpisz je jeszcze raz." : "Wpisane hasła różnią się. Wpisz je jeszcze raz.");
    }
    setBusy(true);
    try {
      await setSecret(props.slot, value, kind);
      if (await biometricAvailable()) setStage("bio");
      else props.onDone();
    } catch (reason) {
      setFirst("");
      setValue("");
      setError(reason instanceof Error ? reason.message : `Nie udało się ustawić: ${noun}.`);
    } finally {
      setBusy(false);
    }
  }

  if (stage === "bio") {
    return (
      <div className="w-full space-y-3 text-center" role="group" aria-label="Odcisk palca lub twarz">
        <p className="font-medium">{kind === "pin" ? "PIN ustawiony." : "Hasło ustawione."}</p>
        <p className="text-sm text-muted-foreground">Chcesz odblokowywać aplikację także odciskiem palca lub twarzą?</p>
        <button
          className={primary}
          disabled={busy}
          onClick={() => {
            setBusy(true);
            void enableBiometric(props.slot).finally(() => props.onDone());
          }}
        >
          Tak, włącz
        </button>
        <button className={link} onClick={props.onDone}>Nie, tylko {noun === "PIN" ? "PIN" : "hasło"}</button>
      </div>
    );
  }
  return (
    <div className="w-full space-y-3" role="group" aria-label={`Ustawianie: ${noun}`}>
      {props.intro}
      <div role="radiogroup" aria-label="Czym odblokowywać" className="grid grid-cols-2 gap-2">
        {([["pin", "PIN (cyfry)"], ["pass", "Hasło"]] as const).map(([id, name]) => (
          <button key={id} type="button" role="radio" aria-checked={kind === id} onClick={() => pick(id)} className={`min-h-11 rounded-xl border px-3 text-sm font-medium ${kind === id ? "border-primary ring-2 ring-primary" : ""} ${focus} ${press}`}>
            {name}
          </button>
        ))}
      </div>
      <p className="text-center font-medium">{first ? (kind === "pin" ? "Wpisz PIN jeszcze raz" : "Wpisz hasło jeszcze raz") : kind === "pin" ? "Ustal PIN (4–8 cyfr)" : "Ustal hasło (co najmniej 6 znaków)"}</p>
      {kind === "pin" ? (
        <PinPad value={value} onChange={(v) => { setValue(v); setError(""); }} max={8} onSubmit={() => void next()} submitLabel={first ? "Zatwierdź PIN" : "Dalej"} disabled={busy} />
      ) : (
        <>
          <PasswordField value={value} onChange={(v) => { setValue(v); setError(""); }} label={first ? "Powtórz hasło" : "Nowe hasło"} autoComplete="new-password" onEnter={() => void next()} disabled={busy} />
          <button type="button" className={primary} onClick={() => void next()} disabled={busy || !value}>{first ? "Zatwierdź hasło" : "Dalej"}</button>
        </>
      )}
      {error && <p role="alert" className="text-center text-sm text-destructive">{error}</p>}
      {props.onCancel && <button className={`${link} w-full`} onClick={props.onCancel}>Anuluj</button>}
    </div>
  );
}

/** Asks for the current secret before something that weakens or changes the lock. */
function ConfirmSecret(props: { slot: string; onOk: () => void; onCancel: () => void }) {
  const kind = lockConfig(props.slot)?.kind ?? "pin";
  return (
    <div className="space-y-2" role="group" aria-label="Potwierdź obecny PIN lub hasło">
      <p className="text-center text-sm font-medium">{kind === "pin" ? "Wpisz obecny PIN" : "Wpisz obecne hasło"}</p>
      <SecretEntry slot={props.slot} onOk={props.onOk} />
      <button className={`${link} w-full`} onClick={props.onCancel}>Anuluj</button>
    </div>
  );
}

function Frame({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={label} className="fixed inset-0 z-[100] overflow-y-auto bg-background text-foreground">
      <div className="mx-auto flex min-h-full max-w-sm flex-col items-center justify-center gap-5 px-6 py-8 text-center">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcSet={`${import.meta.env.BASE_URL}icons/logo-dark.png`} />
          <img src={`${import.meta.env.BASE_URL}icons/logo-light.png`} alt="" width={64} height={64} />
        </picture>
        {children}
      </div>
    </div>
  );
}

/** With two roles (two secrets), rewriting other people's changes asks for the administrator's PIN or password once more. */
export function AdminConfirm(props: { slot: string; onOk: () => void; onCancel: () => void }) {
  return (
    <Frame label="Potwierdź jako administrator">
      <div>
        <h1 className="text-xl font-semibold">Potwierdź jako administrator</h1>
        <p className="mt-2 text-sm text-muted-foreground">Cofnięcie zmian wymaga PIN-u lub hasła administratora.</p>
      </div>
      <SecretEntry slot={props.slot} onOk={props.onOk} submitLabel="Potwierdź" />
      <button className={link} onClick={props.onCancel}>Anuluj</button>
    </Frame>
  );
}

/** "Nie pamiętam": a real Microsoft sign-in proves who the person is, then the secrets of this account on this device go. */
function Forgot(props: { accountName: string; both: boolean; onForgot: () => Promise<void>; onWipeLocal: () => Promise<void> }) {
  const [help, setHelp] = useState(false);
  const { busy, error, run } = useAction();
  return (
    <>
      <button className={link} onClick={() => setHelp((h) => !h)} aria-expanded={help}>Nie pamiętam PIN-u ani hasła</button>
      {help && (
        <div className="w-full space-y-3 rounded-xl border p-3 text-left text-sm">
          {props.accountName ? (
            <>
              <p>
                Zaloguj się ponownie hasłem Microsoft. {props.both ? "PIN-y i hasła obu ról na tym urządzeniu zostaną usunięte, a potem ustawisz nowe." : "PIN lub hasło zostanie usunięte, a potem ustawisz nowe."} Dane z firmy i niewysłane zmiany zostają.
              </p>
              <button className={primary} disabled={busy} onClick={() => void run(props.onForgot)}>Zaloguj hasłem Microsoft</button>
            </>
          ) : (
            <>
              <p>Bez konta Microsoft blokadę można skasować tylko razem z danymi zapisanymi na tym telefonie.</p>
              <button
                className={`${secondary} border-destructive text-destructive`}
                disabled={busy}
                onClick={() => {
                  if (window.confirm("Usunąć blokadę i wszystkie dane z tego telefonu? Tego nie da się cofnąć.")) void run(props.onWipeLocal);
                }}
              >
                Usuń blokadę i dane z telefonu
              </button>
            </>
          )}
          {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
        </div>
      )}
    </>
  );
}

/** Covers the app until the optional lock of work done only on this device is opened. */
export function LocalLockScreen(props: { slot: string; onUnlock: () => void; onWipeLocal: () => Promise<void> }) {
  return (
    <Frame label="Aplikacja jest zablokowana">
      <h1 className="text-xl font-semibold">Odblokuj aplikację</h1>
      <SecretEntry slot={props.slot} onOk={props.onUnlock} tryBiometric />
      <Forgot accountName="" both={false} onForgot={async () => {}} onWipeLocal={props.onWipeLocal} />
    </Frame>
  );
}

/**
 * The only way into the app when signed in: the Microsoft account says who the person is, this says which role they open
 * and proves they hold the device. A person with two roles picks one and has a separate PIN or password for each.
 */
export function AccessGate(props: {
  access: AccessInfo;
  /** The role that was open before (preselected; also what "Wróć" returns to). */
  preferred: AccessRole | null;
  switching: boolean;
  accountName: string;
  onUnlock: (role: AccessRole) => void;
  onCancelSwitch: () => void;
  onForgot: () => Promise<void>;
  onWipeLocal: () => Promise<void>;
}) {
  const { access } = props;
  const [chosen, setChosen] = useState<AccessRole | null>(() => (props.switching ? null : (access.modes.find((m) => m.id === props.preferred)?.id ?? (access.modes.length === 1 ? access.modes[0]!.id : null))));
  useEffect(() => {
    if (props.switching) setChosen(null);
  }, [props.switching]);
  const [, refresh] = useState(0);
  useEffect(() => onLockChange(() => refresh((n) => n + 1)), []);
  const mode = access.modes.find((m) => m.id === chosen);
  const slot = chosen ? slotId(access.email, chosen) : "";

  if (!mode) {
    return (
      <Frame label="Wybierz rolę">
        <div>
          <h1 className="text-xl font-semibold">Jak wchodzisz?</h1>
          <p className="mt-1 break-all text-xs text-muted-foreground">{access.email}</p>
          <p className="mt-2 text-sm text-muted-foreground">Masz w tej firmie dwie role. Każda ma własny PIN lub hasło.</p>
        </div>
        <div className="w-full space-y-2">
          {access.modes.map((m) => (
            <button key={m.id} className={secondary} onClick={() => setChosen(m.id)}>
              <span className="block">{ROLE_LABEL[m.id]}</span>
              <span className="block text-xs font-normal text-muted-foreground">{m.label}</span>
            </button>
          ))}
        </div>
        {props.switching && props.preferred && <button className={link} onClick={props.onCancelSwitch}>Wróć jako {ROLE_LABEL[props.preferred].toLowerCase()}</button>}
      </Frame>
    );
  }

  const has = hasLock(slot);
  return (
    <Frame label={has ? "Aplikacja jest zablokowana" : "Ustaw PIN lub hasło"}>
      <div>
        <h1 className="text-xl font-semibold">{has ? "Odblokuj aplikację" : "Ustaw PIN lub hasło"}</h1>
        <p className="mt-1 break-all text-xs text-muted-foreground">{access.email}</p>
        <p className="mt-1 text-sm font-medium">{ROLE_LABEL[mode.id]}{access.company ? `, ${access.company}` : ""}</p>
      </div>
      {has ? (
        <SecretEntry slot={slot} onOk={() => props.onUnlock(mode.id)} tryBiometric />
      ) : (
        <SecretSetup
          slot={slot}
          onDone={() => props.onUnlock(mode.id)}
          intro={
            <p className="rounded-xl border bg-muted p-3 text-left text-sm">
              Konto Microsoft potwierdza Twoją tożsamość. PIN lub hasło odblokowuje aplikację tylko na tym urządzeniu{access.dual ? `, w roli: ${ROLE_LABEL[mode.id].toLowerCase()}. Dla drugiej roli ustaw inny PIN lub hasło.` : "."}
            </p>
          }
        />
      )}
      {access.dual && has && <button className={link} onClick={() => setChosen(null)}>Zmień rolę</button>}
      {has && <Forgot accountName={props.accountName} both={access.dual} onForgot={props.onForgot} onWipeLocal={props.onWipeLocal} />}
    </Frame>
  );
}

/** PIN or password, fingerprint / face and "remember me", in the account panel. */
export function LockSettings(props: { slot: string | null; roleLabel?: string | undefined; signedIn: boolean; onLockNow: () => void }) {
  const [, refresh] = useState(0);
  useEffect(() => onLockChange(() => refresh((n) => n + 1)), []);
  const slot = props.slot;
  const config = slot ? lockConfig(slot) : null;
  const [mode, setMode] = useState<"idle" | "set" | "change" | "remove">("idle");
  const [bio, setBio] = useState(false);
  const [auto, setAuto] = useState(autoOnline);
  const [note, setNote] = useState("");
  useEffect(() => {
    void biometricAvailable().then(setBio);
  }, []);
  const noun = config?.kind === "pass" ? "hasło" : "PIN";
  // Signed in, the lock is part of the way in and cannot be switched off; only without an account it is optional.
  const required = props.signedIn;

  return (
    <section className="mt-4 space-y-3 border-t pt-4 text-sm" aria-label="Blokada aplikacji">
      <h3 className="font-semibold">Blokada aplikacji (PIN lub hasło){props.roleLabel ? `: ${props.roleLabel}` : ""}</h3>
      {!slot ? (
        <p className="text-xs text-muted-foreground">Odblokuj aplikację, żeby zmienić jej blokadę.</p>
      ) : mode === "set" ? (
        <SecretSetup slot={slot} onDone={() => setMode("idle")} onCancel={() => setMode("idle")} />
      ) : mode === "change" ? (
        <ConfirmSecret slot={slot} onOk={() => setMode("set")} onCancel={() => setMode("idle")} />
      ) : mode === "remove" ? (
        <ConfirmSecret slot={slot} onOk={() => { removeLock(slot); setMode("idle"); }} onCancel={() => setMode("idle")} />
      ) : !config ? (
        <>
          <p className="text-xs text-muted-foreground">Ustaw PIN lub hasło, żeby nikt nie otworzył The BOS na odblokowanym telefonie.</p>
          <button className={primary} onClick={() => setMode("set")}>Ustaw PIN lub hasło</button>
        </>
      ) : (
        <>
          <p className="text-xs text-muted-foreground">
            {config.kind === "pass" ? "Hasło jest włączone" : `PIN jest włączony (${config.len} cyfr)`}
            {config.cred ? ", odcisk palca lub twarz też" : ""}.
          </p>
          <label className="block text-xs text-muted-foreground">
            Zablokuj aplikację
            <select className="mt-1 min-h-11 w-full rounded-xl border bg-background px-3 text-sm text-foreground" value={config.minutes} onChange={(e) => setLockMinutes(slot, Number(e.target.value))}>
              {LOCK_OPTIONS.map((o) => <option key={o.minutes} value={o.minutes}>{o.label}</option>)}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button className={secondary} onClick={props.onLockNow}>Zablokuj teraz</button>
            <button className={secondary} onClick={() => setMode("change")}>Zmień {noun}</button>
          </div>
          {bio && (
            config.cred ? (
              <button className={secondary} onClick={() => { disableBiometric(slot); setNote("Wyłączono odcisk palca i twarz."); }}>Wyłącz odcisk palca / twarz</button>
            ) : (
              <button className={secondary} onClick={() => void enableBiometric(slot).then((ok) => setNote(ok ? "Włączono odblokowywanie odciskiem palca lub twarzą." : `Nie udało się włączyć. ${noun === "PIN" ? "PIN" : "Hasło"} nadal działa.`))}>
                Włącz odcisk palca / twarz
              </button>
            )
          )}
          {!required && <button className={`${secondary} border-destructive text-destructive`} onClick={() => setMode("remove")}>Wyłącz blokadę</button>}
        </>
      )}
      {props.signedIn && (
        <label className="flex items-start gap-3 rounded-xl border p-3 text-xs">
          <input
            type="checkbox"
            className="mt-0.5 h-5 w-5"
            checked={auto}
            onChange={(e) => {
              setAutoOnline(e.target.checked);
              setAuto(e.target.checked);
            }}
          />
          <span>
            <b className="text-sm">Pamiętaj mnie na tym telefonie</b>
            <span className="block text-muted-foreground">Aplikacja otwiera się od razu online, bez pytania „online czy lokalnie”. PIN lub hasło i tak są potrzebne.</span>
          </span>
        </label>
      )}
      <p className="text-xs text-muted-foreground">PIN lub hasło zasłania ekran, ale nie szyfruje danych zapisanych w przeglądarce. Włącz też blokadę ekranu w telefonie (PIN lub odcisk palca).</p>
      {note && <p role="status" className="text-xs">{note}</p>}
    </section>
  );
}
