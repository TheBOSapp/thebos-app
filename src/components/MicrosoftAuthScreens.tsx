import { useState, type FormEvent, type ReactNode } from "react";

function Screen({ children }: { children: ReactNode }) {
  return (
    <main className="fixed inset-0 overflow-y-auto bg-background text-foreground">
      <div className="mx-auto flex min-h-full max-w-md flex-col items-center justify-center gap-5 px-5 py-10 text-center">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcSet={`${import.meta.env.BASE_URL}icons/logo-dark.png`} />
          <img src={`${import.meta.env.BASE_URL}icons/logo-light.png`} alt="Logo BOS" width={88} height={88} />
        </picture>
        {children}
      </div>
    </main>
  );
}

const primary = "w-full rounded-lg bg-primary px-4 py-3 font-semibold text-primary-foreground disabled:opacity-50";
const link = "text-sm text-muted-foreground underline";
const alert = "rounded-md bg-muted p-3 text-sm";

function useAction() {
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

export function MicrosoftLoginScreen(props: { onLogin: () => Promise<void>; onLocal: () => void; onBack?: () => void; error?: string | undefined; invited: boolean }) {
  const { busy, error, run } = useAction();
  return (
    <Screen>
      <div>
        <h1 className="text-2xl font-bold">The BOS</h1>
        <p className="mt-2 text-sm text-muted-foreground">Zaloguj się kontem Microsoft, aby synchronizować dane i pracować w firmach.</p>
      </div>
      {props.invited && <p className={alert}>Masz zaproszenie do firmy. Zaloguj się, aby dołączyć.</p>}
      <button className={primary} onClick={() => void run(props.onLogin)} disabled={busy}>
        {busy ? "Otwieram logowanie Microsoft…" : "Zaloguj przez Microsoft"}
      </button>
      <button className={link} onClick={props.onLocal}>Używaj lokalnie bez konta</button>
      <p className="text-xs text-muted-foreground">Tryb lokalny nie synchronizuje danych i nie obsługuje wspólnych firm.</p>
      {props.onBack && <button className={link} onClick={props.onBack}>‹ Cofnij</button>}
      {(error || props.error) && <p role="alert" className={alert}>{error || props.error}</p>}
    </Screen>
  );
}

/** Shown every time the app is opened: work online with the account, or only on this device. */
export function ChooseModeScreen(props: { accountName: string; onOnline: () => Promise<void>; onLocal: () => void; invited: boolean }) {
  const { busy, error, run } = useAction();
  return (
    <Screen>
      <div>
        <h1 className="text-2xl font-bold">The BOS</h1>
        <p className="mt-2 text-sm text-muted-foreground">Jak chcesz dziś pracować?</p>
      </div>
      {props.invited && <p className={alert}>Masz zaproszenie do firmy. Wybierz pracę online, aby dołączyć.</p>}
      <button className={primary} onClick={() => void run(props.onOnline)} disabled={busy}>
        {busy ? "Łączę…" : props.accountName ? `Online jako ${props.accountName}` : "Online (zaloguj przez Microsoft)"}
      </button>
      <p className="-mt-3 text-xs text-muted-foreground">Dane synchronizują się z OneDrive, wspólne firmy działają.</p>
      <button className={primary + " bg-secondary text-secondary-foreground"} onClick={props.onLocal} disabled={busy}>
        Lokalnie na tym urządzeniu
      </button>
      <p className="-mt-3 text-xs text-muted-foreground">Bez konta i bez synchronizacji. Dane zostają w tej przeglądarce.</p>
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
          className="w-full rounded-lg border bg-background px-4 py-3 text-center text-2xl tracking-[0.35em]"
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="000000"
          aria-label="Kod nowego urządzenia"
          required
        />
        <button className={primary} disabled={busy || code.length !== 6}>
          {busy ? "Sprawdzam…" : "Zatwierdź urządzenie"}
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
      <p role="status" className="text-sm text-muted-foreground">Wczytuję dane…</p>
    </Screen>
  );
}

/** First screen of every visit: a calm branded animation and "click to continue", before the online / local choice. */
export function SplashScreen(props: { onDone: () => void }) {
  const [leaving, setLeaving] = useState(false);
  const go = () => {
    if (leaving) return;
    setLeaving(true);
    window.setTimeout(props.onDone, 380);
  };
  const base = import.meta.env.BASE_URL;
  return (
    <button
      type="button"
      aria-label="Kliknij, aby kontynuować"
      onClick={go}
      autoFocus
      className="bs-splash fixed inset-0 z-[80] flex cursor-pointer flex-col items-center justify-center overflow-hidden text-white outline-none"
      style={{ background: "radial-gradient(120% 90% at 50% 0%, #1b2748 0%, #0b1020 55%, #070b16 100%)", opacity: leaving ? 0 : 1, transition: "opacity .38s ease", transform: leaving ? "scale(1.02)" : "none" }}
    >
      <style>{`
        @keyframes bs-drift1{0%,100%{transform:translate(-8%,-6%) scale(1)}50%{transform:translate(8%,6%) scale(1.15)}}
        @keyframes bs-drift2{0%,100%{transform:translate(10%,8%) scale(1.1)}50%{transform:translate(-10%,-4%) scale(.95)}}
        @keyframes bs-grid{from{opacity:0}to{opacity:1}}
        @keyframes bs-logo{0%{opacity:0;transform:translateY(14px) scale(.86)}100%{opacity:1;transform:none}}
        @keyframes bs-ring{to{stroke-dashoffset:0}}
        @keyframes bs-word{0%{opacity:0;letter-spacing:.9em}100%{opacity:1;letter-spacing:.34em}}
        @keyframes bs-fade{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
        @keyframes bs-bar{from{transform:scaleX(0)}to{transform:scaleX(1)}}
        @keyframes bs-pulse{0%,100%{opacity:.55}50%{opacity:1}}
        @keyframes bs-chev{0%,100%{transform:translateY(0)}50%{transform:translateY(4px)}}
        .bs-splash:focus-visible .bs-cta{outline:2px solid #7aa7ff;outline-offset:6px;border-radius:999px}
        @media (prefers-reduced-motion:reduce){.bs-splash *{animation-duration:.01s!important;animation-delay:0s!important}}
      `}</style>

      {/* slow colour fields */}
      <div aria-hidden className="pointer-events-none absolute -left-1/4 -top-1/4 h-[70vmax] w-[70vmax] rounded-full opacity-40 blur-3xl" style={{ background: "radial-gradient(circle,#2f6bff 0%,transparent 65%)", animation: "bs-drift1 16s ease-in-out infinite" }} />
      <div aria-hidden className="pointer-events-none absolute -bottom-1/3 -right-1/4 h-[65vmax] w-[65vmax] rounded-full opacity-30 blur-3xl" style={{ background: "radial-gradient(circle,#8e5cf7 0%,transparent 65%)", animation: "bs-drift2 20s ease-in-out infinite" }} />
      {/* blueprint grid, fading out towards the edges */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: "linear-gradient(rgba(255,255,255,.055) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.055) 1px,transparent 1px)",
          backgroundSize: "44px 44px",
          WebkitMaskImage: "radial-gradient(circle at 50% 45%,#000 0%,transparent 70%)",
          maskImage: "radial-gradient(circle at 50% 45%,#000 0%,transparent 70%)",
          animation: "bs-grid 1.6s ease both",
        }}
      />

      <div className="relative flex flex-col items-center px-6 text-center">
        <div className="relative h-32 w-32" style={{ animation: "bs-logo .9s cubic-bezier(.2,.8,.2,1) .15s both" }}>
          <svg viewBox="0 0 128 128" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden>
            <circle cx="64" cy="64" r="60" fill="none" stroke="rgba(255,255,255,.12)" strokeWidth="1.5" />
            <circle
              cx="64"
              cy="64"
              r="60"
              fill="none"
              stroke="url(#bsg)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray="377"
              strokeDashoffset="377"
              style={{ animation: "bs-ring 1.7s cubic-bezier(.4,0,.2,1) .5s forwards" }}
            />
            <defs>
              <linearGradient id="bsg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#6ea0ff" />
                <stop offset="100%" stopColor="#b18cff" />
              </linearGradient>
            </defs>
          </svg>
          <img src={`${base}icons/logo-dark.png`} alt="" width={84} height={84} className="absolute left-1/2 top-1/2 h-[84px] w-[84px] -translate-x-1/2 -translate-y-1/2 rounded-[1.3rem] shadow-[0_8px_40px_rgba(70,120,255,.45)]" />
        </div>

        <h1 className="mt-9 text-3xl font-semibold uppercase sm:text-4xl" style={{ animation: "bs-word 1.4s cubic-bezier(.2,.7,.2,1) .7s both" }}>
          The BOS
        </h1>
        <p className="mt-2 text-sm tracking-wide text-white/60" style={{ animation: "bs-fade .9s ease 1.5s both" }}>
          Business Operating System
        </p>

        <div className="mt-10 h-px w-40 origin-left overflow-hidden bg-white/10" style={{ animation: "bs-fade .6s ease 1.7s both" }}>
          <div className="h-full w-full origin-left bg-gradient-to-r from-[#6ea0ff] to-[#b18cff]" style={{ animation: "bs-bar 1.1s cubic-bezier(.4,0,.2,1) 1.8s both" }} />
        </div>

        <div className="bs-cta mt-8 flex flex-col items-center gap-2 px-4 py-1" style={{ animation: "bs-fade .8s ease 2.7s both" }}>
          <span className="text-sm font-medium tracking-wide text-white/90" style={{ animation: "bs-pulse 2.6s ease-in-out 3.4s infinite" }}>
            Kliknij, aby kontynuować
          </span>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-white/60" style={{ animation: "bs-chev 1.8s ease-in-out 3.4s infinite" }} aria-hidden>
            <path d="M6 9l6 6 6-6" />
          </svg>
        </div>
      </div>
    </button>
  );
}
