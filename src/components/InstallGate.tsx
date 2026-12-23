import { useEffect, useState, type ReactNode } from "react";
import { captureInvite, readInvite } from "@/lib/cloudCore";
import { setupPwa } from "@/lib/pwa";
import { GuideButton } from "@/components/SetupGuide";

// Used by the GitHub Pages build only: in a normal browser tab it shows the install screen,
// the app itself opens only when started from the installed icon.
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

const APP_MODES = ["standalone", "fullscreen", "minimal-ui", "window-controls-overlay"];

function isInstalledApp() {
  return (
    APP_MODES.some((m) => window.matchMedia(`(display-mode: ${m})`).matches) ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

type Platform = "ios" | "android" | "desktop";

function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  // iPadOS reports itself as a Mac, but has a touch screen.
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  return /Android/.test(ua) ? "android" : "desktop";
}

interface Step {
  title: string;
  hint?: string;
}

/** Three steps per system, in plain words. */
const STEPS: Record<Platform, Step[]> = {
  ios: [
    { title: "Otwórz tę stronę w Safari", hint: "Jeśli link otworzył się w Messengerze lub WhatsAppie, dotknij ikony kompasu albo „Otwórz w Safari”." },
    { title: "Dotknij „Udostępnij” i wybierz „Do ekranu początkowego”", hint: "„Udostępnij” to kwadrat ze strzałką w górę, na dole ekranu." },
    { title: "Stuknij „Dodaj”, a potem uruchom The BOS z ikony", hint: "Ikona pojawi się na ekranie telefonu." },
  ],
  android: [
    { title: "Dotknij „Zainstaluj aplikację” poniżej", hint: "Jeśli przycisku nie ma: menu ⋮ w prawym górnym rogu → „Zainstaluj aplikację”." },
    { title: "Potwierdź w okienku „Zainstaluj”" },
    { title: "Uruchom The BOS z ikony na ekranie", hint: "Gdy ikony nie widać, poszukaj jej na liście aplikacji." },
  ],
  desktop: [
    { title: "Kliknij ikonę instalacji w pasku adresu", hint: "W menu przeglądarki: „Zainstaluj”. Na Macu w Safari: „Plik → Dodaj do Docka”." },
    { title: "Potwierdź „Zainstaluj”" },
    { title: "Uruchom The BOS z pulpitu lub menu Start" },
  ],
};

function ShareGlyph() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" className="inline-block align-text-bottom" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v12M8 7l4-4 4 4M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" />
    </svg>
  );
}

