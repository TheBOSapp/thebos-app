import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { Organization } from "@/lib/cloudCore";
import { closeTopLayer, hasLayer } from "@/lib/backLayers";
import { clearHandoff, peekHandoff } from "@/lib/cloudCore";

const store = vi.hoisted(() => ({
  checkServer: vi.fn(async (_a: unknown, url: string) => url.replace(/\/+$/, "")),
  createCompanyFolder: vi.fn(async () => ({ id: "folder-1", name: "x" })),
  findCompanies: vi.fn(async () => [] as unknown[]),
  getDriveRoot: vi.fn(async () => ({ id: "root-1", name: "root" })),
  getOneDriveRoot: vi.fn(async () => ({ id: "od-root", name: "root", parentReference: { driveId: "drive-1" } })),
  listOneDriveFolders: vi.fn(async () => []),
  listSiteDrives: vi.fn(async () => [{ id: "drive-9", name: "Dokumenty" }]),
  recordFileName: (key: string) => `${key}.json`,
  recordStore: vi.fn(() => ({ list: async () => [], write: async () => ({ eTag: "1" }) })),
  resolveShare: vi.fn(async () => ({ id: "shared-1", name: "The BOS - Łąka - 1a2b3c4d", folder: {}, parentReference: { driveId: "drive-2" } })),
  searchSharePointSites: vi.fn(async () => [{ id: "site-1", displayName: "Zespół" }]),
  verifyCompanyAccess: vi.fn(async () => undefined),
  writeCompanyMarker: vi.fn(async () => true),
}));
vi.mock("@/lib/cloudStore", () => store);
vi.mock("@/lib/microsoft", () => ({ SignInRequiredError: class extends Error { scopes: string[] = []; } }));

import { CompanyWizard } from "@/components/CompanyWizard";
import type { CloudSession } from "@/lib/useCloudSession";

const account = { homeAccountId: "h1", name: "Jan Kowalski", username: "jan@firma.pl" };

function fakeSession() {
  const session = {
    account,
    invite: "",
    declineWizard: vi.fn(),
    signInAgain: vi.fn(),
    saveProfile: vi.fn(async (_change: unknown) => undefined),
    switchWorkspace: vi.fn(async () => undefined),
    joinOrganization: vi.fn(async (_o: Organization, _t?: string) => "Firma"),
  };
  return { session, typed: session as unknown as CloudSession };
}

const click = (name: RegExp | string) => fireEvent.click(screen.getByRole("button", { name }));
const radio = (name: RegExp | string) => fireEvent.click(screen.getByRole("radio", { name }));

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  sessionStorage.clear();
  clearHandoff();
  localStorage.clear();
});

