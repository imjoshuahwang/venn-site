import { createServerClient as createSsrClient, parseCookieHeader } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient, User } from '@supabase/supabase-js';

type Ctx = { cookies: import('astro').AstroCookies; request: Request };

export function createServerClient(Astro: Ctx): SupabaseClient {
  const url = import.meta.env.PUBLIC_SUPABASE_URL;
  const key = import.meta.env.PUBLIC_SUPABASE_ANON_KEY;
  return createSsrClient(url, key, {
    cookies: {
      getAll() {
        return parseCookieHeader(Astro.request.headers.get('cookie') ?? '').map((c) => ({ name: c.name, value: c.value ?? '' }));
      },
      setAll(list) {
        // Our flags go last. @supabase/ssr passes httpOnly: false in options, which used to win and left the
        // session token readable by page scripts. maxAge/expires from options still apply (sign out sets maxAge 0).
        const secure = import.meta.env.PROD || new URL(Astro.request.url).protocol === 'https:';
        for (const { name, value, options } of list) {
          Astro.cookies.set(name, value, { ...options, httpOnly: true, secure, sameSite: 'lax', path: '/' });
        }
      },
    },
  });
}

/** Validated user (auth.getUser), or null. Skips the network when no auth cookie exists. */
export async function getUser(Astro: Ctx): Promise<User | null> {
  if (!/(^|;\s*)sb-[^=]*-auth-token/.test(Astro.request.headers.get('cookie') ?? '')) return null;
  const { data, error } = await createServerClient(Astro).auth.getUser();
  return error ? null : data.user;
}

/** The service-role key, or a throw outside dev when it is unset, so a missing key fails closed. */
export function serviceKey(env: { SUPABASE_SERVICE_ROLE_KEY?: string; DEV?: boolean } | undefined): string {
  const key = env?.SUPABASE_SERVICE_ROLE_KEY;
  if (key) return key;
  if (env?.DEV) return 'x';
  throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set');
}

/** Service-role client for the server-only RPCs (portal_rate_hit, portal_consume_link). The demo fake stands in during dev. */
export function adminFor(locals: { demo?: boolean; supabase: SupabaseClient }): SupabaseClient {
  if (locals.demo) return locals.supabase;
  return createClient(import.meta.env.PUBLIC_SUPABASE_URL, serviceKey(import.meta.env), { auth: { persistSession: false } });
}
