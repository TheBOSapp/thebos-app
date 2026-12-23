import { useState, type FormEvent, type ReactNode } from "react";
import { useBackLayer } from "@/lib/backLayers";
import { GuideButton } from "@/components/SetupGuide";

export function Screen({ children }: { children: ReactNode }) {
  return (
    <main className="fixed inset-0 overflow-y-auto bg-muted/40 text-foreground">
      <div className="mx-auto flex min-h-full max-w-md flex-col items-center justify-center px-4 py-10">
        <div className="flex w-full flex-col items-center gap-5 rounded-3xl border bg-card px-6 py-9 text-center shadow-sm sm:px-9">
          <picture>
            <source media="(prefers-color-scheme: dark)" srcSet={`${import.meta.env.BASE_URL}icons/logo-dark.png`} />
            <img src={`${import.meta.env.BASE_URL}icons/logo-light.png`} alt="Logo BOS" width={72} height={72} />
          </picture>
          {children}
        </div>
      </div>
    </main>
  );
}

export function Spinner() {
  return <span aria-hidden className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent align-[-2px]" />;
}

export const focus = "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";
export const press = "transition-transform active:scale-[.98] motion-reduce:transition-none motion-reduce:active:scale-100";
export const primary = `w-full min-h-12 rounded-xl bg-primary px-4 py-3 font-semibold text-primary-foreground shadow-sm hover:opacity-90 disabled:opacity-50 ${focus} ${press}`;
export const secondary = `w-full min-h-12 rounded-xl border bg-background px-4 py-3 font-semibold text-foreground hover:bg-muted disabled:opacity-50 ${focus} ${press}`;
export const link = `min-h-11 rounded-lg px-3 text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground ${focus}`;
export const alert = "w-full rounded-xl border bg-muted p-3 text-left text-sm";

/** "‹ Cofnij": the same wording, place (top left) and look on every screen that can be left. */
export function BackButton(props: { onClick: () => void; label?: string }) {
  return (
    <button type="button" onClick={props.onClick} className={`-ml-3 self-start ${link}`} aria-label="Cofnij">
      ‹ {props.label ?? "Cofnij"}
    </button>
  );
}

export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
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
  return { busy, error, run };
}

export function MicrosoftLoginScreen(props: { onLogin: () => Promise<void>; onLocal: () => unknown; onBack?: () => void; error?: string | undefined; invited: boolean }) {
  useBackLayer(!!props.onBack, () => props.onBack?.());
  const { busy, error, run } = useAction();
  return (
    <Screen>
      {props.onBack && <BackButton onClick={props.onBack} />}
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">The BOS</h1>
        <p className="mt-2 text-sm text-muted-foreground">Zaloguj się kontem Microsoft, aby synchronizować dane i pracować w firmach.</p>
      </div>
      {props.invited && <p className={alert}>Masz zaproszenie do firmy. Zaloguj się, aby dołączyć.</p>}
      <button className={primary} onClick={() => void run(props.onLogin)} disabled={busy}>
        {busy ? <><Spinner />Otwieranie logowania Microsoft…</> : "Zaloguj przez Microsoft"}
      </button>
      <button className={link} onClick={() => void props.onLocal()}>Używaj lokalnie bez konta</button>
      <p className="text-xs text-muted-foreground">Tryb lokalny nie synchronizuje danych i nie obsługuje wspólnych firm.</p>
      <GuideButton initial="konto">Pierwszy raz? Instrukcja krok po kroku</GuideButton>
      {(error || props.error) && <p role="alert" className={alert}>{error || props.error}</p>}
    </Screen>
  );
}

