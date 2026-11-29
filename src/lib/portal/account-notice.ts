// The one-time "your account is created" notice (#339). The password step sets a short-lived cookie holding where the
// student goes next; the notice page takes it (reads and deletes it), so a revisit or refresh finds nothing and moves on.
export const NOTICE_COOKIE = 'venn_acct_notice';
export const NOTICE_PATH = '/portal/account-created';
export const PORTAL_URL = 'https://joinvenn.org/portal';
export const NOTICE_TITLE = 'Your account is created.';
export const NOTICE_LEAD = 'You can always sign in at joinvenn.org/portal, which is your main hub for everything with Venn, from your results to your next steps.';

type Jar = { get(name: string): { value: string } | undefined; delete(name: string, opts?: { path: string }): void };

// Only same-site portal paths are kept, anything else falls back to the portal home.
export function noticeTarget(value: string | undefined | null): string {
  return value && /^\/portal(\/[A-Za-z0-9._~\-\/]*)?(\?[A-Za-z0-9._~\-=&%]*)?$/.test(value) && !value.includes('//') ? value : '/portal';
}

// Returns where to continue to the first time, and null on every later visit.
export function takeAccountNotice(cookies: Jar): string | null {
  const c = cookies.get(NOTICE_COOKIE);
  if (!c) return null;
  cookies.delete(NOTICE_COOKIE, { path: '/' });
  let v: string | null = null;
  try { v = decodeURIComponent(c.value); } catch { /* malformed cookie falls back to the portal home */ }
  return noticeTarget(v);
}
