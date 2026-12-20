import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  biometricAvailable,
  biometricUnlock,
  checkPin,
  disableBiometric,
  enableBiometric,
  LOCK_OPTIONS,
  lockConfig,
  lockWait,
  onLockChange,
  removeLock,
  setLockMinutes,
  setPin,
  validPin,
} from "@/lib/appLock";
import { autoOnline, setAutoOnline } from "@/lib/useCloudSession";
import { appUrl, isForOtherAccount, readInvite, rememberInvite, titleOf, titleProblem, type ParsedInvite, type TitleChoice } from "@/lib/cloudCore";
import { adminConsentUrl, consentMessage, readConsentReturn, type ConsentReturn } from "@/lib/consent";
import { GraphError, SignInRequiredError } from "@/lib/microsoft";
import { copyText, shareText } from "@/lib/share";
import { alert, BackButton, focus, link, press, primary, secondary, Screen, Spinner, useAction } from "@/components/MicrosoftAuthScreens";
import { TitlePicker } from "@/components/TitlePicker";

const big = `w-full min-h-14 rounded-2xl bg-primary px-4 py-4 text-lg font-semibold text-primary-foreground shadow-sm hover:opacity-90 disabled:opacity-50 ${focus} ${press}`;

function parse(code: string): ParsedInvite | null {
  try {
    return readInvite(code);
  } catch {
    return null;
  }
}

// ---- 1. the invitation, before anyone is signed in ----

export function InviteWelcomeScreen(props: { code: string; onLogin: (hint?: string) => Promise<void>; onSkip: () => void; error?: string | undefined }) {
  const { busy, error, run } = useAction();
  const invite = useMemo(() => parse(props.code), [props.code]);
  return (
    <Screen>
      <BackButton onClick={props.onSkip} />
      {invite ? (
        <>
          <div>
            <p className="text-sm text-muted-foreground">Zaproszenie do firmy</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight">{invite.organization.name}</h1>
            {invite.by && <p className="mt-2 text-sm text-muted-foreground">od: {invite.by}</p>}
            {invite.person && (
              <p className="mt-2 text-sm">Dla: <b>{invite.person.name}</b>{invite.person.role ? `, ${invite.person.role}` : ""}</p>
            )}
          </div>
          {invite.hint ? (
            <p className={alert}>
              Zaloguj się adresem <b className="break-all">{invite.hint}</b>. Zaproszenie jest dla tego adresu.
            </p>
          ) : (
            <p className={alert}>Zaloguj się swoim adresem firmowym (tym, na który przychodzą Twoje służbowe maile).</p>
          )}
          <button className={big} onClick={() => void run(() => props.onLogin(invite.hint || undefined))} disabled={busy}>
            {busy ? <><Spinner />Otwieram logowanie…</> : "Zaloguj firmowym adresem"}
          </button>
          <p className="-mt-2 text-xs text-muted-foreground">Hasło wpisujesz na stronie Microsoft, a nie w tej aplikacji.</p>
          {invite.hint && (
            <button className={link} onClick={() => void run(() => props.onLogin())} disabled={busy}>
              Mam inny adres
            </button>
          )}
        </>
      ) : (
        <>
          <h1 className="text-2xl font-semibold">Zaproszenie jest uszkodzone</h1>
          <p className={alert}>Link został przycięty albo skopiowany tylko częściowo. Poproś o nowy link.</p>
        </>
      )}
      {(error || props.error) && <p role="alert" className={alert}>{error || props.error}</p>}
    </Screen>
  );
}

// ---- 2. joining, after the sign-in ----

