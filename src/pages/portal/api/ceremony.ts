import type { APIRoute } from 'astro';
import { callCeremonyRpc } from '../../../lib/portal/ceremony-data.ts';
import { portalEvent } from '../../../lib/portal/api.ts';
import { sameSite } from '../../../lib/portal/same-site.ts';

export const prerender = false;

const json = (body: object, status: number) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

export const POST: APIRoute = async (Astro) => {
  if (!sameSite(Astro.request)) return new Response(null, { status: 403 });
  const body = await Astro.request.json().catch(() => null);
  const id = Number(body?.id);
  if (!Astro.locals.user || !Number.isSafeInteger(id) || id < 1 || !['viewed', 'finish'].includes(body?.action)) return json({ ok: false }, 400);
  const ok = await callCeremonyRpc(Astro, body.action, id).catch(() => false);
  if (ok) await portalEvent(Astro.locals.supabase, body.action === 'viewed' ? 'reveal_started' : 'reveal_finished');
  return json({ ok }, ok ? 200 : 502);
};