function StepList({ platform }: { platform: Platform }) {
  return (
    <ol className="w-full space-y-3 text-left" aria-label="Instalacja w trzech krokach">
      {STEPS[platform].map((step, index) => (
        <li key={step.title} className="flex items-start gap-3 rounded-2xl border bg-card p-3 text-card-foreground">
          <span aria-hidden="true" className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground">
            {index + 1}
          </span>
          <span className="min-w-0">
            <span className="block text-base font-semibold leading-snug">
              {step.title}
              {platform === "ios" && index === 1 && <> <ShareGlyph /></>}
            </span>
            {step.hint && <span className="mt-1 block text-sm text-muted-foreground">{step.hint}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

// The browser may fire this before React mounts, so it is captured as soon as the module loads.
let savedPrompt: InstallEvent | null = null;
const listeners = new Set<() => void>();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    savedPrompt = e as InstallEvent;
    listeners.forEach((l) => l());
  });
}

// A web page cannot place the icon itself, so each system gets its own instruction.
const ICON_HELP: Record<Platform, string[]> = {
  ios: ["W Safari dotknij „Udostępnij”.", "Wybierz „Do ekranu początkowego”.", "Dotknij „Dodaj”. Ikona BOS pojawi się na ekranie."],
  android: [
    "Po instalacji poszukaj ikony BOS na ekranie głównym lub na liście aplikacji.",
    "Jeśli jest tylko na liście, przytrzymaj ją i przeciągnij na ekran główny.",
  ],
  desktop: [
    "Windows: znajdź The BOS w menu Start, kliknij prawym przyciskiem i przypnij do paska zadań lub Startu.",
    "Mac: przytrzymaj ikonę The BOS w Docku i wybierz „Opcje → Zachowaj w Docku”.",
  ],
};

function IconHelp({ platform }: { platform: Platform }) {
  return (
    <section className="w-full rounded-xl border bg-card p-4 text-left text-sm text-card-foreground">
      <h2 className="mb-2 font-semibold">Dodaj ikonę na ekran</h2>
      <ol className="list-decimal space-y-2 pl-5">
        {ICON_HELP[platform].map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
    </section>
  );
}

export function InstallGate({ children }: { children: ReactNode }) {
  const [inApp] = useState(isInstalledApp);
  return inApp ? <>{children}</> : <InstallScreen />;
}

function InstallScreen() {
  const [platform] = useState(detectPlatform);
  const [prompt, setPrompt] = useState(savedPrompt);
  const [done, setDone] = useState(false);
  const [invite] = useState(captureInvite);
  const [copied, setCopied] = useState(false);
  const inviteName = (() => {
    try {
      return invite ? readInvite(invite).organization.name : "";
    } catch {
      return "";
    }
  })();

  // The install screen follows the system theme.
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => document.documentElement.classList.toggle("dark", mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    const update = () => setPrompt(savedPrompt);
    const onInstalled = () => setDone(true);
    listeners.add(update);
    window.addEventListener("appinstalled", onInstalled);
    update();
    // Registers the service worker; nothing is in use here, so new versions apply at once.
    void setupPwa({ applyAtOnce: true });
    return () => {
      listeners.delete(update);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (!prompt) return;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    savedPrompt = null; // a prompt can be used only once
    setPrompt(null);
    if (outcome === "accepted") setDone(true);
  }

  return (
    <main className="fixed inset-0 overflow-y-auto bg-background text-foreground">
      <div className="mx-auto flex min-h-full max-w-sm flex-col items-center justify-center gap-5 px-4 py-10 text-center">
        {/* Black square in light mode, white square in dark mode. */}
        <picture>
          <source media="(prefers-color-scheme: dark)" srcSet={`${import.meta.env.BASE_URL}icons/logo-dark.png`} />
          <img src={`${import.meta.env.BASE_URL}icons/logo-light.png`} alt="Logo BOS" width={96} height={96} />
        </picture>
        <h1 className="text-2xl font-bold">The BOS</h1>
        {invite && (
          // On iPhone the installed app does not share storage with the browser, so the invitation can be carried over.
          <div className="w-full space-y-2 rounded-2xl border bg-card p-4 text-left text-sm text-card-foreground">
            <p className="font-semibold">{inviteName ? `Zaproszenie do firmy „${inviteName}”` : "Masz zaproszenie do firmy"}</p>
            <p className="text-muted-foreground">Zainstaluj aplikację według kroków poniżej. Po jej uruchomieniu z ikony zaproszenie wkleisz jednym dotknięciem.</p>
            <button
              className="min-h-12 w-full rounded-xl border px-3 py-2 font-medium"
              onClick={() => void navigator.clipboard.writeText(invite).then(() => setCopied(true), () => setCopied(false))}
            >
              {copied ? "Skopiowano zaproszenie" : "Skopiuj zaproszenie"}
            </button>
          </div>
        )}
        {done ? (
          <>
            <p role="status" className="text-base">Zainstalowano. Zamknij tę kartę i uruchom The BOS z ikony na ekranie.</p>
            <IconHelp platform={platform} />
          </>
        ) : (
          <>
            <p className="text-muted-foreground">Aby korzystać z aplikacji, zainstaluj ją na telefonie. Zajmie to około minuty.</p>
            <StepList platform={platform} />
            {prompt && (
              <button onClick={() => void install()} className="min-h-14 w-full rounded-2xl bg-primary px-4 py-4 text-lg font-semibold text-primary-foreground">
                Zainstaluj aplikację
              </button>
            )}
            <p className="text-xs text-muted-foreground">Już zainstalowana? Uruchom ją z ikony The BOS.</p>
            <GuideButton initial="instalacja">Instrukcja krok po kroku, dla początkujących</GuideButton>
          </>
        )}
      </div>
    </main>
  );
}
