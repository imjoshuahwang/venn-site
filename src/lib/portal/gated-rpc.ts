import type { SupabaseClient } from '@supabase/supabase-js';
import { clientIp, type Store } from './ratelimit.ts';
import { verifyTurnstile } from './turnstile.ts';
import { sameSite } from './same-site.ts';

// /apply and /refer reach their public RPCs only through here: same-site POST, Turnstile verified with the secret, rate limited, then the
// service-role client calls the RPC (anon has no EXECUTE on submit_application or submit_share). Errors keep PostgREST's shape
// ({ message, hint, details }) so the pages' existing error copy still matches.

export type Gated = 'submit_application' | 'submit_share';
export interface GateDeps {
  admin: Pick<SupabaseClient, 'rpc'>;
  store: Store;
  secret: string; // empty = fail closed (503)
  skipTurnstile?: boolean; // dev demo session only
  fetch?: any;
}

const HOUR = 3600;
const DAY = 86400;
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const str = (v: unknown, max: number) => (typeof v === 'string' && v.length <= max ? v : null);

/** Cloudflare's test secret, dev builds only. Vite folds DEV to false in production so it never ships; outside Vite there is no fallback. */
export async function devTurnstileSecret(): Promise<string> {
  try {
    if (import.meta.env.DEV) return (await import('./turnstile-test-keys.ts')).TURNSTILE_TEST.secretPass;
  } catch { /* not under Vite */ }
  return '';
}

export async function gatedRpc(request: Request, fn: Gated, deps: GateDeps): Promise<Response> {
  if (!sameSite(request)) return json(403, { message: 'forbidden' });
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return json(400, { message: 'bad request' });

  let args: Record<string, unknown>;
  let email = '';
  if (fn === 'submit_application') {
    const p = body.payload;
    if (!p || typeof p !== 'object' || Array.isArray(p) || JSON.stringify(p).length > 20000) return json(400, { message: 'bad request' });
    args = { payload: p };
    email = String(p.email ?? '').trim().toLowerCase().slice(0, 200);
  } else {
    const code = str(body.code, 64);
    const post = body.post_url == null ? null : str(body.post_url, 2000);
    if (!code || (body.post_url != null && post === null)) return json(400, { message: 'bad request' });
    args = { code, post_url: post };
  }

  const ip = clientIp(request);
  if (!deps.skipTurnstile) {
    if (!deps.secret) return json(503, { message: 'unavailable' });
    const token = typeof body.token === 'string' ? body.token : '';
    if (!(await verifyTurnstile(token, deps.secret, ip, deps.fetch))) return json(403, { message: 'turnstile', hint: 'turnstile' });
  }

  // submit_application's own caps skip service_role, so the per-network (40/h, as in SQL) and per-email caps live here.
  if (fn === 'submit_application') {
    if (ip !== 'unknown' && (await deps.store.hit(`apply:ip:${ip}`, HOUR)) > 40) return json(429, { message: 'too many applications from this network, try again later', hint: 'rate_ip' });
    if (email && (await deps.store.hit(`apply:email:${email}`, DAY)) > 10) return json(429, { message: 'already applied with this email', hint: 'rate_email' });
  } else if ((await deps.store.hit(`share:ip:${ip}`, HOUR)) > 120) {
    return json(429, { message: 'too many requests', hint: 'rate_ip' });
  }

  const { data, error } = await deps.admin.rpc(fn, args);
  if (error) {
    const e = error as { message?: string; hint?: string; details?: string; code?: string };
    const clientErr = !!e.code && /^(P0001|22|23)/.test(e.code);
    return json(clientErr ? 400 : 500, { message: e.message ?? 'failed', hint: e.hint, details: e.details });
  }
  return json(200, data);
}
