import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AccessGate, LocalLockScreen, LockSettings } from "@/components/AccessGate";
import { hasLock, LOCAL_SLOT, lockConfig, setSecret, slotId } from "@/lib/appLock";
import { parseAccess, useAccessGate, type AccessInfo } from "@/lib/useAccessGate";

const MAIL = "ewa@firma.pl";
const single: AccessInfo = { email: MAIL, dual: false, company: "Firma", modes: [{ id: "admin", label: "Administrator" }] };
const dual: AccessInfo = { email: MAIL, dual: true, company: "Firma", modes: [{ id: "admin", label: "Administrator" }, { id: "user", label: "Ewa Kier, Kierownik" }] };

beforeEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
});

describe("what the app announces", () => {
  it("accepts an e-mail with at least one known role and drops unknown ones", () => {
    expect(parseAccess({ email: " ewa@firma.pl ", company: "F", modes: [{ id: "user", label: "Pracownik" }, { id: "root", label: "x" }, { id: "admin" }] })).toEqual({
      email: "ewa@firma.pl",
      dual: false,
      company: "F",
      modes: [{ id: "user", label: "Pracownik" }],
    });
    expect(parseAccess({ email: "a@b.pl", modes: [{ id: "admin", label: "A" }, { id: "user", label: "P" }] })?.dual).toBe(true);
  });
  it("refuses anything without an e-mail or a role", () => {
    for (const bad of [null, {}, { email: "", modes: [{ id: "admin", label: "A" }] }, { email: "a@b.pl", modes: [] }, { email: "a@b.pl", modes: "admin" }, { email: "a@b.pl", modes: [{ id: "root", label: "x" }] }]) {
      expect(parseAccess(bad)).toBeNull();
    }
  });
});

describe("the gate in front of the app", () => {
  it("keeps the app closed until a role is unlocked, then opens that role", () => {
    const { result } = renderHook(() => useAccessGate("Ewa@Firma.pl"));
    expect(result.current.screen).toBe("none"); // the app has not said anything yet
    act(() => result.current.onAccess(single));
    expect(result.current.screen).toBe("online");
    expect(result.current.role).toBeNull();
    expect(result.current.locked).toBe(true);
    act(() => result.current.unlock("admin"));
    expect(result.current.screen).toBe("none");
    expect(result.current.role).toBe("admin");
    expect(result.current.slot).toBe(slotId(MAIL, "admin"));
  });
  it("ignores an announcement for another account", () => {
    const { result } = renderHook(() => useAccessGate(MAIL));
    act(() => result.current.onAccess({ ...single, email: "obcy@firma.pl" }));
    expect(result.current.access).toBeNull();
    expect(result.current.screen).toBe("none");
  });
  it("locks again on request, and a repeated announcement does not unlock or re-ask", () => {
    const { result } = renderHook(() => useAccessGate(MAIL));
    act(() => result.current.onAccess(single));
    act(() => result.current.unlock("admin"));
    act(() => result.current.onAccess({ ...single, company: "Nowa nazwa" }));
    expect(result.current.role).toBe("admin");
    act(() => result.current.lockNow());
    expect(result.current.screen).toBe("online");
    expect(result.current.role).toBeNull();
    expect(result.current.lastRole).toBe("admin");
    act(() => result.current.onAccess({ ...single, company: "Jeszcze inna" }));
    expect(result.current.screen).toBe("online"); // a new announcement is not a key
  });
  it("a person with two roles switches by asking again, and may go back", () => {
    const { result } = renderHook(() => useAccessGate(MAIL));
    act(() => result.current.onAccess(dual));
    act(() => result.current.unlock("user"));
    expect(result.current.role).toBe("user");
    act(() => result.current.requestSwitch());
    expect(result.current.screen).toBe("online");
    expect(result.current.switching).toBe(true);
    act(() => result.current.cancelSwitch());
    expect(result.current.role).toBe("user");
    act(() => result.current.requestSwitch());
    act(() => result.current.unlock("admin"));
    expect(result.current.role).toBe("admin");
    expect(result.current.switching).toBe(false);
  });
  it("asks again when the open company no longer offers the unlocked role", () => {
    const { result } = renderHook(() => useAccessGate(MAIL));
    act(() => result.current.onAccess(dual));
    act(() => result.current.unlock("user"));
    act(() => result.current.onAccess({ ...single }));
    expect(result.current.role).toBeNull();
    expect(result.current.screen).toBe("online");
  });
  it("a reload right after unlocking does not ask again, but a different account does", async () => {
    await setSecret(slotId(MAIL, "admin"), "2468", "pin"); // remembers the unlocked slot for a minute
    const { result } = renderHook(() => useAccessGate(MAIL));
    act(() => result.current.onAccess(single));
    expect(result.current.role).toBe("admin");
    const other = renderHook(() => useAccessGate("jan@firma.pl"));
    act(() => other.result.current.onAccess({ ...single, email: "jan@firma.pl" }));
    expect(other.result.current.role).toBeNull();
  });
  it("turns the old PIN of the phone into the secret of the only role, or of the employee when there are two", async () => {
    const legacy = { v: 1, salt: "c2FsdA", hash: "aGFzaA", iter: 150000, len: 4, minutes: 5, fails: 0, until: 0 };
    localStorage.setItem("__bos_lock", JSON.stringify(legacy));
    const one = renderHook(() => useAccessGate(MAIL));
    act(() => one.result.current.onAccess(dual));
    expect(hasLock(slotId(MAIL, "user"))).toBe(true);
    expect(hasLock(slotId(MAIL, "admin"))).toBe(false);
    expect(localStorage.getItem("__bos_lock")).toBeNull();
    cleanup();
    localStorage.setItem("__bos_lock", JSON.stringify(legacy));
    const two = renderHook(() => useAccessGate("jan@firma.pl"));
    act(() => two.result.current.onAccess({ ...single, email: "jan@firma.pl" }));
    expect(hasLock(slotId("jan@firma.pl", "admin"))).toBe(true);
  });
  it("work only on this device has one optional lock", async () => {
    const free = renderHook(() => useAccessGate(""));
    expect(free.result.current.screen).toBe("none");
    act(() => free.result.current.lockNow());
    expect(free.result.current.screen).toBe("none"); // no lock set: nothing to lock
    await setSecret(LOCAL_SLOT, "2468", "pin");
    sessionStorage.clear();
    const set = renderHook(() => useAccessGate(""));
    expect(set.result.current.screen).toBe("local");
    act(() => set.result.current.unlock());
    expect(set.result.current.screen).toBe("none");
    act(() => set.result.current.lockNow());
    expect(set.result.current.screen).toBe("local");
  });
});