/** Shown every time the app is opened: work online with the account, or only on this device. */
export function ChooseModeScreen(props: { accountName: string; onOnline: () => Promise<void>; onLocal: () => unknown; onInvite: () => void; invited: boolean }) {
  const { busy, error, run } = useAction();
  return (
    <Screen>
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">The BOS</h1>
        <p className="mt-2 text-sm text-muted-foreground">Jak chcesz dziś pracować?</p>
      </div>
      {props.invited && <p className={alert}>Masz zaproszenie do firmy. Wybierz pracę online, aby dołączyć.</p>}
      <button className={primary} onClick={() => void run(props.onOnline)} disabled={busy}>
        {busy ? <><Spinner />Łączenie…</> : "Online – wybierz konto Microsoft"}
      </button>
      <p className="-mt-3 text-xs text-muted-foreground">Za każdym razem wybierasz, którego adresu e-mail użyć. Dane synchronizują się w miejscu wybranym dla firmy: OneDrive, SharePoint albo serwer.</p>
      <button className={secondary} onClick={() => void run(async () => { await props.onLocal(); })} disabled={busy}>
        Lokalnie na tym urządzeniu
      </button>
      <p className="-mt-3 text-xs text-muted-foreground">Bez konta i bez synchronizacji, działa też bez internetu. Dane zostają tylko w tej przeglądarce, więc kopię zapasową zrób plikiem.</p>
      <button className={secondary} onClick={props.onInvite} disabled={busy}>
        Mam zaproszenie do firmy
      </button>
      <p className="-mt-3 text-xs text-muted-foreground">Dołączysz do istniejącej firmy. Potrzebny będzie link lub kod otrzymany od firmy.</p>
      <GuideButton initial="logowanie">Instrukcja krok po kroku</GuideButton>
      {error && <p role="alert" className={alert}>{error}</p>}
    </Screen>
  );
}

export function DevicePairingScreen(props: { accountName: string; onPair: (code: string) => Promise<void>; onLogout: () => Promise<void> }) {
  const [code, setCode] = useState("");
  const { busy, error, run } = useAction();
  function submit(event: FormEvent) {
    event.preventDefault();
    void run(() => props.onPair(code));
  }
  return (
    <Screen>
      <div>
        <h1 className="text-xl font-bold">Potwierdź nowe urządzenie</h1>
        <p className="mt-2 break-all text-sm text-muted-foreground">{props.accountName}</p>
        <p className="mt-2 text-sm">
          Na urządzeniu, które już ma dostęp, otwórz panel konta (przycisk na dole ekranu) i w części „Kod logowania na nowe urządzenie” wygeneruj kod.
        </p>
      </div>
      <form onSubmit={submit} className="w-full space-y-3">
        <input
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
          className={`w-full min-h-14 rounded-xl border bg-background px-4 py-3 text-center text-2xl tabular-nums tracking-[0.35em] ${focus}`}
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="000000"
          aria-label="Kod nowego urządzenia"
          required
        />
        <button className={primary} disabled={busy || code.length !== 6}>
          {busy ? <><Spinner />Sprawdzanie…</> : "Zatwierdź urządzenie"}
        </button>
      </form>
      <button className={link} onClick={() => void run(props.onLogout)}>Wyloguj</button>
      <p className="text-xs text-muted-foreground">
        Nie masz już żadnego zatwierdzonego urządzenia? Usuń plik user-profile.json z folderu aplikacji w swoim OneDrive (Aplikacje → The BOS) i zaloguj się ponownie.
      </p>
      {error && <p role="alert" className={alert}>{error}</p>}
    </Screen>
  );
}

export function BlockedScreen(props: { message: string; onRetry: () => void; onSignIn: (() => void) | null; onLogout: (() => void) | null }) {
  return (
    <Screen>
      <h1 className="text-xl font-bold">Nie udało się otworzyć konta</h1>
      <p role="alert" className={alert}>{props.message}</p>
      {props.onSignIn && <button className={primary} onClick={props.onSignIn}>Zaloguj ponownie</button>}
      <button className={primary} onClick={props.onRetry}>Spróbuj ponownie</button>
      {props.onLogout && <button className={link} onClick={props.onLogout}>Wyloguj</button>}
    </Screen>
  );
}

export function LoadingScreen() {
  return (
    <Screen>
      <div role="status" aria-busy="true" aria-label="Wczytywanie danych" className="w-full space-y-3">
        <style>{`@keyframes bs-sk{0%{opacity:.55}50%{opacity:1}100%{opacity:.55}}.bs-sk{border-radius:10px;background:var(--muted);animation:bs-sk 1.4s ease-in-out infinite}@media (prefers-reduced-motion:reduce){.bs-sk{animation:none}}`}</style>
        <div className="bs-sk mx-auto h-6 w-2/3" />
        <div className="bs-sk h-12 w-full" />
        <div className="bs-sk h-12 w-full" />
        <div className="bs-sk h-12 w-5/6" />
        <span className="sr-only">Wczytywanie danych…</span>
      </div>
    </Screen>
  );
}

