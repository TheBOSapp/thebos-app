import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { askAboutCompany, mayOpenWizard } from "@/lib/entryFlow";
import { BackButton, ChooseModeScreen } from "@/components/MicrosoftAuthScreens";
import { InviteEntryScreen, InviteWelcomeScreen } from "@/components/AccessScreens";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("decyzje przy wejściu zależą od danych, nie od flag", () => {
  it("pytanie o firmę wraca przy każdym wejściu, dopóki konto nie ma firmy", () => {
    expect(askAboutCompany(0, false)).toBe(true);
    expect(askAboutCompany(0, false)).toBe(true); // drugie wejście: to samo, bo nic nie jest zapamiętane
    expect(askAboutCompany(1, false)).toBe(false);
    expect(askAboutCompany(0, true)).toBe(false);
  });
  it("osoba z zaproszeniem może tylko dołączyć: tworzenie organizacji jest zablokowane", () => {
    expect(mayOpenWizard("create", true)).toBe(false);
    expect(mayOpenWizard("start", true)).toBe(false);
    expect(mayOpenWizard("join", true)).toBe(true);
    expect(mayOpenWizard("create", false)).toBe(true);
    expect(mayOpenWizard("start", false)).toBe(true);
  });
});

describe("ekran „Mam zaproszenie do firmy”", () => {
  it("ma wyraźne „Cofnij” i nie ma żadnej drogi do tworzenia firmy", () => {
    const back = vi.fn();
    render(<InviteEntryScreen onBack={back} />);
    fireEvent.click(screen.getByRole("button", { name: "Cofnij" }));
    expect(back).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/Utwórz/i)).toBeNull();
    expect(screen.getByText(/pozwala tylko dołączyć/i)).toBeTruthy();
  });
  it("zły kod pokazuje błąd i niczego nie zapamiętuje", () => {
    render(<InviteEntryScreen onBack={() => undefined} />);
    fireEvent.change(screen.getByLabelText("Zaproszenie do firmy"), { target: { value: "bzdura" } });
    fireEvent.click(screen.getByRole("button", { name: "Dalej" }));
    expect(screen.getByRole("alert").textContent).toMatch(/nieprawidłowy|uszkodzony|rozpoznano/i);
    expect(localStorage.getItem("__bos_invite")).toBeNull();
  });
  it("„Dalej” jest nieaktywne dla pustego pola", () => {
    render(<InviteEntryScreen onBack={() => undefined} />);
    expect((screen.getByRole("button", { name: "Dalej" }) as HTMLButtonElement).disabled).toBe(true);
  });
  it("kafelek na ekranie wyboru otwiera ten ekran, a pod kafelkami nie ma już rozwijanej sekcji", () => {
    const open = vi.fn();
    render(<ChooseModeScreen accountName="" onOnline={async () => undefined} onLocal={() => undefined} onInvite={open} invited={false} />);
    expect(screen.queryByLabelText("Zaproszenie do firmy")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Mam zaproszenie do firmy/ }));
    expect(open).toHaveBeenCalledTimes(1);
  });
  it("na ekranie zaproszenia przed logowaniem „Cofnij” jest na górze i odrzuca zaproszenie", () => {
    const skip = vi.fn();
    render(<InviteWelcomeScreen code="nieczytelny" onLogin={async () => undefined} onSkip={skip} />);
    fireEvent.click(screen.getByRole("button", { name: "Cofnij" }));
    expect(skip).toHaveBeenCalledTimes(1);
  });
  it("BackButton ma zawsze ten sam napis", () => {
    render(<BackButton onClick={() => undefined} />);
    expect(screen.getByRole("button", { name: "Cofnij" }).textContent).toContain("Cofnij");
  });
});
