import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { GuideButton, SetupGuide } from "@/components/SetupGuide";
import { GUIDES } from "@/lib/setupGuide";

afterEach(cleanup);

describe("SetupGuide", () => {
  it("lists every guide collapsed and opens one on tap", () => {
    render(<SetupGuide onClose={() => undefined} />);
    const rows = screen.getAllByRole("button", { expanded: false });
    expect(rows.length).toBe(GUIDES.length);
    fireEvent.click(screen.getByRole("button", { name: /Konto Microsoft: jak je mieć/ }));
    expect(screen.getAllByRole("listitem").length).toBeGreaterThan(3);
    expect(screen.getByText(/account\.microsoft\.com/)).toBeTruthy();
  });

  it("opens straight at the requested topic and closes with Escape", () => {
    const onClose = vi.fn();
    render(<SetupGuide initial="serwer" onClose={onClose} />);
    expect(screen.getByRole("button", { name: /Skopiuj wiadomość/ })).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
  });

  it("ignores an unknown topic", () => {
    render(<SetupGuide initial="nie-ma-takiego" onClose={() => undefined} />);
    expect(screen.queryByRole("button", { expanded: true })).toBeNull();
  });

  it("copies the message for the IT person", async () => {
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    render(<SetupGuide initial="serwer" onClose={() => undefined} />);
    fireEvent.click(screen.getByRole("button", { name: /Skopiuj wiadomość/ }));
    await screen.findByText("Skopiowano");
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining("GET /records"));
  });

  it("GuideButton opens and closes the sheet", () => {
    render(<GuideButton initial="instalacja">Pomoc</GuideButton>);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Pomoc" }));
    expect(screen.getByRole("dialog", { name: "Instrukcja krok po kroku" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "iPhone i iPad" })).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: /Zamknij/ })[0]!);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
