import { ageRoute } from './onboarding.ts';

export type AccountResult = { ok: true; birthday: string | null; phone: string | null; email: string | null } | { ok: false; error: string };

/** The account menu's edit form: every field is optional, a filled one must be valid. */
export function validateAccount(f: Record<string, unknown>, today: Date = new Date()): AccountResult {
  const s = (k: string) => String(f[k] ?? '').trim();
  const birthday = s('birthday'), phone = s('phone').replace(/[\s().-]/g, ''), email = s('email').toLowerCase();
  if (birthday && !ageRoute(birthday, today)) return { ok: false, error: 'Enter a valid birthday.' };
  if (phone && !/^\+[1-9][0-9]{7,14}$/.test(phone)) return { ok: false, error: 'Enter your phone number with its country code.' };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: 'Enter a valid email.' };
  return { ok: true, birthday: birthday || null, phone: phone || null, email: email || null };
}

/** Demo-only chrome (the way back to /demo) never shows in a build or without a demo session. */
export const showDemoChrome = (o: { dev: boolean; demoSession: boolean }): boolean => o.dev && o.demoSession;

export const resultsCta = (seen: boolean): string => (seen ? 'See your results again' : 'View your results');
