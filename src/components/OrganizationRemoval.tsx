// Notices about a company that left the account: removed for everybody ("Usuń organizację"), only for this person ("Opuść firmę"),
// or found missing because its owner deleted it. They live in the shell because the app view is closed while a company is removed.
import { useState } from "react";
import type { CloudSession } from "@/lib/useCloudSession";

const primary = "min-h-11 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm hover:opacity-90 disabled:opacity-50 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";
const secondary = "min-h-11 rounded-xl border bg-background px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";
const danger = "min-h-11 rounded-xl bg-destructive px-4 py-2 text-sm font-semibold text-destructive-foreground disabled:opacity-50 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

function Card({ title, children, label }: { title: string; children: React.ReactNode; label: string }) {
  return (
    <div className="fixed inset-0 z-[68] flex items-end justify-center bg-black/40 p-3 sm:items-center" role="alertdialog" aria-modal="true" aria-label={label}>
      <div className="max-h-[90vh] w-full max-w-md space-y-3 overflow-y-auto rounded-2xl border bg-card p-4 text-sm text-card-foreground shadow-xl">
        <h2 className="text-base font-semibold">{title}</h2>
        {children}
      </div>
    </div>
  );
}

/** Shown after a company has been removed from this account (and, for "deleted", from the cloud). */
export function RemovedNotice({ session }: { session: CloudSession }) {
  const { removed } = session;
  if (!removed) return null;
  return (
    <Card title={removed.kind === "deleted" ? `Organizacja „${removed.name}” została usunięta` : `Firma „${removed.name}” zniknęła z Twojej listy`} label="Firma usunięta">
      {removed.kind === "deleted" ? (
        removed.cloud?.server ? (
          <p>
            Firma zniknęła z Twojej listy i z tego urządzenia. <b>Dane na serwerze firmowym zostały tam, gdzie były</b>: aplikacja nie ma uprawnień do ich usunięcia, usunąć je musi administrator serwera.
          </p>
        ) : (
          <p>
            Foldery firmy{removed.cloud?.confidential ? " (także folder poufny)" : ""} w OneDrive / SharePoint trafiły do kosza Microsoft, gdzie administrator może je jeszcze przywrócić przez pewien czas. Z Twojej listy i z tego urządzenia firma zniknęła.
          </p>
        )
      ) : (
        <p>Dane firmy zostają u jej właściciela i u pozostałych osób. Z tego urządzenia zniknęły jej kopie.</p>
      )}
      {removed.kind === "deleted" && <p className="text-xs text-muted-foreground">Osoby z firmy zobaczą komunikat i będą mogły usunąć ją ze swojej listy przy najbliższym otwarciu aplikacji.</p>}
      <button className={`${primary} w-full`} onClick={session.dismissRemoved}>OK</button>
    </Card>
  );
}

/** The open company's folder is gone: its owner deleted it, or the link no longer works. Nothing is removed without the person's decision. */
export function MissingOrganizationNotice({ session }: { session: CloudSession }) {
  const { missing } = session;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!missing) return null;
  async function drop() {
    setBusy(true);
    setError(null);
    try {
      await session.dropMissing();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Operacja nie powiodła się.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card title={`Firma „${missing.name}” nie jest już dostępna`} label="Firma niedostępna">
      <p>
        Jej folder nie istnieje w OneDrive / SharePoint. Najczęściej oznacza to, że właściciel usunął organizację. Możesz usunąć ją ze swojej listy i z tego urządzenia.
      </p>
      <p className="text-xs text-muted-foreground">
        Niewysłane zmiany z tego urządzenia zostaną wtedy usunięte. Jeśli chcesz je zachować, wybierz „Zostaw na razie” i pobierz kopię w aplikacji (Administracja firmy → Kopia zapasowa). Jeśli to pomyłka, poproś właściciela o nowe zaproszenie.
      </p>
      {error && <p role="status" className="rounded-md bg-muted p-2 text-xs">{error}</p>}
      <div className="flex flex-col gap-2 sm:flex-row-reverse">
        <button className={`${danger} flex-1`} disabled={busy} onClick={() => void drop()}>Usuń z listy i z urządzenia</button>
        <button className={`${secondary} flex-1`} disabled={busy} onClick={session.keepMissing}>Zostaw na razie</button>
      </div>
    </Card>
  );
}