describe("creating a company", () => {
  it("Esc and the system Cofnij go back one step of the wizard, not out of it", async () => {
    const { typed } = fakeSession();
    render(<CompanyWizard session={typed} mode="create" onClose={() => {}} />);
    expect(hasLayer()).toBe(false); // on the first step the wizard itself (registered by the shell) is the layer
    radio(/OneDrive/);
    click(/Połącz i sprawdź/);
    await screen.findByText(/Krok 2 z 2/);
    await waitFor(() => expect(hasLayer()).toBe(true)); // the effect runs after the step is on screen
    act(() => void closeTopLayer());
    expect(await screen.findByText(/Krok 1 z 2/)).toBeInTheDocument();
    await waitFor(() => expect(hasLayer()).toBe(false));
  });

  it("starts with the place: nothing is asked about the name before the place is connected", () => {
    const { typed } = fakeSession();
    render(<CompanyWizard session={typed} mode="create" onClose={() => {}} />);
    expect(screen.getByText(/Krok 1 z 2/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Gdzie będą dane firmy/ })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /OneDrive/ })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /SharePoint/ })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Serwer firmowy/ })).toBeInTheDocument();
    expect(screen.queryByLabelText(/Nazwa firmy/)).toBeNull();
  });

  it("separates the Microsoft cloud from the company's own server and mentions working only on this device", () => {
    const { typed } = fakeSession();
    render(<CompanyWizard session={typed} mode="create" onClose={() => {}} />);
    const cloud = screen.getByRole("group", { name: /W chmurze Microsoft/ });
    const own = screen.getByRole("group", { name: /Na serwerze lub dysku firmy/ });
    expect(within(cloud).getAllByRole("radio").map((r) => r.textContent)).toEqual([expect.stringContaining("OneDrive"), expect.stringContaining("SharePoint")]);
    expect(within(own).getAllByRole("radio")).toHaveLength(1);
    expect(within(own).getByRole("radio").textContent).toMatch(/dysk sieciowy/);
    expect(screen.getByText(/Lokalnie na tym urządzeniu/)).toBeInTheDocument();
  });

  it("OneDrive → name and title → folder, marker, profile with the title, switch, hand-off", async () => {
    const { session, typed } = fakeSession();
    const closed = vi.fn();
    render(<CompanyWizard session={typed} mode="create" onClose={closed} />);
    radio(/OneDrive/);
    click(/Połącz i sprawdź/);
    await screen.findByText(/Krok 2 z 2/);
    expect(screen.getByRole("status")).toHaveTextContent(/Połączono: OneDrive · Główny folder/);
    fireEvent.change(screen.getByLabelText(/Nazwa firmy/), { target: { value: "Kowalski Studio" } });
    radio(/Właściciel/);
    click(/Utwórz firmę/);
    await waitFor(() => expect(closed).toHaveBeenCalled());

    expect(store.createCompanyFolder).toHaveBeenCalledWith(account, "drive-1", "od-root", "Kowalski Studio", expect.any(String));
    expect(store.writeCompanyMarker).toHaveBeenCalledTimes(1);
    const change = session.saveProfile.mock.calls[0]![0] as unknown as (p: { organizations: Organization[] }) => { organizations: Organization[] };
    const saved = change({ organizations: [] }).organizations[0]!;
    expect(saved).toMatchObject({ name: "Kowalski Studio", mode: "onedrive", role: "owner", driveId: "drive-1", folderId: "folder-1", title: "Właściciel" });
    expect(session.switchWorkspace).toHaveBeenCalledTimes(1);
    expect(peekHandoff(saved.id)).toMatchObject({ kind: "create", title: "Właściciel", name: "Jan Kowalski", email: "jan@firma.pl" });
  });

  it("'Na razie nie' creates the company without any title", async () => {
    const { session, typed } = fakeSession();
    render(<CompanyWizard session={typed} mode="create" onClose={() => {}} />);
    radio(/OneDrive/);
    click(/Połącz i sprawdź/);
    await screen.findByText(/Krok 2 z 2/);
    fireEvent.change(screen.getByLabelText(/Nazwa firmy/), { target: { value: "Firma" } });
    radio(/Na razie nie/);
    click(/Utwórz firmę/);
    await waitFor(() => expect(session.switchWorkspace).toHaveBeenCalled());
    const change = session.saveProfile.mock.calls[0]![0] as unknown as (p: { organizations: Organization[] }) => { organizations: Organization[] };
    const created = change({ organizations: [] }).organizations[0]!;
    expect(created).not.toHaveProperty("title");
    expect(peekHandoff(created.id)?.title).toBe("");
  });

  it("'Inne' asks for the text and keeps it", async () => {
    const { session, typed } = fakeSession();
    render(<CompanyWizard session={typed} mode="create" onClose={() => {}} />);
    radio(/OneDrive/);
    click(/Połącz i sprawdź/);
    await screen.findByText(/Krok 2 z 2/);
    fireEvent.change(screen.getByLabelText(/Nazwa firmy/), { target: { value: "Firma" } });
    radio(/Inne/);
    click(/Utwórz firmę/);
    expect(await screen.findByRole("alert")).toHaveTextContent(/Wpisz swój tytuł/);
    expect(store.createCompanyFolder).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/Własny tytuł/), { target: { value: "Wspólnik" } });
    click(/Utwórz firmę/);
    await waitFor(() => expect(session.switchWorkspace).toHaveBeenCalled());
    const change = session.saveProfile.mock.calls[0]![0] as unknown as (p: { organizations: Organization[] }) => { organizations: Organization[] };
    expect(change({ organizations: [] }).organizations[0]?.title).toBe("Wspólnik");
  });

  it("requires a choice of title and a name", async () => {
    const { typed } = fakeSession();
    render(<CompanyWizard session={typed} mode="create" onClose={() => {}} />);
    radio(/OneDrive/);
    click(/Połącz i sprawdź/);
    await screen.findByText(/Krok 2 z 2/);
    click(/Utwórz firmę/);
    expect(await screen.findByRole("alert")).toHaveTextContent(/Wpisz nazwę firmy/);
    fireEvent.change(screen.getByLabelText(/Nazwa firmy/), { target: { value: "Firma" } });
    click(/Utwórz firmę/);
    expect(await screen.findByRole("alert")).toHaveTextContent(/Wybierz swój tytuł/);
    expect(store.createCompanyFolder).not.toHaveBeenCalled();
  });

  it("a server needs no folder: the address is checked and the company is registered there", async () => {
    const { session, typed } = fakeSession();
    render(<CompanyWizard session={typed} mode="create" onClose={() => {}} />);
    radio(/Serwer firmowy/);
    fireEvent.change(screen.getByLabelText(/Adres serwera firmy/), { target: { value: "https://bos.firma.pl/api/" } });
    click(/Połącz i sprawdź/);
    await screen.findByText(/Krok 2 z 2/);
    expect(screen.getByRole("status")).toHaveTextContent(/Połączono: Serwer · bos.firma.pl/);
    fireEvent.change(screen.getByLabelText(/Nazwa firmy/), { target: { value: "Firma" } });
    radio(/Prezes/);
    click(/Utwórz firmę/);
    await waitFor(() => expect(session.switchWorkspace).toHaveBeenCalled());
    expect(store.createCompanyFolder).not.toHaveBeenCalled();
    expect(store.writeCompanyMarker).toHaveBeenCalledTimes(1); // no-op for a server inside the real function
    const change = session.saveProfile.mock.calls[0]![0] as unknown as (p: { organizations: Organization[] }) => { organizations: Organization[] };
    expect(change({ organizations: [] }).organizations[0]).toMatchObject({ mode: "server", serverUrl: "https://bos.firma.pl/api", title: "Prezes", role: "owner" });
  });

  it("a place that cannot be reached shows a readable message and does not move on", async () => {
    store.checkServer.mockRejectedValueOnce(new Error("Serwer firmowy odmówił dostępu temu kontu."));
    const { typed } = fakeSession();
    render(<CompanyWizard session={typed} mode="create" onClose={() => {}} />);
    radio(/Serwer firmowy/);
    fireEvent.change(screen.getByLabelText(/Adres serwera firmy/), { target: { value: "https://bos.firma.pl/api" } });
    click(/Połącz i sprawdź/);
    expect(await screen.findByRole("alert")).toHaveTextContent(/odmówił dostępu/);
    expect(screen.queryByText(/Krok 2 z 2/)).toBeNull();
  });
});

