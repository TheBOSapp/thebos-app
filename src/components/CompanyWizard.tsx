// Creating a company or joining an existing one. The first step is always the same question:
// where does the company's data live (OneDrive, SharePoint or a company server)? The place is connected and checked
// first; only then come the name and the person's own title. The app opens already inside that place, so everything
// entered afterwards is saved there at once.
import { useState, type ReactNode } from "react";
import { useBackLayer } from "@/lib/backLayers";
import { listBusinesses, readDocs } from "@/lib/bosData";
import {
  newCompanyHandoff,
  organizationWorkspace,
  readInvite,
  rememberHandoff,
  serverCompanyId,
  titleOf,
  titleProblem,
  type Organization,
  type OrganizationMode,
  type ParsedInvite,
  type TitleChoice,
} from "@/lib/cloudCore";
import {
  checkServer,
  createCompanyFolder,
  findCompanies,
  getDriveRoot,
  getOneDriveRoot,
  listOneDriveFolders,
  listSiteDrives,
  recordFileName,
  recordStore,
  resolveShare,
  searchSharePointSites,
  verifyCompanyAccess,
  writeCompanyMarker,
  type DriveItem,
} from "@/lib/cloudStore";
import { SignInRequiredError } from "@/lib/microsoft";
import type { CloudSession, WizardMode } from "@/lib/useCloudSession";
import { alert, focus, link, press, primary, secondary, Screen, Spinner } from "@/components/MicrosoftAuthScreens";
import { TitlePicker } from "@/components/TitlePicker";
import { GuideButton } from "@/components/SetupGuide";
import { guideForPlace } from "@/lib/setupGuide";

const input = `w-full min-h-12 rounded-xl border bg-background px-3 py-2 text-base ${focus}`;
const card = `w-full rounded-2xl border bg-card p-4 text-left shadow-sm ${focus} ${press}`;

/** What the first step produces: a place that was reached and checked. */
export interface Place {
  mode: OrganizationMode;
  /** Shown back to the person: "OneDrive · Główny folder". */
  label: string;
  driveId?: string;
  parentId?: string;
  siteId?: string;
  serverUrl?: string;
  /** Joining only: the companies found there (already shaped as the person's own membership). */
  candidates: Organization[];
}

/** `group` decides the heading above the card: Microsoft cloud, or the company's own server. */
const PLACES: { mode: OrganizationMode; group: "cloud" | "own"; name: string; create: string; join: string }[] = [
  {
    mode: "onedrive",
    group: "cloud",
    name: "OneDrive",
    create: "Najprościej. Folder firmy powstanie na Twoim OneDrive, a Ty udostępnisz go pracownikom.",
    join: "Wklej link do folderu firmy, który ktoś Ci udostępnił.",
  },
  {
    mode: "sharepoint",
    group: "cloud",
    name: "SharePoint",
    create: "Dla zespołów w Microsoft 365. Dane trzyma witryna firmy, a nie prywatne konto jednej osoby.",
    join: "Wybierz witrynę i bibliotekę, w której firma trzyma dane.",
  },
  {
    mode: "server",
    group: "own",
    name: "Serwer firmowy lub dysk sieciowy",
    create: "Własny serwer Twojej firmy (adres zaczynający się od https). Dysk sieciowy, np. Synology, QNAP lub „dysk S:”, podłącza do niego informatyk. Przeglądarka sama nie sięga do takiego dysku.",
    join: "Podaj adres serwera firmy. Adres da Ci informatyk lub właściciel.",
  },
];

const GROUPS: { id: "cloud" | "own"; title: string }[] = [
  { id: "cloud", title: "W chmurze Microsoft (najprościej)" },
  { id: "own", title: "Na serwerze lub dysku firmy (dla informatyka)" },
];

const errorText = (error: unknown) => (error instanceof Error ? error.message : "Operacja nie powiodła się.");

