import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { InviteBox } from "@/components/OrganizationManager";
import { readInvite, type Organization, type PersonOption } from "@/lib/cloudCore";

afterEach(cleanup);

const company: Organization = { id: "o1", name: "Budex", mode: "onedrive", role: "owner", driveId: "d", folderId: "f" };
const people: PersonOption[] = [
  { id: "p1", name: "Anna Nowak", role: "Murarz", email: "anna@budex.pl", invited: "" },
  { id: "p2", name: "Jan Bez Maila", role: "Dźwigowy", email: "", invited: "" },
];
const mailLink = () => screen.getByRole("link", { name: /Napisz e-mail do|Wybierz osobę/ }) as HTMLAnchorElement;
const codeOf = (href: string) => {
  const body = decodeURIComponent(href.split("body=")[1] ?? "");
  return body.slice(body.indexOf("#invite=") + "#invite=".length).split(/\s/)[0]!;
};

describe("okno zaproszenia: jedna wybrana osoba", () => {
  it("bez wyboru nie ma żadnego linku do wysłania", () => {
    render(<InviteBox organization={company} by="Jan Prezes" people={people} />);
    expect(mailLink().getAttribute("aria-disabled")).toBe("true");
    expect((screen.getByRole("button", { name: "Kopiuj wiadomość" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Kopiuj link" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByLabelText("Kod zaproszenia")).toBeNull();
  });

  it("osoba z HR: list zaadresowany tylko do niej, a w kodzie jest jej e-mail, imię i rola", () => {
    const sent = vi.fn();
    render(<InviteBox organization={company} by="Jan Prezes" people={people} onSent={sent} />);
    fireEvent.change(screen.getByLabelText("Osoba z listy HR"), { target: { value: "p1" } });
    const link = mailLink();
    expect(link.getAttribute("href")!.startsWith("mailto:anna@budex.pl?")).toBe(true);
    const invite = readInvite(codeOf(link.getAttribute("href")!));
    expect(invite.hint).toBe("anna@budex.pl");
    expect(invite.person).toEqual({ kind: "hr", name: "Anna Nowak", role: "Murarz" });
    link.addEventListener("click", (e) => e.preventDefault()); // jsdom cannot open a mail program
    fireEvent.click(link);
    expect(sent).toHaveBeenCalledWith("p1", "anna@budex.pl");
  });

  it("osoba z HR bez e-maila jest nieaktywna na liście", () => {
    render(<InviteBox organization={company} by="" people={people} />);
    const option = screen.getByRole("option", { name: /Jan Bez Maila.*brak e-maila w HR/ }) as HTMLOptionElement;
    expect(option.disabled).toBe(true);
  });

  it("inny użytkownik: wymaga nazwy, roli i e-maila; potem zaproszenie ma rolę „Biuro księgowe”", () => {
    render(<InviteBox organization={company} by="Jan Prezes" people={people} />);
    fireEvent.click(screen.getByLabelText(/Innego użytkownika/));
    fireEvent.change(screen.getByPlaceholderText("Biuro Rachunkowe Kowalski"), { target: { value: "Biuro Kowalski" } });
    expect(screen.getByRole("alert").textContent).toMatch(/rolę/);
    fireEvent.change(screen.getByPlaceholderText("Biuro księgowe"), { target: { value: "Biuro księgowe" } });
    expect(screen.getByRole("alert").textContent).toMatch(/e-mail/);
    fireEvent.change(screen.getByPlaceholderText("biuro@rachunkowe.pl"), { target: { value: "Biuro@Rachunkowe.pl" } });
    expect(screen.queryByRole("alert")).toBeNull();
    const invite = readInvite(codeOf(mailLink().getAttribute("href")!));
    expect(invite.hint).toBe("biuro@rachunkowe.pl");
    expect(invite.person).toEqual({ kind: "external", name: "Biuro Kowalski", role: "Biuro księgowe" });
    expect(screen.getByText(/Z innego konta nie da się z niego skorzystać/)).toBeTruthy();
  });

  it("bez listy HR (np. firma nie jest otwarta) działa tylko drugi wariant i mówi dlaczego", () => {
    render(<InviteBox organization={company} by="" people={[]} />);
    expect((screen.getByLabelText(/Pracownika z listy HR/) as HTMLInputElement).disabled).toBe(true);
    expect(screen.getByText(/Lista HR jest dostępna dla firmy, która jest teraz otwarta/)).toBeTruthy();
    expect(screen.getByPlaceholderText("Biuro księgowe")).toBeTruthy();
  });
});
