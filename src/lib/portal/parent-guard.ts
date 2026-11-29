import { parentEmailDiffers } from './minor-mou.ts';
import { memoryStore, type Store } from './ratelimit.ts';

/** Parent-link mails one student may trigger per hour, whatever the addresses. */
export const PARENT_MAIL_LIMIT = 3;
const WINDOW_SECONDS = 60 * 60;

/** Validates the parent address, then spends one of the student's hourly mail sends. Invalid input costs nothing, and a store given as a function is not built for it. */
export async function guardParentMail(a: { userId: string; studentEmail: string; parentEmail: string; store: Store | (() => Store) }): Promise<'ok' | 'invalid' | 'limited'> {
  const e = a.parentEmail.trim();
  if (e.length > 254 || /[\r\n,;<>]/.test(e) || !parentEmailDiffers(a.studentEmail, e)) return 'invalid';
  return (await (typeof a.store === 'function' ? a.store() : a.store).hit(`parent_mail:user:${a.userId}`, WINDOW_SECONDS)) > PARENT_MAIL_LIMIT ? 'limited' : 'ok';
}

/** Dev demo sessions have no service role; they share one in-process store so the limit still applies. */
export const demoStore = memoryStore();
