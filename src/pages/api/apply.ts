import type { APIRoute } from 'astro';
import { devTurnstileSecret, gatedRpc } from '../../lib/portal/gated-rpc.ts';
import { rpcStore } from '../../lib/portal/ratelimit.ts';
import { adminFor } from '../../lib/portal/supabase.ts';

export const prerender = false;

export const POST: APIRoute = async ({ locals, request }) => {
  const admin = adminFor(locals);
  return gatedRpc(request, 'submit_application', {
    admin, store: rpcStore(admin, { failClosed: true }), skipTurnstile: !!locals.demo,
    secret: process.env.TURNSTILE_SECRET_KEY || (await devTurnstileSecret()),
  });
};
