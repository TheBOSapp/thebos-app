// "Usuń organizację" (a company is removed for everybody) is a different action from "Usuń konto" (a person leaves,
// the company stays) and from "Usuń z listy" (the person forgets a company). Nothing here is shared with them.
import type { AccountInfo } from "@azure/msal-browser";
import { BLOB_KEYS, blobKey, blobRefs } from "@/lib/blobs";
import { organizationWorkspace, type Organization, type UserProfile } from "@/lib/cloudCore";
import { recordFileName, recordStore, type ConfidentialFolder } from "@/lib/cloudStore";
import { GraphError, graphRequest, SHARED_SCOPES } from "@/lib/microsoft";
import { baseKey, CONFIDENTIAL_KEY, stateKey } from "@/lib/microsoftSync";
import { stashKey, type KeyValue } from "@/lib/localVault";

/** Normalises a typed company name for the confirmation ("  Budex   sp. z o.o. " equals "budex sp. z o.o."). */
const squash = (value: string) => value.normalize("NFC").replace(/\s+/g, " ").trim().toLocaleLowerCase("pl");

/** The person must type the exact company name before anything irreversible happens. */
export function confirmsName(typed: string, organizationName: string): boolean {
  const wanted = squash(organizationName);
  return wanted.length > 0 && squash(typed) === wanted;
}

/** Only the person who created the company folder may remove it for everybody. */
export const mayDeleteOrganization = (organization: Pick<Organization, "role"> | null | undefined) => organization?.role === "owner";

/** The person's own list without this company. Other people's lists are theirs and are cleaned when they next open the app. */
export function withoutOrganization(profile: UserProfile, organizationId: string): UserProfile {
  return { ...profile, organizations: profile.organizations.filter((o) => o.id !== organizationId) };
}

export interface CloudDeletion {
  /** The company folder was removed (false: it was already gone, or the company lives on a server). */
  folder: boolean;
  /** The second (confidential) folder was removed too. */
  confidential: boolean;
  /** A company on its own server: the app cannot delete anything there, the server's administrator must. */
  server: boolean;
}

/** The company folder no longer exists (deleted by its owner, or the link is dead). */
export const isCompanyGone = (error: unknown) => error instanceof GraphError && (error.status === 404 || error.status === 410);

async function removeItem(account: AccountInfo, driveId: string, itemId: string): Promise<boolean> {
  try {
    await graphRequest(account, `/drives/${encodeURIComponent(driveId)}/items/${encodeURIComponent(itemId)}`, { method: "DELETE" }, SHARED_SCOPES);
    return true;
  } catch (error) {
    if (isCompanyGone(error)) return false; // already gone: a repeated attempt must still finish
    if (error instanceof GraphError && error.status === 403) {
      throw new GraphError(403, "Brak uprawnień do usunięcia folderu firmy. Usunąć go może tylko osoba, która ma nad nim pełną kontrolę w OneDrive / SharePoint.");
    }
    throw error;
  }
}

/**
 * Removes the company's folders from OneDrive / SharePoint: the confidential folder first (it holds the most sensitive data,
 * so it must never be left behind), then the company folder. Both go to the Microsoft recycle bin, where an administrator
 * can still restore them for a while. A repeated call after an interruption finishes the job.
 */
export async function deleteCompanyInCloud(account: AccountInfo, organization: Organization): Promise<CloudDeletion> {
  if (organization.mode === "server") return { folder: false, confidential: false, server: true };
  if (!organization.driveId || !organization.folderId) throw new Error("Brakuje adresu folderu firmy.");
  let pointer: ConfidentialFolder | null = null;
  try {
    const store = recordStore(account, organizationWorkspace(account.homeAccountId, organization));
    const config = (await store.list()).find((e) => e.name === recordFileName(CONFIDENTIAL_KEY));
    const read = config ? await config.read() : null;
    if (read?.value) pointer = JSON.parse(read.value) as ConfidentialFolder;
  } catch (error) {
    if (!isCompanyGone(error)) throw error; // the company folder is already gone: only the confidential folder (if we know it) may be left
  }
  let confidential = false;
  if (pointer?.driveId && pointer.folderId) confidential = await removeItem(account, pointer.driveId, pointer.folderId);
  const folder = await removeItem(account, organization.driveId, organization.folderId);
  return { folder, confidential, server: false };
}

/** Vault entries that belong to one workspace only (device copy, sync baseline, confidential state). */
export const workspaceVaultKeys = (workspaceId: string) => [stashKey(workspaceId), baseKey(workspaceId), stateKey(workspaceId)];

/** Photo references (`bosblob:<hash>`) found in the saved state of a workspace. */
function photoHashes(stash: unknown): Set<string> {
  const found = new Set<string>();
  if (stash && typeof stash === "object") {
    for (const key of BLOB_KEYS) {
      const text = (stash as Record<string, unknown>)[key];
      if (typeof text === "string") for (const hash of blobRefs(text)) found.add(hash);
    }
  }
  return found;
}

export interface LocalRemoval {
  entries: number;
  photos: number;
}

/**
 * Removes everything this device keeps about one workspace: its parked copy, sync baseline and confidential state,
 * and the photos that no other workspace (and not the one open right now) still points to.
 * Photos are stored by content, so two companies can share one; those stay.
 */
export async function forgetWorkspace(vault: KeyValue, storage: Storage, workspaceId: string): Promise<LocalRemoval> {
  const mine = photoHashes(await vault.get<Record<string, string>>(stashKey(workspaceId)));
  let entries = 0;
  for (const key of workspaceVaultKeys(workspaceId)) {
    if ((await vault.get(key)) !== undefined) entries++;
    await vault.delete(key);
  }
  if (!mine.size) return { entries, photos: 0 };
  const others = new Set<string>();
  for (const key of BLOB_KEYS) {
    const text = storage.getItem(key);
    if (text) for (const hash of blobRefs(text)) others.add(hash);
  }
  for (const key of await vault.keys()) {
    if (!key.startsWith("stash:")) continue;
    for (const hash of photoHashes(await vault.get(key))) others.add(hash);
  }
  let photos = 0;
  for (const hash of mine) {
    if (others.has(hash)) continue;
    if ((await vault.get(blobKey(hash))) !== undefined) photos++;
    await vault.delete(blobKey(hash));
  }
  return { entries, photos };
}