export function JoinInviteScreen(props: {
  code: string;
  accountName: string;
  onJoin: (code: string, title?: string) => Promise<string>;
  onSignInAgain: (scopes: string[]) => Promise<void>;
  /** An invitation written for one e-mail, opened while signed in as somebody else: sign in with the right address. */
  onOtherAccount: (email: string) => Promise<void>;
  /** `remember`: start straight in online mode next time. */
  onDone: (remember: boolean) => void;
  onLater: () => void;
}) {
  const invite = useMemo(() => parse(props.code), [props.code]);
  const [step, setStep] = useState<"ask" | "working" | "done" | "denied" | "consent" | "error">("ask");
  const [text, setText] = useState("");
  const [scopes, setScopes] = useState<string[]>([]);
  const [remember, setRemember] = useState(true);
  const [pin, setPinStage] = useState(false);
  const [copied, setCopied] = useState("");
  const [title, setTitle] = useState<TitleChoice>({ kind: "pozniej" });
  const [titleErr, setTitleErr] = useState("");

  async function join() {
    const problem = titleProblem(title);
    if (problem) return setTitleErr(problem);
    setStep("working");
    try {
      await props.onJoin(props.code, titleOf(title));
      setStep("done");
    } catch (error) {
      if (error instanceof SignInRequiredError) {
        setScopes(error.scopes);
        setStep("consent");
      } else if (error instanceof GraphError && (error.status === 403 || error.status === 404)) setStep("denied");
      else {
        setText(error instanceof Error ? error.message : "Nie udało się dołączyć.");
        setStep("error");
      }
    }
  }

  if (!invite) {
    return (
      <Screen>
        <h1 className="text-2xl font-semibold">Zaproszenie jest uszkodzone</h1>
        <p className={alert}>Poproś o nowy link do zaproszenia.</p>
        <button className={primary} onClick={props.onLater}>Zamknij</button>
      </Screen>
    );
  }
  const { organization } = invite;
  const mismatch = isForOtherAccount(invite, props.accountName);
  const request = `Dzień dobry! Dołączam do firmy „${organization.name}” w aplikacji The BOS, ale nie widzę folderu firmy. Czy możesz udostępnić folder firmy w OneDrive/SharePoint adresowi ${props.accountName} z prawem edycji? Dziękuję!`;

  return (
    <Screen>
      {step === "ask" && (
        <>
          <div>
            <p className="text-sm text-muted-foreground">Dołączasz do firmy</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight">{organization.name}</h1>
            {invite.by && <p className="mt-2 text-sm text-muted-foreground">Zaprasza: {invite.by}</p>}
          </div>
          {invite.person && (
            <p className={alert}>
              Zaproszenie dla: <b>{invite.person.name}</b>{invite.person.role ? `, ${invite.person.role}` : ""}
            </p>
          )}
          <p className="break-all text-sm">Zalogowano jako <b>{props.accountName}</b></p>
          {organization.mode === "server" && organization.serverUrl && (
            <p className={alert}>Dane tej firmy są na serwerze <b>{new URL(organization.serverUrl).host}</b>.</p>
          )}
          {mismatch ? (
            <>
              <p role="alert" className={alert}>
                To zaproszenie jest tylko dla adresu <b className="break-all">{invite.hint}</b>, a jesteś zalogowany jako inny. Nie możesz dołączyć z tego konta.
              </p>
              <button className={big} onClick={() => void props.onOtherAccount(invite.hint)}>Zaloguj się adresem {invite.hint}</button>
              <button className={link} onClick={props.onLater}>Cofnij</button>
            </>
          ) : (
            <>
              {!invite.person && (
                <details className="w-full rounded-xl border bg-card p-3 text-left text-sm">
                  <summary className={`min-h-11 cursor-pointer py-2 font-medium ${focus}`}>Twój tytuł w firmie (nieobowiązkowo)</summary>
                  <div className="mt-2">
                    <TitlePicker value={title} onChange={(c) => { setTitle(c); setTitleErr(""); }} />
                  </div>
                </details>
              )}
              {titleErr && <p role="alert" className={alert}>{titleErr}</p>}
              <button className={big} onClick={() => void join()}>Dołącz do firmy</button>
              <p className="-mt-2 text-xs text-muted-foreground">Dołączaj tylko do firm, które znasz.</p>
              <button className={link} onClick={props.onLater}>Nie teraz</button>
            </>
          )}
        </>
      )}
      {step === "working" && (
        <div role="status" className="py-6">
          <Spinner />Łączę z folderem firmy…
        </div>
      )}
      {step === "consent" && (
        <>
          <h1 className="text-2xl font-semibold">Jeszcze jedna zgoda</h1>
          <p className={alert}>Microsoft zapyta, czy aplikacja może korzystać z plików firmy. Stuknij „Przejdź dalej”, a potem „Zaakceptuj”.</p>
          <button className={big} onClick={() => void props.onSignInAgain(scopes)}>Przejdź dalej</button>
        </>
      )}
      {step === "denied" && (
        <>
          <h1 className="text-2xl font-semibold">Brak dostępu do folderu firmy</h1>
          <p className={alert}>
            Nie jest to Twój błąd: osoba, która Cię zaprosiła, musi jeszcze udostępnić folder firmy adresowi <b className="break-all">{props.accountName}</b> (z prawem edycji).
          </p>
          <button
            className={secondary}
            onClick={() => void shareText("Dostęp do folderu firmy", request).then((r) => setCopied(r === "copied" ? "Skopiowano prośbę. Wklej ją w wiadomości." : r === "failed" ? "Nie udało się skopiować." : ""))}
          >
            Wyślij prośbę o dostęp
          </button>
          {copied && <p role="status" className="text-xs text-muted-foreground">{copied}</p>}
          <button className={big} onClick={() => void join()}>Spróbuj ponownie</button>
          <button className={link} onClick={props.onLater}>Zamknij</button>
        </>
      )}
      {step === "error" && (
        <>
          <h1 className="text-2xl font-semibold">Nie udało się dołączyć</h1>
          <p role="alert" className={alert}>{text}</p>
          <button className={big} onClick={() => void join()}>Spróbuj ponownie</button>
          <button className={link} onClick={props.onLater}>Zamknij</button>
        </>
      )}
      {step === "done" && (
        <>
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">Gotowe!</h1>
            <p className="mt-2 text-sm text-muted-foreground">Jesteś w firmie „{organization.name}”.</p>
          </div>
          {!pin && !lockConfig() && (
            <button className={secondary} onClick={() => setPinStage(true)}>Ustaw PIN do aplikacji (zalecane)</button>
          )}
          {pin && <PinSetup onDone={() => setPinStage(false)} onCancel={() => setPinStage(false)} />}
          {!pin && (
            <>
              <label className="flex w-full items-start gap-3 rounded-xl border p-3 text-left text-sm">
                <input type="checkbox" className="mt-0.5 h-5 w-5" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                <span>
                  Pamiętaj mnie na tym telefonie
                  <span className="block text-xs text-muted-foreground">Aplikacja otworzy się od razu, bez pytania „online czy lokalnie”. Zalecamy PIN.</span>
                </span>
              </label>
              <button className={big} onClick={() => props.onDone(remember)}>Zacznij pracę</button>
            </>
          )}
        </>
      )}
    </Screen>
  );
}

