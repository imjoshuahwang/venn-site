// The age split for the MOU and the one seam after the password (#336). Pure, shared by onboarding and set-password.

/** Under 18 signs with a parent co-sign; 18+ clicks to agree. */
export const mouPathFor = (minor: boolean): string => (minor ? '/portal/mou/minor' : '/portal/mou/agree');

/** Where a new account goes after it sets its password. The account-created notice (#339) slots in here: return its path and carry `onboarding ?? next` along. */
export const afterPasswordPath = (onboarding: string | null, next: string): string => onboarding ?? next;
