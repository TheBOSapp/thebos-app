import { useEffect, useState } from "react";
import {
  cleanEmail,
  encodeOrganizationInvite,
  organizationInviteLink,
  organizationWorkspace,
  personalWorkspace,
  type Organization,
  type OrganizationMode,
} from "@/lib/cloudCore";
import { adminConsentUrl, consentMessage } from "@/lib/consent";
import { SignInRequiredError } from "@/lib/microsoft";
import { loadQr } from "@/lib/qrSvg";
import { copyText, shareText } from "@/lib/share";
import type { CloudSession } from "@/lib/useCloudSession";

const input = "w-full min-h-11 rounded-xl border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";
const primary = "min-h-11 rounded-xl bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground shadow-sm hover:opacity-90 disabled:opacity-50 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background transition-transform active:scale-[.98] motion-reduce:transition-none motion-reduce:active:scale-100";
const secondary = "min-h-11 rounded-xl border bg-background px-3 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background transition-transform active:scale-[.98] motion-reduce:transition-none motion-reduce:active:scale-100";

const MODE: Record<OrganizationMode, string> = { onedrive: "OneDrive", sharepoint: "SharePoint", server: "Serwer firmowy" };

export function OrganizationManager({ session }: { session: CloudSession }) {
  const account = session.account!;
  const profile = session.profile!;
  const [invite, setInvite] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [consent, setConsent] = useState<string[] | null>(null);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setMessage(null);
    setConsent(null);
    try {
      await action();
    } catch (error) {
      if (error instanceof SignInRequiredError) setConsent(error.scopes);
      setMessage(
        error instanceof SignInRequiredError
          ? "Potrzebna jest Twoja zgoda w Microsoft. Naciśnij „Nadaj dostęp”, a po powrocie powtórz czynność."
          : error instanceof Error
            ? error.message
            : "Operacja nie powiodła się.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function leave(organization: Organization) {
    const open = session.workspace.organization?.id === organization.id;
    const unsent = open && session.pending > 0 ? ` Niewysłane zmiany (${session.pending}) zostaną najpierw wysłane.` : "";
    if (!window.confirm(`Usunąć firmę „${organization.name}” ze swojej listy i z tego urządzenia? Jej dane zostają u właściciela i u innych osób, a Ty możesz wrócić z nowym zaproszeniem.${unsent}`)) return;
    await run(() => session.leaveOrganization(organization));
  }

  function switchTo(id: string) {
    const organization = profile.organizations.find((o) => o.id === id);
    void run(() => session.switchWorkspace(organization ? organizationWorkspace(account.homeAccountId, organization) : personalWorkspace(account.homeAccountId)));
  }

  return (
    <section className="space-y-3 border-t pt-4">
      <h3 className="font-semibold">Firmy</h3>
      <label className="block text-xs text-muted-foreground">
        Aktywna przestrzeń
        <select className={`${input} mt-1 text-foreground`} value={session.workspace.organization?.id ?? ""} onChange={(e) => switchTo(e.target.value)} disabled={busy}>
          <option value="">Konto osobiste</option>
          {profile.organizations.map((o) => (
            <option key={o.id} value={o.id}>{o.name}</option>
          ))}
        </select>
      </label>

      {(
        <div className="space-y-2">
          <ConfidentialBox session={session} busy={busy} run={run} />
          {profile.organizations.map((o) => (
            <div key={o.id} className="rounded-2xl border bg-card p-3 text-sm shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <b>{o.name}</b>
                  <p className="text-xs text-muted-foreground">{o.title || (o.role === "owner" ? "Właściciel" : "Pracownik")} · {MODE[o.mode]}{o.role === "owner" ? " · zarządzasz firmą" : ""}</p>
                </div>
                <button className="text-xs text-muted-foreground underline" onClick={() => void leave(o)} disabled={busy}>
                  {o.role === "owner" ? "Usuń z mojej listy" : "Opuść firmę"}
                </button>
              </div>
              {o.role === "owner" && (
                <button className={`${secondary} mt-2 w-full`} onClick={() => setInvite(invite === o.id ? "" : o.id)}>Kod i link zaproszenia</button>
              )}
              {invite === o.id && <InviteBox organization={o} by={account.name || account.username || ""} />}
            </div>
          ))}
          {profile.organizations.some((o) => o.role === "owner") && <ConsentBox company={profile.organizations.find((o) => o.role === "owner")?.name ?? ""} />}
          <div className="grid grid-cols-2 gap-2">
            <button className={primary} onClick={() => session.openWizard("create")}>Utwórz firmę</button>
            <button className={secondary} onClick={() => session.openWizard("join")}>Dołącz do firmy</button>
          </div>
        </div>
      )}

      {message && <p role="status" className="rounded-md bg-muted p-2 text-xs">{message}</p>}
      {consent && <button className={`${primary} w-full`} onClick={() => void session.signInAgain(consent)}>Nadaj dostęp</button>}
      {busy && <p className="text-xs text-muted-foreground">Pracuję…</p>}
    </section>
  );
}

function ConfidentialBox({ session, busy, run }: { session: CloudSession; busy: boolean; run: (action: () => Promise<unknown>) => Promise<void> }) {
  const organization = session.workspace.organization;
  if (!organization || organization.mode === "server") return null;
  const state = session.confidential;
  const owner = organization.role === "owner";
  if (!state && !owner) return null;
  return (
    <div className="space-y-2 rounded-lg border p-3 text-sm">
      <b>Dane poufne: finanse i kadry</b>
      {!state && (
        <>
          <p className="text-xs text-muted-foreground">
            Teraz każdy z dostępem do folderu firmy widzi też finanse, faktury, rekrutację i dokumenty kadrowe. Możesz przenieść je do osobnego folderu.
          </p>
          <button
            className={`${secondary} w-full`}
            disabled={busy}
            onClick={() => {
              if (window.confirm("Przenieść finanse, faktury i dane kadrowe do osobnego folderu? Najpierw upewnij się, że wszyscy mają najnowszą wersję aplikacji.")) {
                void run(() => session.enableConfidential());
              }
            }}
          >
            Włącz folder poufny
          </button>
        </>
      )}
      {state?.split === "full" && (
        <>
          <p className="text-xs text-muted-foreground">
            Włączone. Folder „The BOS - POUFNE” udostępnij w Microsoft 365 (z prawem edycji) tylko osobom, które mają widzieć te dane, np. księgowej. Starsze wersje plików w historii OneDrive folderu firmy mogą jeszcze zawierać te dane.
          </p>
          {state.folder.webUrl && (
            <a className="text-xs underline" href={state.folder.webUrl} target="_blank" rel="noreferrer">Otwórz folder poufny w OneDrive</a>
          )}
        </>
      )}
      {state?.split === "hidden" && (
        <p className="text-xs text-muted-foreground">Finanse, faktury i dane kadrowe tej firmy są ukryte dla Twojego konta. Jeśli ich potrzebujesz, poproś właściciela o udostępnienie folderu poufnego.</p>
      )}
    </div>
  );
}

function QrView({ text }: { text: string }) {
  const [svg, setSvg] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    setSvg("");
    void loadQr().then((make) => {
      if (!alive) return;
      if (!make) return setFailed(true);
      try {
        setSvg(make(text, 320));
      } catch {
        setFailed(true);
      }
    });
    return () => {
      alive = false;
    };
  }, [text]);
  if (failed) return <p className="text-xs text-muted-foreground">Nie udało się narysować kodu QR. Użyj przycisku „Udostępnij”.</p>;
  if (!svg) return <p className="text-xs text-muted-foreground">Rysuję kod QR…</p>;
  return (
    <div
      role="img"
      aria-label="Kod QR zaproszenia"
      className="mx-auto w-fit max-w-full rounded-xl bg-white p-2 [&>svg]:h-auto [&>svg]:max-w-full"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

export function inviteMessage(company: string, link: string, email: string, by: string): string {
  return [
    `Cześć! ${by ? `${by} zaprasza` : "Zapraszam"} Cię do firmy „${company}” w aplikacji The BOS.`,
    "",
    "1. Otwórz ten link na telefonie:",
    link,
    "2. Zainstaluj aplikację (na ekranie są 3 proste kroki).",
    `3. Zaloguj się ${email ? `adresem ${email}` : "swoim adresem firmowym"} i stuknij „Dołącz do firmy”.`,
    "",
    "Gdyby coś nie działało, napisz.",
  ].join("\n");
}

export function InviteBox({ organization, by }: { organization: Organization; by: string }) {
  const [email, setEmail] = useState("");
  const [qr, setQr] = useState(false);
  const [note, setNote] = useState("");
  const hint = cleanEmail(email);
  const token = encodeOrganizationInvite(organization, { hint, by });
  const link = organizationInviteLink(token);
  const message = inviteMessage(organization.name, link, hint, by);
  const mail = `mailto:${hint}?subject=${encodeURIComponent(`Zaproszenie do firmy ${organization.name} w The BOS`)}&body=${encodeURIComponent(message)}`;
  const say = (text: string) => setNote(text);
  return (
    <div className="mt-3 space-y-3 rounded-xl bg-muted p-3">
      <label className="block text-xs">
        E-mail pracownika (zalecane)
        <input
          className={`${input} mt-1`}
          type="email"
          inputMode="email"
          autoComplete="off"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="anna@twojafirma.pl"
        />
        <span className="mt-1 block text-muted-foreground">
          {email && !hint ? "To nie wygląda na poprawny adres." : "Pracownik zobaczy ten adres już wpisany przy logowaniu."}
        </span>
      </label>
      <button
        className={`${primary} w-full`}
        onClick={() => void shareText(`Zaproszenie do firmy ${organization.name}`, message).then((r) => say(r === "copied" ? "Skopiowano wiadomość z linkiem. Wklej ją w SMS-ie, komunikatorze lub mailu." : r === "failed" ? "Nie udało się skopiować. Zaznacz link poniżej ręcznie." : ""))}
      >
        Udostępnij zaproszenie
      </button>
      <div className="grid grid-cols-2 gap-2">
        <button className={secondary} onClick={() => void copyText(link).then((ok) => say(ok ? "Skopiowano link." : "Nie udało się skopiować — zaznacz tekst ręcznie."))}>Kopiuj link</button>
        <button className={secondary} onClick={() => setQr((v) => !v)} aria-expanded={qr}>{qr ? "Ukryj kod QR" : "Pokaż kod QR"}</button>
      </div>
      {hint && (
        <a className={`${secondary} flex w-full items-center justify-center`} href={mail}>
          Napisz e-mail do {hint}
        </a>
      )}
      {qr && (
        <div className="space-y-1">
          <QrView text={link} />
          <p className="text-center text-xs text-muted-foreground">Pracownik skanuje go aparatem telefonu. Kod jest gęsty, więc pokaż go na dużym ekranie.</p>
        </div>
      )}
      <p className="rounded-lg border border-amber-500/60 p-2 text-xs">
        Pamiętaj: udostępnij też folder firmy w OneDrive/SharePoint temu adresowi (z prawem edycji). Samo zaproszenie nie daje dostępu do plików.
      </p>
      <details className="text-xs">
        <summary className="min-h-11 cursor-pointer py-3">Sam kod (gdyby link nie działał)</summary>
        <textarea readOnly className="min-h-20 w-full rounded-md border bg-background p-2 text-xs" value={token} aria-label="Kod zaproszenia" onFocus={(e) => e.target.select()} />
        <button className={`${secondary} mt-2 w-full`} onClick={() => void copyText(token).then((ok) => say(ok ? "Skopiowano kod." : "Nie udało się skopiować — zaznacz tekst ręcznie."))}>Kopiuj kod</button>
      </details>
      {note && <p role="status" className="text-xs">{note}</p>}
    </div>
  );
}

/** For the owner: one link the company's IT person opens once, so employees never meet "administrator approval required". */
export function ConsentBox({ company }: { company: string }) {
  const links = { onedrive: adminConsentUrl(), sharepoint: adminConsentUrl({ sharePoint: true }) };
  const [note, setNote] = useState("");
  if (!links.onedrive) return null;
  const text = consentMessage(links, company);
  return (
    <details className="rounded-2xl border bg-card p-3 text-sm shadow-sm">
      <summary className="min-h-11 cursor-pointer py-3 font-medium">Dla informatyka: jednorazowa zgoda administratora</summary>
      <p className="text-xs text-muted-foreground">
        Gdy w firmie pracownicy widzą „Potrzebna zgoda administratora”, wyślij informatykowi tę wiadomość. Po jego zatwierdzeniu (raz dla całej firmy) nikt już o to nie zapyta.
      </p>
      <button
        className={`${primary} mt-2 w-full`}
        onClick={() => void shareText("Zgoda dla aplikacji The BOS", text).then((r) => setNote(r === "copied" ? "Skopiowano wiadomość dla informatyka." : r === "failed" ? "Nie udało się skopiować. Skopiuj linki poniżej." : ""))}
      >
        Wyślij wiadomość do informatyka
      </button>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button className={secondary} onClick={() => void copyText(links.onedrive).then((ok) => setNote(ok ? "Skopiowano link (OneDrive)." : "Nie udało się skopiować."))}>Kopiuj link: OneDrive</button>
        <button className={secondary} onClick={() => void copyText(links.sharepoint).then((ok) => setNote(ok ? "Skopiowano link (SharePoint)." : "Nie udało się skopiować."))}>Kopiuj link: SharePoint</button>
      </div>
      {note && <p role="status" className="mt-2 text-xs">{note}</p>}
    </details>
  );
}
