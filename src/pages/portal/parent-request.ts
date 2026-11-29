import type { APIRoute } from 'astro';
import { createClient } from '@supabase/supabase-js';
import { getConsentState } from '../../lib/portal/api.ts';
import { sendParentLink } from '../../lib/portal/mail.ts';
import { sameSite } from '../../lib/portal/same-site.ts';
import { guardParentMail } from '../../lib/portal/parent-guard.ts';
import { memoryStore, rpcStore } from '../../lib/portal/ratelimit.ts';
import { CONSENT_VERSION } from '../../data/consent.ts';

export const prerender = false;

export const POST: APIRoute = async ({ locals, request, redirect }) => {
  if (!sameSite(request)) return new Response(null, { status: 403 });
  if (!locals.user) return new Response(null, { status: 401 });
  const email = String((await request.formData().catch(() => new FormData())).get('parent_email') ?? '').trim();
  const { data: state } = await getConsentState(locals.supabase, CONSENT_VERSION);
  if (!state?.minor) return new Response(null, { status: 403 });
  const mkSvc = () => locals.demo ? locals.supabase : createClient(import.meta.env.PUBLIC_SUPABASE_URL, import.meta.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  let svc: ReturnType<typeof mkSvc> | undefined;
  const verdict = await guardParentMail({ userId: locals.user.id, studentEmail: locals.user.email ?? '', parentEmail: email, store: () => { svc = mkSvc(); return locals.demo ? memoryStore() : rpcStore(svc, { failClosed: true }); } });
  if (verdict === 'invalid') return redirect('/portal?parent=invalid', 303);
  if (verdict === 'limited') return redirect('/portal?parent=error', 303);
  const { data: token, error } = await svc!.rpc('request_parent_consent', { p_user_id: locals.user.id, p_parent_email: email });
  if (error || !token) return redirect('/portal?parent=error', 303);
  let sent = false;
  try { sent = await sendParentLink(email, `${new URL(request.url).origin}/portal/parent/${token}`); } catch { /* no student key or send failure: same error redirect */ }
  return redirect(sent ? '/portal' : '/portal?parent=error', 303);
};