describe("joining a company", () => {
  it("connects the place first, finds the company by its folder and joins with the chosen title", async () => {
    store.findCompanies.mockResolvedValueOnce([{ driveId: "drive-2", folderId: "shared-1", id: "uuid-1", name: "Łąka", marked: true }]);
    const { session, typed } = fakeSession();
    render(<CompanyWizard session={typed} mode="join" onClose={() => {}} />);
    expect(screen.getByRole("heading", { name: /Gdzie jest firma/ })).toBeInTheDocument();
    radio(/OneDrive/);
    fireEvent.change(screen.getByLabelText(/Link do folderu firmy/), { target: { value: "https://firma-my.sharepoint.com/x" } });
    click(/Połącz i sprawdź/);
    await screen.findByText(/Krok 2 z 2/);
    expect(screen.getByText("Łąka")).toBeInTheDocument();
    radio(/Inne/);
    fireEvent.change(screen.getByLabelText(/Własny tytuł/), { target: { value: "Księgowa" } });
    click(/Dołącz do firmy/);
    await waitFor(() => expect(session.joinOrganization).toHaveBeenCalled());
    const [organization, title] = session.joinOrganization.mock.calls[0]!;
    expect(organization).toMatchObject({ id: "uuid-1", name: "Łąka", mode: "onedrive", role: "member", driveId: "drive-2", folderId: "shared-1" });
    expect(title).toBe("Księgowa");
  });

  it("says what to do when the folder is not a company folder", async () => {
    store.findCompanies.mockResolvedValueOnce([]);
    const { typed } = fakeSession();
    render(<CompanyWizard session={typed} mode="join" onClose={() => {}} />);
    radio(/OneDrive/);
    fireEvent.change(screen.getByLabelText(/Link do folderu firmy/), { target: { value: "https://x.test/f" } });
    click(/Połącz i sprawdź/);
    expect(await screen.findByRole("alert")).toHaveTextContent(/nie wygląda na folder firmy/);
  });

  it("an invitation brings the place with it; the title is optional and defaults to none", async () => {
    const { encodeOrganizationInvite } = await import("@/lib/cloudCore");
    const code = encodeOrganizationInvite({ id: "1", name: "Łąka", mode: "onedrive", role: "owner", driveId: "d", folderId: "f" });
    const { session, typed } = fakeSession();
    render(<CompanyWizard session={typed} mode="join" onClose={() => {}} />);
    fireEvent.click(screen.getByRole("tab", { name: /Mam zaproszenie/ }));
    fireEvent.change(screen.getByLabelText(/Kod lub link zaproszenia/), { target: { value: code } });
    click(/Połącz i sprawdź/);
    await screen.findByText(/Krok 2 z 2/);
    expect(store.verifyCompanyAccess).toHaveBeenCalled();
    click(/Dołącz do firmy/);
    await waitFor(() => expect(session.joinOrganization).toHaveBeenCalled());
    expect(session.joinOrganization.mock.calls[0]![1]).toBe("");
  });

  it("a garbled invitation is refused with a readable message", async () => {
    const { typed } = fakeSession();
    render(<CompanyWizard session={typed} mode="join" onClose={() => {}} />);
    fireEvent.click(screen.getByRole("tab", { name: /Mam zaproszenie/ }));
    fireEvent.change(screen.getByLabelText(/Kod lub link zaproszenia/), { target: { value: "to nie jest kod" } });
    click(/Połącz i sprawdź/);
    expect(await screen.findByRole("alert")).toHaveTextContent(/nieprawidłowy lub uszkodzony/);
  });
});

describe("first run", () => {
  it("offers create, join, and 'work alone for now' (which is remembered)", () => {
    const { session, typed } = fakeSession();
    render(<CompanyWizard session={typed} mode="start" onClose={() => {}} />);
    expect(screen.getByRole("heading", { name: /Zacznijmy od firmy/ })).toBeInTheDocument();
    click(/Na razie pracuję sam/);
    expect(session.declineWizard).toHaveBeenCalled();
  });
  it("'Utwórz nową firmę' leads straight to the place question", () => {
    const { typed } = fakeSession();
    render(<CompanyWizard session={typed} mode="start" onClose={() => {}} />);
    click(/Utwórz nową firmę/);
    expect(screen.getByRole("heading", { name: /Gdzie będą dane firmy/ })).toBeInTheDocument();
  });
});
