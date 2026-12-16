// Administrator consent: one link for the company's IT person, so employees never see
// "Potrzebna zgoda administratora". Format: https://learn.microsoft.com/entra/identity-platform/v2-admin-consent
import { appUrl } from "@/lib/cloudCore";
import { MICROSOFT_CLIENT_ID } from "@/lib/microsoft";

export const CONSENT_STATE = "bos-consent";

const BASE_SCOPES = ["openid", "profile", "offline_access", "User.Read", "Files.ReadWrite.AppFolder", "Files.ReadWrite.All"];

export const consentScopes = (sharePoint: boolean): string[] => (sharePoint ? [...BASE_SCOPES, "Sites.ReadWrite.All"] : BASE_SCOPES);

/**
 * The link an administrator opens once. `redirect_uri` is the app's own address, which the setup guide registers
 * (docs/microsoft-setup.md, step 5). Returns "" when the app has no client ID.
 */
export function adminConsentUrl(options: { sharePoint?: boolean; clientId?: string; redirect?: string } = {}): string {
  const clientId = (options.clientId ?? MICROSOFT_CLIENT_ID).trim();
  if (!clientId) return "";
  const query = [
    ["client_id", clientId],
    ["scope", consentScopes(!!options.sharePoint).join(" ")],
    ["redirect_uri", options.redirect ?? appUrl()],
    ["state", CONSENT_STATE],
  ]
    .map(([key, value]) => `${key}=${encodeURIComponent(value!)}`)
    .join("&");
  return `https://login.microsoftonline.com/organizations/v2.0/adminconsent?${query}`;
}

/** The message the person sends to the IT administrator. */
export function consentMessage(links: { onedrive: string; sharepoint: string }, company?: string): string {
  return [
    "Dzień dobry,",
    "",
    `${company ? `Firma „${company}” zaczyna` : "Zaczynamy"} korzystać z aplikacji The BOS (https://thebosapp.github.io/thebos-app/). Aby pracownicy mogli się logować bez dodatkowych pytań, potrzebna jest jednorazowa zgoda administratora Microsoft 365.`,
    "",
    "1. Otwórz ten link i zaloguj się jako administrator (Administrator globalny lub Administrator aplikacji):",
    links.onedrive,
    "",
    "2. Jeśli dane firmy mają być w witrynie SharePoint, a nie w OneDrive, użyj zamiast tego linku (dodatkowo prosi o dostęp do witryn):",
    links.sharepoint,
    "",
    "3. Sprawdź listę uprawnień i zatwierdź. Aplikacja nie ma własnego serwera, dane trafiają tylko do plików w OneDrive/SharePoint firmy.",
    "",
    "Uprawnienia delegowane (działają w imieniu zalogowanego pracownika): User.Read, Files.ReadWrite.AppFolder, Files.ReadWrite.All (oraz Sites.ReadWrite.All przy SharePoint).",
  ].join("\n");
}

export interface ConsentReturn {
  ok: boolean;
  tenant: string;
  error: string;
}

/** The administrator lands back on the app's address with the result in the query string. */
export function readConsentReturn(search: string = typeof window === "undefined" ? "" : window.location.search): ConsentReturn | null {
  const params = new URLSearchParams(search);
  if (params.get("state") !== CONSENT_STATE) return null;
  if ((params.get("admin_consent") ?? "").toLowerCase() === "true") return { ok: true, tenant: params.get("tenant") ?? "", error: "" };
  const error = params.get("error_description") || params.get("error");
  return error ? { ok: false, tenant: "", error } : null;
}

/** True when a Microsoft sign-in failed because an administrator has to approve the app first. */
export function isConsentError(error: unknown): boolean {
  const code = (error as { errorCode?: unknown } | null)?.errorCode;
  const text = `${typeof code === "string" ? code : ""} ${error instanceof Error ? error.message : String(error ?? "")}`;
  return /AADSTS(65001|90094)\b|consent_required|admin approval|administrator (has|must)|requires admin/i.test(text);
}