/** First screen of every visit. Same look as the app inside the frame: Apple-style neutrals, blue accent, light and dark. */
export function SplashScreen(props: { onDone: () => void }) {
  const [leaving, setLeaving] = useState(false);
  const go = () => {
    if (leaving) return;
    setLeaving(true);
    window.setTimeout(props.onDone, 320);
  };
  return (
    <button type="button" aria-label="Naciśnij, aby kontynuować" onClick={go} autoFocus className={`bs-splash${leaving ? " bs-leave" : ""}`}>
      <style>{`
        .bs-splash{--bg:#f5f5f7;--ink:#1d1d1f;--mut:#6e6e73;--ac:#0071e3;--acs:#e8f1fc;--line:#e5e5ea;
          position:fixed;inset:0;z-index:80;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0;overflow:hidden;cursor:pointer;border:0;padding:24px;text-align:center;
          background:var(--bg);color:var(--ink);font-family:-apple-system,"SF Pro Display","Inter","Segoe UI",sans-serif;transition:opacity .32s ease,transform .32s ease;outline:none}
        @media (prefers-color-scheme:dark){.bs-splash{--bg:#000;--ink:#f5f5f7;--mut:#98989d;--ac:#2f8cff;--acs:#13243a;--line:#2c2c2e}}
        .bs-leave{opacity:0;transform:scale(1.015)}
        .bs-splash::before{content:"";position:absolute;inset:-20%;z-index:0;background:radial-gradient(circle at 25% 30%,rgba(0,113,227,.2),transparent 40%),radial-gradient(circle at 75% 70%,rgba(142,92,247,.18),transparent 40%);animation:bs-drift 14s ease-in-out infinite alternate}
        .bs-in{position:relative;z-index:1;display:flex;flex-direction:column;align-items:center}
        .bs-halo{position:relative;width:84px;height:84px;animation:bs-breathe 4s ease-in-out infinite}
        .bs-ring{position:absolute;inset:-14px;border-radius:40px;background:conic-gradient(from 0deg,var(--ac),#8e5cf7,#34c759,#ff9f0a,var(--ac));animation:bs-spin 7s linear infinite;filter:blur(22px);opacity:.5}
        .bs-logo{position:relative;width:84px;height:84px;border-radius:24px;background:var(--ink);color:var(--bg);display:grid;place-items:center;font-weight:700;font-size:28px;letter-spacing:-.04em;box-shadow:0 1px 2px rgba(0,0,0,.08),0 10px 30px rgba(0,0,0,.12);animation:bs-pop 1.1s cubic-bezier(.2,.8,.2,1) both}
        .bs-h{margin:28px 0 0;font-size:clamp(30px,6vw,46px);font-weight:600;letter-spacing:-.022em;background:linear-gradient(90deg,var(--ink) 30%,var(--ac) 50%,var(--ink) 70%);background-size:220% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:bs-rise .9s .45s both,bs-shine 4s 1.4s ease-in-out infinite}
        .bs-sub{margin:8px 0 0;color:var(--mut);font-size:16px;animation:bs-rise .8s 1s both}
        .bs-cta{margin-top:40px;display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 22px;border-radius:999px;background:var(--acs);color:var(--ac);font-weight:600;font-size:15px;animation:bs-rise .8s 1.7s both,bs-pulse 2.8s 2.6s ease-in-out infinite}
        .bs-splash:hover .bs-cta,.bs-splash:focus-visible .bs-cta{box-shadow:0 0 0 2px var(--ac)}
        @keyframes bs-drift{from{transform:translate(-3%,-2%) scale(1)}to{transform:translate(3%,2%) scale(1.08)}}
        @keyframes bs-breathe{0%,100%{transform:scale(1)}50%{transform:scale(1.05)}}
        @keyframes bs-spin{to{transform:rotate(360deg)}}
        @keyframes bs-pop{0%{opacity:0;transform:scale(.7)}60%{opacity:1;transform:scale(1.05)}100%{transform:scale(1)}}
        @keyframes bs-rise{from{transform:translateY(8px);opacity:0}to{transform:none;opacity:1}}
        @keyframes bs-shine{0%,100%{background-position:100% 0}50%{background-position:0 0}}
        @keyframes bs-pulse{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
        @media (prefers-reduced-motion:reduce){.bs-splash *,.bs-splash::before{animation:none!important}}
      `}</style>
      <div className="bs-in">
        <div className="bs-halo">
          <div className="bs-ring" aria-hidden />
          <div className="bs-logo" aria-hidden>
            BOS
          </div>
        </div>
        <h1 className="bs-h">The BOS</h1>
        <p className="bs-sub">Business Operating System</p>
        <span className="bs-cta">Naciśnij, aby kontynuować</span>
      </div>
    </button>
  );
}
