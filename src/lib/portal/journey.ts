// The one seam after the password (#336). Pure, shared by onboarding and set-password.

/** Where a new account goes after it sets its password. The account-created notice (#339) slots in here: return its path and carry `onboarding ?? next` along. */
export const afterPasswordPath = (onboarding: string | null, next: string): string => onboarding ?? next;