// ---- 3. "Mam zaproszenie do firmy": a full screen of its own (an installed iPhone app does not share storage with Safari, so the link is pasted) ----

/**
 * Only joining an existing company is possible here: there is no way to create a new organization from this screen,
 * and none is offered after it either while the invitation is waiting (the session blocks it).
 */
export function InviteEntryScreen(props: { onBack: () => void }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  function use() {
    try {
      rememberInvite(value);
      window.location.reload(); // the invitation is picked up exactly like one opened from a link
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Nie rozpoznano zaproszenia.");
    }
  }
  async function paste() {
    try {
      setValue(await navigator.clipboard.readText());
      setError("");
    } catch {
      setError("Nie mogę odczytać schowka. Przytrzymaj pole poniżej i wybierz „Wklej”.");
    }
  }
  return (
    <Screen>
      <BackButton onClick={props.onBack} />
      <div className="w-full">
        <h1 className="text-2xl font-semibold tracking-tight">Mam zaproszenie do firmy</h1>
        <p className="mt-2 text-sm text-muted-foreground">Wklej link albo kod, który dostałeś od swojej firmy. Zaproszenie służy tylko do dołączenia do firmy, która już działa.</p>
      </div>
      <textarea
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setError("");
        }}
        aria-label="Zaproszenie do firmy"
        placeholder="Wklej tu link lub kod zaproszenia"
        className={`min-h-28 w-full rounded-xl border bg-background p-3 text-sm ${focus}`}
      />
      <div className="flex w-full gap-2">
        <button className={secondary} onClick={() => void paste()}>Wklej ze schowka</button>
        <button className={primary} onClick={use} disabled={!value.trim()}>Dalej</button>
      </div>
      {error && <p role="alert" className={alert}>{error}</p>}
      <p className="text-xs text-muted-foreground">Nie masz zaproszenia? Wróć i wybierz pracę online albo lokalnie.</p>
    </Screen>
  );
}

// ---- 4. the administrator has to approve the app first ----

