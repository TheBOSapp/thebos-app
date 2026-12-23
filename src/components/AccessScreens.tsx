import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useBackLayer } from "@/lib/backLayers";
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
            <p className={alert}>Zaloguj się swoim adresem firmowym (tym, na który otrzymujesz służbową pocztę).</p>
          )}
          <button className={big} onClick={() => void run(() => props.onLogin(invite.hint || undefined))} disabled={busy}>
            {busy ? <><Spinner />Otwieranie logowania…</> : "Zaloguj firmowym adresem"}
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
        <p className={alert}>Poproś o nowy link z zaproszeniem.</p>
        <button className={primary} onClick={props.onLater}>Zamknij</button>
      </Screen>
    );
  }
  const { organization } = invite;
  const mismatch = isForOtherAccount(invite, props.accountName);
  const request = `Dzień dobry, dołączam do firmy „${organization.name}” w aplikacji The BOS, ale nie widzę jeszcze jej folderu. Proszę o udostępnienie folderu firmy w OneDrive/SharePoint adresowi ${props.accountName} z prawem edycji. Z góry dziękuję.`;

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
                To zaproszenie jest tylko dla adresu <b className="break-all">{invite.hint}</b>, a teraz korzystasz z innego konta. Aby dołączyć, zaloguj się właściwym adresem.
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
          <Spinner />Łączenie z folderem firmy…
        </div>
      )}
      {step === "consent" && (
        <>
          <h1 className="text-2xl font-semibold">Jeszcze jedna zgoda</h1>
          <p className={alert}>Microsoft zapyta, czy aplikacja może korzystać z plików firmy. Wybierz „Przejdź dalej”, a potem „Zaakceptuj”.</p>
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
          <p className="w-full rounded-xl border bg-muted p-3 text-left text-sm">Przy pierwszym wejściu ustawisz PIN lub hasło, które odblokowuje aplikację na tym urządzeniu.</p>
          <label className="flex w-full items-start gap-3 rounded-xl border p-3 text-left text-sm">
            <input type="checkbox" className="mt-0.5 h-5 w-5" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            <span>
              Pamiętaj mnie na tym telefonie
              <span className="block text-xs text-muted-foreground">Aplikacja otworzy się od razu, bez pytania „online czy lokalnie”. PIN lub hasło i tak są potrzebne.</span>
            </span>
          </label>
          <button className={big} onClick={() => props.onDone(remember)}>Zacznij pracę</button>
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
  useBackLayer(true, props.onBack); // Esc and the system "Cofnij" do what "‹ Cofnij" does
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
        <p className="mt-2 text-sm text-muted-foreground">Wklej link albo kod otrzymany od firmy. Zaproszenie pozwala tylko dołączyć do istniejącej firmy.</p>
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
  useBackLayer(true, props.onBack);
  const [note, setNote] = useState("");
  const links = { onedrive: adminConsentUrl(), sharepoint: adminConsentUrl({ sharePoint: true }) };
  const text = consentMessage(links);
  return (
    <Screen>
      <BackButton onClick={props.onBack} />
      <h1 className="text-2xl font-semibold">Firma musi jednorazowo zatwierdzić aplikację</h1>
      <p className={alert}>
        Aby się zalogować, administrator Microsoft 365 w Twojej firmie musi jednorazowo zatwierdzić aplikację The BOS. To nie jest błąd po Twojej stronie.
      </p>
      <ol className="w-full list-decimal space-y-2 pl-5 text-left text-sm">
        <li>Wyślij administratorowi (informatykowi) gotową wiadomość z linkiem.</li>
        <li>Gdy odpisze, że zatwierdził, wróć tu i zaloguj się ponownie.</li>
      </ol>
      <button
        className={big}
        onClick={() => void shareText("Zgoda dla aplikacji The BOS", text).then((r) => setNote(r === "copied" ? "Skopiowano wiadomość. Wklej ją w e-mailu lub komunikatorze." : r === "failed" ? "Nie udało się skopiować wiadomości." : ""))}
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