export function CompanyWizard({ session, mode, onClose }: { session: CloudSession; mode: WizardMode; onClose: () => void }) {
  const [view, setView] = useState<WizardMode>(mode);
  const [place, setPlace] = useState<Place | null>(null);
  useBackLayer(place !== null, () => setPlace(null)); // Esc and the system "Cofnij" go back one step of the wizard
  const [intent, setIntent] = useState<"create" | "join">(mode === "join" ? "join" : "create");

  const go = (next: "create" | "join") => {
    setIntent(next);
    setPlace(null);
    setView(next);
  };

  if (view === "start") {
    return (
      <Screen>
        <div className="w-full">
          <h1 className="text-3xl font-semibold tracking-tight">Zacznijmy od firmy</h1>
          <p className="mt-2 text-sm text-muted-foreground">Najpierw wybierzesz, gdzie będą dane firmy. Potem wpiszesz resztę, a wszystko zapisze się od razu.</p>
        </div>
        <button className={card} onClick={() => go("create")}>
          <b className="block text-base">Utwórz nową firmę</b>
          <span className="mt-1 block text-sm text-muted-foreground">Zakładam firmę i zapraszam pracowników.</span>
        </button>
        <button className={card} onClick={() => go("join")}>
          <b className="block text-base">Dołącz do istniejącej firmy</b>
          <span className="mt-1 block text-sm text-muted-foreground">Firma już działa. Mam zaproszenie albo dostęp do jej folderu.</span>
        </button>
        <button className={link} onClick={session.declineWizard}>Na razie pracuję samodzielnie, na koncie osobistym</button>
        <GuideButton initial="wybor">Nie wiem, co wybrać: instrukcja krok po kroku</GuideButton>
      </Screen>
    );
  }

  return place ? (
    <Details key={view} session={session} intent={intent} place={place} onBack={() => setPlace(null)} onClose={onClose} />
  ) : (
    <PlaceStep key={view} session={session} intent={intent} onPlace={setPlace} onClose={mode === "start" ? () => setView("start") : onClose} />
  );
}

/* ---------------------------------------------------------------- step 1: the place */

function Frame(props: { step: 1 | 2; title: string; lead?: string; back: () => void; backLabel: string; children: ReactNode }) {
  return (
    <Screen>
      <div className="w-full">
        <button className={`${link} -ml-3`} onClick={props.back}>‹ {props.backLabel}</button>
        <p className="mt-1 text-sm font-medium text-muted-foreground">Krok {props.step} z 2</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">{props.title}</h1>
        {props.lead && <p className="mt-2 text-sm text-muted-foreground">{props.lead}</p>}
      </div>
      {props.children}
    </Screen>
  );
}