export function ConsentNeededScreen(props: { onBack: () => void }) {
  const [note, setNote] = useState("");
  const links = { onedrive: adminConsentUrl(), sharepoint: adminConsentUrl({ sharePoint: true }) };
  const text = consentMessage(links);
  return (
    <Screen>
      <BackButton onClick={props.onBack} />
      <h1 className="text-2xl font-semibold">Firma musi jednorazowo zatwierdzić aplikację</h1>
      <p className={alert}>
        Logowanie zatrzymało się, bo administrator Microsoft 365 w Twojej firmie musi raz zatwierdzić The BOS. To nie jest Twój błąd i nic się nie zepsuło.
      </p>
      <ol className="w-full list-decimal space-y-2 pl-5 text-left text-sm">
        <li>Wyślij administratorowi (informatykowi) gotową wiadomość z linkiem.</li>
        <li>Gdy odpisze, że zatwierdził, wróć tu i zaloguj się ponownie.</li>
      </ol>
      <button
        className={big}
        onClick={() => void shareText("Zgoda dla aplikacji The BOS", text).then((r) => setNote(r === "copied" ? "Skopiowano wiadomość. Wklej ją w mailu lub komunikatorze." : r === "failed" ? "Nie udało się skopiować wiadomości." : ""))}
      >
        Wyślij wiadomość do informatyka
      </button>
      {note && <p role="status" className="text-xs text-muted-foreground">{note}</p>}
      <button className={secondary} onClick={() => window.location.reload()}>Zaloguj się ponownie</button>
    </Screen>
  );
}

export function ConsentDoneScreen({ result }: { result: ConsentReturn }) {
  return (
    <Screen>
      {result.ok ? (
        <>
          <h1 className="text-2xl font-semibold">Zgoda została zatwierdzona</h1>
          <p className={alert}>Dziękujemy. Pracownicy tej firmy mogą się teraz logować do The BOS bez dodatkowych pytań.</p>
        </>
      ) : (
        <>
          <h1 className="text-2xl font-semibold">Zgoda nie została zatwierdzona</h1>
          <p role="alert" className={alert}>{result.error}</p>
        </>
      )}
      <a className={`${primary} flex items-center justify-center`} href={appUrl()}>Otwórz aplikację</a>
    </Screen>
  );
}

/** The administrator comes back from Microsoft to the app's address with the answer in the address. */
export function ConsentReturnGate({ children }: { children: ReactNode }) {
  const [result] = useState(() => readConsentReturn());
  return result ? <ConsentDoneScreen result={result} /> : <>{children}</>;
}

// ---- 5. PIN ----

