import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminConfirm } from "@/components/AccessGate";
import { setSecret, slotId } from "@/lib/appLock";
import { useAdminConfirm } from "@/lib/useAdminConfirm";

const MAIL = "ewa@firma.pl";
const SLOT = slotId(MAIL, "admin");
const pin = (digits: string) => digits.split("").forEach((d) => fireEvent.click(screen.getByRole("button", { name: `Cyfra ${d}` })));

beforeEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
});

const hook = (email: string, send = vi.fn()) => {
  const view = renderHook((p: { email: string; context: string }) => useAdminConfirm(p.email, p.context, send), {
    initialProps: { email, context: "app|admin" },
  });
  return { ...view, send };
};

describe("asking for the administrator's secret before changes are reverted", () => {
  it("says no at once when the administrator role is not open or has no secret", () => {
    const notAdmin = hook("");
    act(() => notAdmin.result.current.ask("a"));
    expect(notAdmin.send).toHaveBeenCalledWith("a", false);
    expect(notAdmin.result.current.pending).toBeNull();

    const noSecret = hook(MAIL);
    act(() => noSecret.result.current.ask("b"));
    expect(noSecret.send).toHaveBeenCalledWith("b", false);
    expect(noSecret.result.current.pending).toBeNull();
  });

  it("asks, and answers once with the person's decision", async () => {
    await setSecret(SLOT, "2468", "pin");
    const h = hook(MAIL);
    act(() => h.result.current.ask("c"));
    expect(h.result.current.pending).toEqual({ nonce: "c", slot: SLOT });
    expect(h.send).not.toHaveBeenCalled();
    act(() => h.result.current.approve());
    expect(h.send).toHaveBeenCalledTimes(1);
    expect(h.send).toHaveBeenCalledWith("c", true);
    act(() => h.result.current.cancel());
    expect(h.send).toHaveBeenCalledTimes(1);
  });

  it("drops the question with a no when the screen or role changes", async () => {
    await setSecret(SLOT, "2468", "pin");
    const h = hook(MAIL);
    act(() => h.result.current.ask("d"));
    h.rerender({ email: "", context: "app|" });
    await waitFor(() => expect(h.result.current.pending).toBeNull());
    expect(h.send).toHaveBeenCalledTimes(1);
    expect(h.send).toHaveBeenCalledWith("d", false);
  });

  it("accepts only the right PIN", async () => {
    await setSecret(SLOT, "2468", "pin");
    const onOk = vi.fn();
    const onCancel = vi.fn();
    render(<AdminConfirm slot={SLOT} onOk={onOk} onCancel={onCancel} />);
    expect(screen.getByRole("heading", { name: "Potwierdź jako administrator" })).toBeTruthy();
    pin("1111");
    await waitFor(() => expect(screen.getByText(/Nieprawidłowy PIN/)).toBeTruthy());
    expect(onOk).not.toHaveBeenCalled();
    pin("2468");
    await waitFor(() => expect(onOk).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole("button", { name: "Anuluj" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