function PlaceStep({ session, intent, onPlace, onClose }: { session: CloudSession; intent: "create" | "join"; onPlace: (p: Place) => void; onClose: () => void }) {
  const account = session.account!;
  const joining = intent === "join";
  const [way, setWay] = useState<"invite" | "place">(joining && session.invite ? "invite" : "place");
  const [kind, setKind] = useState<OrganizationMode | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState<string[] | null>(null);
  // OneDrive
  const [folders, setFolders] = useState<DriveItem[]>([]);
  const [folderId, setFolderId] = useState("");
  const [shareUrl, setShareUrl] = useState("");
  // SharePoint
  const [siteQuery, setSiteQuery] = useState("");
  const [sites, setSites] = useState<{ id: string; displayName?: string; name?: string }[]>([]);
  const [siteId, setSiteId] = useState("");
  const [drives, setDrives] = useState<{ id: string; name: string }[]>([]);
  const [driveId, setDriveId] = useState("");
  // server
  const [serverUrl, setServerUrl] = useState("");
  // invitation
  const [code, setCode] = useState(joining ? session.invite : "");

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setMessage("");
    setConsent(null);
    try {
      await action();
    } catch (error) {
      if (error instanceof SignInRequiredError) {
        setConsent(error.scopes);
        setMessage("Potrzebna jest Twoja zgoda w Microsoft. Wybierz „Nadaj dostęp”, a po powrocie spróbuj jeszcze raz.");
      } else setMessage(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  const siteName = () => sites.find((s) => s.id === siteId)?.displayName || sites.find((s) => s.id === siteId)?.name || "SharePoint";

  /** Reaches the place and checks that the account may use it. */
  async function connect() {
    if (!kind) return setMessage("Wybierz, gdzie mają być dane firmy.");
    await run(async () => {
      if (kind === "server") {
        const url = await checkServer(account, serverUrl);
        const host = new URL(url).host;
        const candidate: Organization = { id: serverCompanyId(url), name: `Firma na ${host}`, mode: "server", role: "member", serverUrl: url };
        return onPlace({ mode: "server", label: `Serwer · ${host}`, serverUrl: url, candidates: joining ? [candidate] : [] });
      }
      if (kind === "sharepoint") {
        if (!siteId || !driveId) throw new Error("Wybierz witrynę SharePoint i bibliotekę dokumentów.");
        const root = await getDriveRoot(account, driveId);
        const label = `SharePoint · ${siteName()} / ${drives.find((d) => d.id === driveId)?.name ?? "dokumenty"}`;
        const candidates = joining ? await candidatesIn(driveId, root, "sharepoint", siteId) : [];
        if (joining && !candidates.length) throw new Error("W tej bibliotece nie ma folderów firm The BOS, do których masz dostęp. Poproś właściciela o udostępnienie folderu firmy.");
        return onPlace({ mode: "sharepoint", label, driveId, parentId: root.id, siteId, candidates });
      }
      // OneDrive
      if (joining && !shareUrl.trim()) throw new Error("Wklej link do folderu firmy (w OneDrive: Udostępnij → Kopiuj link).");
      const item = shareUrl.trim() ? await resolveShare(account, shareUrl) : folderId ? folders.find((f) => f.id === folderId) : await getOneDriveRoot(account);
      const drive = item?.parentReference?.driveId;
      if (!item || !drive) throw new Error("Wybierz poprawny folder OneDrive.");
      if (shareUrl.trim() && !item.folder) throw new Error("Ten link nie wskazuje folderu.");
      const candidates = joining ? await candidatesIn(drive, item, "onedrive") : [];
      if (joining && !candidates.length) throw new Error("To nie wygląda na folder firmy The BOS. Poproś właściciela o link do folderu, który nazywa się „The BOS - nazwa firmy”.");
      onPlace({ mode: "onedrive", label: `OneDrive · ${shareUrl.trim() || folderId ? item.name : "Główny folder"}`, driveId: drive, parentId: item.id, candidates });
    });
  }

  async function candidatesIn(drive: string, parent: Pick<DriveItem, "id" | "name">, mode: OrganizationMode, site?: string): Promise<Organization[]> {
    const found = await findCompanies(account, drive, parent);
    return found.map((c) => ({ id: c.id, name: c.name, mode, role: "member", driveId: c.driveId, folderId: c.folderId, ...(site ? { siteId: site } : {}) }));
  }

  /** The invitation already says where the data is: the place is taken from it and still checked. */
  function checkInvite() {
    return run(async () => {
      let invite: ParsedInvite;
      try {
        invite = readInvite(code);
      } catch (error) {
        throw new Error(errorText(error));
      }
      await verifyCompanyAccess(account, invite.organization);
      const o = invite.organization;
      const where = o.mode === "server" ? `Serwer · ${new URL(o.serverUrl!).host}` : o.mode === "sharepoint" ? "SharePoint" : "OneDrive";
      onPlace({ mode: o.mode, label: where, candidates: [o] });
    });
  }

  return (
    <Frame
      step={1}
      title={joining ? "Gdzie jest firma?" : "Gdzie będą dane firmy?"}
      lead={joining ? "Najpierw połączymy miejsce, w którym firma trzyma dane. Potem wybierzesz swój tytuł." : "To pierwszy krok. Dane są zapisywane od razu w wybranym miejscu, więc nie znikną po wyłączeniu telefonu."}
      back={onClose}
      backLabel="Wstecz"
    >
      <GuideButton initial={joining && way === "invite" ? "onedrive-dolaczam" : guideForPlace(kind, joining)}>Nie wiem, jak to zrobić: instrukcja krok po kroku</GuideButton>
      {joining && (
        <div role="tablist" aria-label="Sposób dołączenia" className="flex w-full gap-1 rounded-xl border bg-muted p-1">
          {([["invite", "Mam zaproszenie"], ["place", "Połącz miejsce danych"]] as const).map(([id, text]) => (
            <button key={id} role="tab" aria-selected={way === id} className={`min-h-11 flex-1 rounded-lg px-2 text-sm font-medium ${focus} ${way === id ? "bg-background shadow-sm" : "text-muted-foreground"}`} onClick={() => { setWay(id); setMessage(""); }}>
              {text}
            </button>
          ))}
        </div>
      )}

      {joining && way === "invite" ? (
        <div className="w-full space-y-3">
          <textarea className={`${input} min-h-28`} value={code} onChange={(e) => setCode(e.target.value)} placeholder="Wklej link lub kod zaproszenia" aria-label="Kod lub link zaproszenia" />
          <button className={primary} disabled={busy || !code.trim()} onClick={() => void checkInvite()}>
            {busy ? <><Spinner />Sprawdzanie…</> : "Połącz i sprawdź"}
          </button>
        </div>
      ) : (
        <div className="w-full space-y-3">
          <div role="radiogroup" aria-label="Miejsce danych firmy" className="space-y-3">
            {GROUPS.map((g) => (
              <div key={g.id} role="group" aria-label={g.title} className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{g.title}</p>
                {PLACES.filter((p) => p.group === g.id).map((p) => (
                  <button key={p.mode} role="radio" aria-checked={kind === p.mode} className={`${card} ${kind === p.mode ? "border-primary ring-2 ring-primary" : ""}`} onClick={() => { setKind(p.mode); setMessage(""); }}>
                    <b className="block text-base">{p.name}</b>
                    <span className="mt-1 block text-sm text-muted-foreground">{joining ? p.join : p.create}</span>
                  </button>
                ))}
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            Nie chcesz korzystać z chmury ani serwera? Wróć i na ekranie wyboru wybierz „Lokalnie na tym urządzeniu”. Dane zostają wtedy tylko w tej przeglądarce, a kopię robisz plikiem (Ustawienia → Firma → Kopia zapasowa).
          </p>

          {kind === "onedrive" && (
            <div className="space-y-2">
              {joining ? (
                <input className={input} value={shareUrl} onChange={(e) => setShareUrl(e.target.value)} placeholder="Link do folderu firmy" aria-label="Link do folderu firmy" inputMode="url" />
              ) : (
                <>
                  <button className={secondary} disabled={busy} onClick={() => void run(async () => setFolders(await listOneDriveFolders(account)))}>Wskaż inny folder (domyślnie: główny)</button>
                  {folders.length > 0 && (
                    <select className={input} value={folderId} onChange={(e) => setFolderId(e.target.value)} aria-label="Folder nadrzędny">
                      <option value="">Główny folder mojego OneDrive</option>
                      {folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                    </select>
                  )}
                  <input className={input} value={shareUrl} onChange={(e) => setShareUrl(e.target.value)} placeholder="albo wklej link do istniejącego folderu" aria-label="Link do folderu" inputMode="url" />
                </>
              )}
            </div>
          )}

          {kind === "sharepoint" && (
            <div className="space-y-2">
              <div className="flex gap-2">
                <input className={input} value={siteQuery} onChange={(e) => setSiteQuery(e.target.value)} placeholder="Nazwa witryny (puste = wszystkie)" aria-label="Szukaj witryny SharePoint" />
                <button
                  className={`${secondary} !w-auto shrink-0`}
                  disabled={busy}
                  onClick={() => void run(async () => {
                    const found = await searchSharePointSites(account, siteQuery);
                    setSites(found);
                    if (!found.length) setMessage("Nie znaleziono witryn. SharePoint wymaga konta firmowego Microsoft 365.");
                  })}
                >
                  Szukaj
                </button>
              </div>
              {sites.length > 0 && (
                <select
                  className={input}
                  value={siteId}
                  aria-label="Witryna SharePoint"
                  onChange={(e) => {
                    const next = e.target.value;
                    setSiteId(next);
                    setDrives([]);
                    setDriveId("");
                    if (next) void run(async () => {
                      const found = await listSiteDrives(account, next);
                      setDrives(found);
                      setDriveId(found[0]?.id ?? "");
                    });
                  }}
                >
                  <option value="">Wybierz witrynę</option>
                  {sites.map((s) => <option key={s.id} value={s.id}>{s.displayName || s.name}</option>)}
                </select>
              )}
              {drives.length > 0 && (
                <select className={input} value={driveId} onChange={(e) => setDriveId(e.target.value)} aria-label="Biblioteka dokumentów">
                  {drives.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              )}
            </div>
          )}

          {kind === "server" && (
            <input className={input} value={serverUrl} onChange={(e) => setServerUrl(e.target.value)} placeholder="https://bos.twojafirma.pl/api" aria-label="Adres serwera firmy" inputMode="url" />
          )}

          {kind && (
            <button className={primary} disabled={busy} onClick={() => void connect()}>
              {busy ? <><Spinner />Łączenie…</> : "Połącz i sprawdź"}
            </button>
          )}
        </div>
      )}

      {message && <p role="alert" className={alert}>{message}</p>}
      {consent && <button className={primary} onClick={() => void session.signInAgain(consent)}>Nadaj dostęp</button>}
    </Frame>
  );
}

/* ---------------------------------------------------------------- step 2: the rest */

function Details({ session, intent, place, onBack, onClose }: { session: CloudSession; intent: "create" | "join"; place: Place; onBack: () => void; onClose: () => void }) {
  const account = session.account!;
  const joining = intent === "join";
  const [name, setName] = useState("");
  const [picked, setPicked] = useState(0);
  const [title, setTitle] = useState<TitleChoice | null>(joining ? { kind: "pozniej" } : null);
  const [copyFrom, setCopyFrom] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState<string[] | null>(null);
  const locals = joining ? [] : listBusinesses(localStorage);
  const candidate = place.candidates[picked];
  const needsName = joining && candidate?.mode === "server";

  async function submit() {
    if (!joining && !name.trim()) return setMessage("Wpisz nazwę firmy.");
    if (needsName && !name.trim()) return setMessage("Wpisz nazwę firmy (taką, jaką widzą wszyscy).");
    if (!title) return setMessage("Wybierz swój tytuł albo „Na razie nie”.");
    const problem = titleProblem(title);
    if (problem) return setMessage(problem);
    const text = titleOf(title);
    setBusy(true);
    setMessage("");
    setConsent(null);
    try {
      if (joining) {
        const organization: Organization = { ...candidate!, ...(needsName ? { name: name.trim() } : {}) };
        setProgress("Łączenie z firmą…");
        await session.joinOrganization(organization, text);
      } else {
        const id = crypto.randomUUID();
        let organization: Organization;
        if (place.mode === "server") {
          organization = { id, name: name.trim(), mode: "server", role: "owner", serverUrl: place.serverUrl!, ...(text ? { title: text } : {}) };
        } else {
          setProgress("Tworzenie folderu firmy…");
          const folder = await createCompanyFolder(account, place.driveId!, place.parentId!, name.trim(), id);
          organization = {
            id,
            name: name.trim(),
            mode: place.mode,
            role: "owner",
            driveId: place.driveId!,
            folderId: folder.id,
            ...(place.siteId ? { siteId: place.siteId } : {}),
            ...(text ? { title: text } : {}),
          };
        }
        const store = recordStore(account, organizationWorkspace(account.homeAccountId, organization));
        const existing = await store.list(); // also checks access and prepares the data folder
        if (copyFrom && !existing.length) {
          setProgress("Kopiowanie danych…");
          const { docs } = readDocs(localStorage);
          const businessId = (JSON.parse(docs[copyFrom]!) as { id: number }).id;
          const accounts = Object.entries(docs).filter(
            ([key, value]) => key.startsWith("acc/") && (JSON.parse(value) as { memb?: { bid: number }[] }).memb?.some((m) => m.bid === businessId),
          );
          for (const [key, value] of [[copyFrom, docs[copyFrom]!] as const, ...accounts]) {
            await store.write(recordFileName(key), { key, value, changedAt: new Date().toISOString() }, null);
          }
        }
        await writeCompanyMarker(account, organization); // lets colleagues join by connecting this folder
        setProgress("Zapisywanie firmy na Twoim koncie…");
        await session.saveProfile((p) => ({ ...p, organizations: [...p.organizations, organization] }));
        rememberHandoff(newCompanyHandoff("create", text, { name: account.name, email: account.username, company: organization.name, org: organization.id }));
        setProgress("Otwieranie firmy…");
        await session.switchWorkspace(organizationWorkspace(account.homeAccountId, organization));
      }
      onClose();
    } catch (error) {
      if (error instanceof SignInRequiredError) {
        setConsent(error.scopes);
        setMessage("Potrzebna jest Twoja zgoda w Microsoft. Wybierz „Nadaj dostęp”, a po powrocie spróbuj jeszcze raz.");
      } else setMessage(errorText(error));
    } finally {
      setBusy(false);
      setProgress("");
    }
  }

  return (
    <Frame step={2} title={joining ? "Dołącz do firmy" : "Nazwa i tytuł"} back={onBack} backLabel="Zmień miejsce danych">
      <p className="w-full rounded-xl border bg-card p-3 text-sm" role="status">
        <span aria-hidden>✓ </span>Połączono: <b>{place.label}</b>
      </p>

      {joining && place.candidates.length > 1 && (
        <div role="radiogroup" aria-label="Firma" className="w-full space-y-2">
          {place.candidates.map((c, i) => (
            <button key={c.id} role="radio" aria-checked={picked === i} className={`${card} ${picked === i ? "border-primary ring-2 ring-primary" : ""}`} onClick={() => setPicked(i)}>
              <b>{c.name}</b>
            </button>
          ))}
        </div>
      )}
      {joining && place.candidates.length === 1 && !needsName && (
        <div className="w-full">
          <p className="text-sm text-muted-foreground">Firma</p>
          <p className="text-2xl font-semibold tracking-tight">{candidate?.name}</p>
        </div>
      )}

      {(!joining || needsName) && (
        <label className="block w-full text-sm font-medium">
          Nazwa firmy
          <input className={`${input} mt-1 font-normal`} value={name} onChange={(e) => setName(e.target.value)} placeholder="np. Kowalski Studio" maxLength={80} autoComplete="off" />
        </label>
      )}

      <TitlePicker value={title} onChange={setTitle} />

      {locals.length > 0 && (
        <label className="block w-full text-sm font-medium">
          Dane na start
          <select className={`${input} mt-1 font-normal`} value={copyFrom} onChange={(e) => setCopyFrom(e.target.value)}>
            <option value="">Pusta firma</option>
            {locals.map((b) => <option key={b.docId} value={b.docId}>Skopiuj: {b.name}</option>)}
          </select>
        </label>
      )}

      <button className={primary} disabled={busy} onClick={() => void submit()}>
        {busy ? <><Spinner />{progress || "Trwa przetwarzanie…"}</> : joining ? "Dołącz do firmy" : "Utwórz firmę"}
      </button>
      <p className="-mt-1 text-xs text-muted-foreground">
        {joining
          ? "Dołączasz jako pracownik, uprawnienia nadaje administrator firmy. Tytuł możesz zmienić później w Zespole."
          : `Po utworzeniu aplikacja otworzy się już w tej firmie. Wszystko, co wpiszesz, zapisuje się od razu w: ${place.label}.`}
      </p>
      {message && <p role="alert" className={alert}>{message}</p>}
      {consent && <button className={primary} onClick={() => void session.signInAgain(consent)}>Nadaj dostęp</button>}
    </Frame>
  );
}