function PinPad(props: { value: string; onChange: (value: string) => void; max: number; min?: number; onSubmit?: () => void; submitLabel?: string; disabled?: boolean; left?: ReactNode }) {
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

/** Choosing a PIN: typed twice, then (if the phone can) a fingerprint or face. */
export function PinSetup(props: { onDone: () => void; onCancel?: () => void }) {
  const [first, setFirst] = useState("");
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [stage, setStage] = useState<"pin" | "bio">("pin");
  const [busy, setBusy] = useState(false);

  async function next() {
    if (!validPin(value)) return setError("PIN to od 4 do 8 cyfr.");
    if (!first) {
      setFirst(value);
      setValue("");
      return setError("");
    }
    if (value !== first) {
      setFirst("");
      setValue("");
      return setError("PIN-y się różnią. Zacznij od nowa.");
    }
    setBusy(true);
    try {
      await setPin(value);
      if (await biometricAvailable()) setStage("bio");
      else props.onDone();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Nie udało się ustawić PIN-u.");
    } finally {
      setBusy(false);
    }
  }

  if (stage === "bio") {
    return (
      <div className="w-full space-y-3 text-center" role="group" aria-label="Odcisk palca lub twarz">
        <p className="font-medium">PIN ustawiony.</p>
        <p className="text-sm text-muted-foreground">Chcesz odblokowywać aplikację także odciskiem palca lub twarzą?</p>
        <button
          className={primary}
          disabled={busy}
          onClick={() => {
            setBusy(true);
            void enableBiometric().finally(() => props.onDone());
          }}
        >
          Tak, włącz
        </button>
        <button className={link} onClick={props.onDone}>Nie, tylko PIN</button>
      </div>
    );
  }
  return (
    <div className="w-full space-y-3" role="group" aria-label="Ustawianie PIN-u">
      <p className="text-center font-medium">{first ? "Wpisz PIN jeszcze raz" : "Wymyśl PIN (4–8 cyfr)"}</p>
      <PinPad value={value} onChange={(v) => { setValue(v); setError(""); }} max={8} onSubmit={() => void next()} submitLabel={first ? "Zatwierdź PIN" : "Dalej"} disabled={busy} />
      {error && <p role="alert" className="text-center text-sm text-destructive">{error}</p>}
      {props.onCancel && <button className={`${link} w-full`} onClick={props.onCancel}>Anuluj</button>}
    </div>
  );
}

/** Covers the whole app until the PIN (or fingerprint / face) is entered. */
export function LockScreen(props: { accountName: string; onUnlock: () => void; onForgot: () => Promise<void>; onWipeLocal: () => Promise<void> }) {
  const config = lockConfig();
  const len = config?.len ?? 4;
  const [value, setValue] = useState("");
  const [message, setMessage] = useState("");
  const [wait, setWait] = useState(() => lockWait());
  const [help, setHelp] = useState(false);
  const { busy, error, run } = useAction();
  const triedBio = useRef(false);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setInterval(() => setWait(lockWait()), 1000);
    return () => clearInterval(timer);
  }, [wait > 0]);

  useEffect(() => {
    if (triedBio.current || !config?.cred) return;
    triedBio.current = true;
    void biometricUnlock().then((ok) => ok && props.onUnlock());
  }, []);

  async function submit(pin: string) {
    const result = await checkPin(pin);
    if (result.ok) return props.onUnlock();
    setValue("");
    setWait(result.wait);
    setMessage(result.wait > 0 ? "Za dużo pomyłek. Poczekaj chwilę." : `Zły PIN. Zostało prób: ${result.left}.`);
  }

  useEffect(() => {
    if (value.length === len && wait <= 0) void submit(value);
  }, [value]);

  return (
    <div role="dialog" aria-modal="true" aria-label="Aplikacja jest zablokowana" className="fixed inset-0 z-[100] overflow-y-auto bg-background text-foreground">
      <div className="mx-auto flex min-h-full max-w-sm flex-col items-center justify-center gap-5 px-6 py-8 text-center">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcSet={`${import.meta.env.BASE_URL}icons/logo-dark.png`} />
          <img src={`${import.meta.env.BASE_URL}icons/logo-light.png`} alt="" width={64} height={64} />
        </picture>
        <div>
          <h1 className="text-xl font-semibold">Wpisz PIN</h1>
          {props.accountName && <p className="mt-1 break-all text-xs text-muted-foreground">{props.accountName}</p>}
        </div>
        <PinPad
          value={value}
          onChange={(v) => { setValue(v); setMessage(""); }}
          max={len}
          min={len}
          disabled={wait > 0}
          left={
            config?.cred ? (
              <button type="button" aria-label="Odblokuj odciskiem palca lub twarzą" className={`min-h-16 w-full rounded-2xl border bg-card text-sm font-medium ${focus} ${press}`} onClick={() => void biometricUnlock().then((ok) => ok && props.onUnlock())}>
                Odcisk / twarz
              </button>
            ) : undefined
          }
        />
        <p role="status" aria-live="polite" className="min-h-5 text-sm text-destructive">
          {wait > 0 ? `Spróbuj za ${wait} s.` : message}
        </p>
        <button className={link} onClick={() => setHelp((h) => !h)} aria-expanded={help}>Nie pamiętam PIN-u</button>
        {help && (
          <div className="w-full space-y-3 rounded-xl border p-3 text-left text-sm">
            {props.accountName ? (
              <>
                <p>Zaloguj się ponownie hasłem Microsoft. PIN zostanie usunięty, a dane z firmy i niewysłane zmiany zostają.</p>
                <button className={primary} disabled={busy} onClick={() => void run(props.onForgot)}>Zaloguj hasłem Microsoft</button>
              </>
            ) : (
              <>
                <p>Bez konta Microsoft PIN można skasować tylko razem z danymi zapisanymi na tym telefonie.</p>
                <button
                  className={`${secondary} border-destructive text-destructive`}
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm("Usunąć PIN i wszystkie dane z tego telefonu? Tego nie da się cofnąć.")) void run(props.onWipeLocal);
                  }}
                >
                  Usuń PIN i dane z telefonu
                </button>
              </>
            )}
            {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
          </div>
        )}
      </div>
    </div>
  );
}