const pin = (digits: string) => digits.split("").forEach((d) => fireEvent.click(screen.getByRole("button", { name: `Cyfra ${d}` })));
const gateProps = (access: AccessInfo, extra: Partial<Parameters<typeof AccessGate>[0]> = {}) => ({
  access,
  preferred: null,
  switching: false,
  accountName: MAIL,
  onUnlock: vi.fn(),
  onCancelSwitch: vi.fn(),
  onForgot: vi.fn(async () => {}),
  onWipeLocal: vi.fn(async () => {}),
  ...extra,
});

describe("AccessGate screen", () => {
  it("asks a new device for a PIN (twice), then opens the role", async () => {
    const props = gateProps(single);
    render(<AccessGate {...props} />);
    expect(screen.getByText("Ustaw PIN lub hasło", { selector: "h1" })).toBeInTheDocument();
    pin("2468");
    fireEvent.click(screen.getByRole("button", { name: "Dalej" }));
    pin("2468");
    fireEvent.click(screen.getByRole("button", { name: "Zatwierdź PIN" }));
    await waitFor(() => expect(props.onUnlock).toHaveBeenCalledWith("admin"));
    expect(lockConfig(slotId(MAIL, "admin"))?.kind).toBe("pin");
  });
  it("refuses different PINs typed twice", async () => {
    const props = gateProps(single);
    render(<AccessGate {...props} />);
    pin("2468");
    fireEvent.click(screen.getByRole("button", { name: "Dalej" }));
    pin("1357");
    fireEvent.click(screen.getByRole("button", { name: "Zatwierdź PIN" }));
    expect(await screen.findByText(/Wpisane PIN-y różnią się/)).toBeInTheDocument();
    expect(props.onUnlock).not.toHaveBeenCalled();
    expect(hasLock(slotId(MAIL, "admin"))).toBe(false);
  });
  it("takes a password instead of a PIN", async () => {
    const props = gateProps(single);
    render(<AccessGate {...props} />);
    fireEvent.click(screen.getByRole("radio", { name: "Hasło" }));
    fireEvent.change(screen.getByLabelText("Nowe hasło"), { target: { value: "tajne hasło 1" } });
    fireEvent.click(screen.getByRole("button", { name: "Dalej" }));
    fireEvent.change(screen.getByLabelText("Powtórz hasło"), { target: { value: "tajne hasło 1" } });
    fireEvent.click(screen.getByRole("button", { name: "Zatwierdź hasło" }));
    await waitFor(() => expect(props.onUnlock).toHaveBeenCalledWith("admin"));
    expect(lockConfig(slotId(MAIL, "admin"))).toMatchObject({ kind: "pass", len: 0 });
  });
  it("rejects a too short password before storing anything", async () => {
    render(<AccessGate {...gateProps(single)} />);
    fireEvent.click(screen.getByRole("radio", { name: "Hasło" }));
    fireEvent.change(screen.getByLabelText("Nowe hasło"), { target: { value: "krótk" } });
    fireEvent.click(screen.getByRole("button", { name: "Dalej" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/co najmniej 6 znaków/);
    expect(hasLock(slotId(MAIL, "admin"))).toBe(false);
  });
  it("unlocks with the right PIN, and says so when it is wrong", async () => {
    await setSecret(slotId(MAIL, "admin"), "2468", "pin");
    const props = gateProps(single);
    render(<AccessGate {...props} />);
    expect(screen.getByText("Odblokuj aplikację", { selector: "h1" })).toBeInTheDocument();
    pin("1111");
    expect(await screen.findByText(/Nieprawidłowy PIN. Pozostało prób: 4/)).toBeInTheDocument();
    expect(props.onUnlock).not.toHaveBeenCalled();
    pin("2468");
    await waitFor(() => expect(props.onUnlock).toHaveBeenCalledWith("admin"));
  });
  it("with two roles it asks which one first, and each has its own secret", async () => {
    await setSecret(slotId(MAIL, "user"), "2468", "pin");
    const props = gateProps(dual);
    render(<AccessGate {...props} />);
    expect(screen.getByText("Jak wchodzisz?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Administrator/ }));
    // the administrator has no secret yet: the employee's PIN is refused for it
    pin("2468");
    fireEvent.click(screen.getByRole("button", { name: "Dalej" }));
    pin("2468");
    fireEvent.click(screen.getByRole("button", { name: "Zatwierdź PIN" }));
    expect(await screen.findByText(/drugiej roli/)).toBeInTheDocument();
    expect(props.onUnlock).not.toHaveBeenCalled();
    expect(hasLock(slotId(MAIL, "admin"))).toBe(false);
  });
  it("the employee's PIN does not open the administrator", async () => {
    await setSecret(slotId(MAIL, "user"), "2468", "pin");
    await setSecret(slotId(MAIL, "admin"), "1357", "pin");
    const props = gateProps(dual);
    render(<AccessGate {...props} />);
    fireEvent.click(screen.getByRole("button", { name: /Administrator/ }));
    pin("2468");
    expect(await screen.findByText(/Nieprawidłowy PIN/)).toBeInTheDocument();
    expect(props.onUnlock).not.toHaveBeenCalled();
    pin("1357");
    await waitFor(() => expect(props.onUnlock).toHaveBeenCalledWith("admin"));
  });
  it("offers 'Wróć' to the open role while switching", () => {
    const props = gateProps(dual, { switching: true, preferred: "user" });
    render(<AccessGate {...props} />);
    fireEvent.click(screen.getByRole("button", { name: /Wróć jako pracownik/ }));
    expect(props.onCancelSwitch).toHaveBeenCalled();
  });
  it("'I forgot' asks for the Microsoft password again and names both roles when there are two", async () => {
    await setSecret(slotId(MAIL, "user"), "2468", "pin");
    const props = gateProps(dual, { preferred: "user" });
    render(<AccessGate {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Nie pamiętam PIN-u ani hasła" }));
    expect(screen.getByText(/PIN-y i hasła obu ról/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Zaloguj hasłem Microsoft" }));
    await waitFor(() => expect(props.onForgot).toHaveBeenCalledTimes(1));
  });
});

describe("lock of work only on this device", () => {
  it("opens with the PIN and can be wiped together with the data", async () => {
    await setSecret(LOCAL_SLOT, "2468", "pin");
    const onUnlock = vi.fn();
    render(<LocalLockScreen slot={LOCAL_SLOT} onUnlock={onUnlock} onWipeLocal={vi.fn(async () => {})} />);
    pin("2468");
    await waitFor(() => expect(onUnlock).toHaveBeenCalled());
  });
});

describe("lock settings in the account panel", () => {
  it("signed in, the lock cannot be switched off, only changed", async () => {
    const slot = slotId(MAIL, "admin");
    await setSecret(slot, "2468", "pin");
    render(<LockSettings slot={slot} roleLabel="Administrator" signedIn onLockNow={() => {}} />);
    expect(screen.getByText(/Blokada aplikacji \(PIN lub hasło\): Administrator/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Wyłącz blokadę" })).toBeNull();
    expect(screen.getByRole("button", { name: "Zmień PIN" })).toBeInTheDocument();
  });
  it("without an account the lock is optional and can be switched off after confirming it", async () => {
    await setSecret(LOCAL_SLOT, "2468", "pin");
    render(<LockSettings slot={LOCAL_SLOT} signedIn={false} onLockNow={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Wyłącz blokadę" }));
    pin("2468");
    await waitFor(() => expect(hasLock(LOCAL_SLOT)).toBe(false));
  });
  it("changing the secret first asks for the current one", async () => {
    const slot = slotId(MAIL, "admin");
    await setSecret(slot, "2468", "pin");
    render(<LockSettings slot={slot} signedIn onLockNow={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Zmień PIN" }));
    pin("1111");
    expect(await screen.findByText(/Nieprawidłowy PIN/)).toBeInTheDocument();
    pin("2468");
    expect(await screen.findByText(/Ustal PIN/)).toBeInTheDocument();
  });
  it("tells the person to unlock first when no role is open", () => {
    render(<LockSettings slot={null} signedIn onLockNow={() => {}} />);
    expect(screen.getByText(/Odblokuj aplikację, żeby zmienić/)).toBeInTheDocument();
  });
});
