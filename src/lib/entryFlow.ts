// Decisions of the start of the app that must come from the data, never from a remembered "already asked" flag
// (such flags made "Cofnij" and "Utwórz organizację" work only the first time). Pure, so they can be tested.
export type WizardKind = "start" | "create" | "join";

/** The question about a company is asked on every entry while the account has none and no invitation is waiting. */
export const askAboutCompany = (organizationCount: number, invitePending: boolean): boolean => organizationCount === 0 && !invitePending;

/** A person who comes from an employee's invitation may only join; creating a new organization is blocked until the invitation is dealt with. */
export const mayOpenWizard = (kind: WizardKind, invitePending: boolean): boolean => kind === "join" || !invitePending;