/** Asks for the current PIN before something that weakens the lock. */
function ConfirmPin(props: { onOk: () => void; onCancel: () => void }) {
  const len = lockConfig()?.len ?? 4;
  const [value, setValue] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (value.length !== len) return;
    void checkPin(value).then((r) => {
      if (r.ok) return props.onOk();
      setValue("");
      setMessage(r.wait > 0 ? `Za dużo pomyłek. Spróbuj za ${r.wait} s.` : `Zły PIN. Zostało prób: ${r.left}.`);
    });
  }, [value]);
  return (
    <div className="space-y-2" role="group" aria-label="Potwierdź PIN">
      <p className="text-center text-sm font-medium">Wpisz obecny PIN</p>
      <PinPad value={value} onChange={(v) => { setValue(v); setMessage(""); }} max={len} min={len} />
      <p role="status" className="min-h-5 text-center text-xs text-destructive">{message}</p>
      <button className={`${link} w-full`} onClick={props.onCancel}>Anuluj</button>
    </div>
  );
}

/** PIN, fingerprint / face and "remember me", in the account panel. */
export function LockSettings(props: { signedIn: boolean; onLockNow: () => void }) {
  const [, refresh] = useState(0);
  useEffect(() => onLockChange(() => refresh((n) => n + 1)), []);
  const config = lockConfig();
  const [mode, setMode] = useState<"idle" | "set" | "remove">("idle");
  const [bio, setBio] = useState(false);
  const [auto, setAuto] = useState(autoOnline);
  const [note, setNote] = useState("");
  useEffect(() => {
    void biometricAvailable().then(setBio);
  }, []);

  return (
    <section className="mt-4 space-y-3 border-t pt-4 text-sm" aria-label="Blokada aplikacji">
      <h3 className="font-semibold">Blokada aplikacji (PIN)</h3>
      {mode === "set" ? (
        <PinSetup onDone={() => setMode("idle")} onCancel={() => setMode("idle")} />
      ) : mode === "remove" ? (
        <ConfirmPin onOk={() => { removeLock(); setMode("idle"); }} onCancel={() => setMode("idle")} />
      ) : !config ? (
        <>
          <p className="text-xs text-muted-foreground">Ustaw PIN, żeby nikt nie otworzył The BOS na odblokowanym telefonie.</p>
          <button className={primary} onClick={() => setMode("set")}>Ustaw PIN</button>
        </>
      ) : (
        <>
          <p className="text-xs text-muted-foreground">PIN jest włączony ({config.len} cyfr){config.cred ? ", odcisk palca lub twarz też" : ""}.</p>
          <label className="block text-xs text-muted-foreground">
            Zablokuj aplikację
            <select
              className="mt-1 min-h-11 w-full rounded-xl border bg-background px-3 text-sm text-foreground"
              value={config.minutes}
              onChange={(e) => setLockMinutes(Number(e.target.value))}
            >
              {LOCK_OPTIONS.map((o) => <option key={o.minutes} value={o.minutes}>{o.label}</option>)}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button className={secondary} onClick={props.onLockNow}>Zablokuj teraz</button>
            <button className={secondary} onClick={() => setMode("set")}>Zmień PIN</button>
          </div>
          {bio && (
            config.cred ? (
              <button className={secondary} onClick={() => { disableBiometric(); setNote("Wyłączono odcisk palca i twarz."); }}>Wyłącz odcisk palca / twarz</button>
            ) : (
              <button className={secondary} onClick={() => void enableBiometric().then((ok) => setNote(ok ? "Włączono odblokowywanie odciskiem palca lub twarzą." : "Nie udało się włączyć. PIN nadal działa."))}>
                Włącz odcisk palca / twarz
              </button>
            )
          )}
          <button className={`${secondary} border-destructive text-destructive`} onClick={() => setMode("remove")}>Wyłącz PIN</button>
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
            <span className="block text-muted-foreground">Aplikacja otwiera się od razu online, bez pytania „online czy lokalnie”. Wtedy koniecznie ustaw PIN.</span>
          </span>
        </label>
      )}
      <p className="text-xs text-muted-foreground">PIN zasłania ekran. Nie szyfruje danych zapisanych w przeglądarce, dlatego telefon miej też zablokowany hasłem lub odciskiem.</p>
      {note && <p role="status" className="text-xs">{note}</p>}
    </section>
  );
}
