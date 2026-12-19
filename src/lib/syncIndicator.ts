import type { SyncStatus } from "@/lib/useCloudSession";

/**
 * One steady indicator instead of a label that flips between "Synchronizuję…" and "Zsynchronizowano".
 * Four colours only:
 *  - green  : synchronisation works (a round in progress is still green, so nothing blinks),
 *  - red    : no internet,
 *  - yellow : synchronisation failed or the sign-in expired, but the app keeps working on this device,
 *  - grey   : offline mode, data stays on this device only.
 */
export type IndicatorColor = "green" | "red" | "yellow" | "grey";

export interface Indicator {
  color: IndicatorColor;
  /** Short, constant text for the colour. */
  label: string;
  /** One sentence: what it means for the person. */
  detail: string;
}

const GREEN: Indicator = { color: "green", label: "Synchronizacja działa", detail: "Zmiany trafiają do firmowego miejsca na dane." };
const RED: Indicator = { color: "red", label: "Brak internetu", detail: "Pracujesz dalej, zmiany czekają na tym urządzeniu i wyślą się po powrocie sieci." };
const YELLOW_ERROR: Indicator = { color: "yellow", label: "Błąd synchronizacji", detail: "Aplikacja działa, a zmiany zapisują się na tym urządzeniu. Otwórz konto, aby zobaczyć powód." };
const YELLOW_SIGNIN: Indicator = { color: "yellow", label: "Błąd synchronizacji: zaloguj ponownie", detail: "Logowanie wygasło. Aplikacja działa, a zmiany wyślą się po zalogowaniu." };
const YELLOW_UPDATE: Indicator = { color: "yellow", label: "Wymagana aktualizacja aplikacji", detail: "Ktoś zapisał dane w nowszej wersji aplikacji. Zainstaluj aktualizację: do tego czasu te dane nie są nadpisywane ani zmieniane z tego urządzenia." };
const GREY: Indicator = { color: "grey", label: "Tryb offline", detail: "Dane są tylko na tym urządzeniu i nigdzie się nie wysyłają." };

export function syncIndicator(input: { status: SyncStatus; signedIn: boolean; online: boolean; updateNeeded?: boolean }): Indicator {
  if (!input.signedIn || input.status === "local") return GREY;
  if (!input.online || input.status === "offline") return RED;
  if (input.status === "signin") return YELLOW_SIGNIN;
  if (input.status === "error") return YELLOW_ERROR;
  if (input.updateNeeded) return YELLOW_UPDATE;
  return GREEN; // synced and syncing look the same on purpose
}

/** Tailwind class for the small dot of the floating fallback pill. */
export const INDICATOR_DOT: Record<IndicatorColor, string> = {
  green: "bg-emerald-500",
  red: "bg-red-500",
  yellow: "bg-yellow-400",
  grey: "bg-muted-foreground",
};
