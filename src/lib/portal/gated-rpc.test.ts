import test from 'node:test';
import assert from 'node:assert/strict';
import { gatedRpc, type GateDeps } from './gated-rpc.ts';
import { memoryStore } from './ratelimit.ts';
import { TURNSTILE_TEST } from './turnstile-test-keys.ts';

// Cloudflare siteverify mock keyed on the documented test secrets. Never touches the network.
const cf = (async (_u: string, init: { body: URLSearchParams }) => ({
  ok: true, json: async () => ({ success: init.body.get('secret') === TURNSTILE_TEST.secretPass && !!init.body.get('response') }),
})) as never;

const req = (body: unknown, origin: string | null = 'https://x.test') =>
  new Request('https://x.test/api/apply', { method: 'POST', headers: { 'content-type': 'application/json', ...(origin ? { origin } : {}), 'x-forwarded-for': '9.9.9.9' }, body: JSON.stringify(body) });

function deps(over: Partial<GateDeps> = {}) {
  const calls: { fn: string; args: unknown }[] = [];
  const d: GateDeps = {
    admin: { rpc: (async (fn: string, args: unknown) => { calls.push({ fn, args }); return { data: 'tok123', error: null }; }) as never },
    store: memoryStore(), secret: TURNSTILE_TEST.secretPass, fetch: cf, ...over,
  };
  return { d, calls };
}
const apply = { payload: { name: 'Ana', email: 'ana@example.org', working_on: 'x' } };

test('valid token calls the RPC with the payload and returns its result', async () => {
  const { d, calls } = deps();
  const res = await gatedRpc(req({ ...apply, token: 'tok' }), 'submit_application', d);
  assert.equal(res.status, 200);
  assert.equal(await res.json(), 'tok123');
  assert.deepEqual(calls, [{ fn: 'submit_application', args: apply }]);
});

test('missing token is refused and never reaches the RPC', async () => {
  const { d, calls } = deps();
  const res = await gatedRpc(req(apply), 'submit_application', d);
  assert.equal(res.status, 403);
  assert.equal((await res.json()).hint, 'turnstile');
  assert.equal(calls.length, 0);
});

test('bad token (Cloudflare says no) is refused', async () => {
  const { d, calls } = deps({ secret: TURNSTILE_TEST.secretFail });
  const res = await gatedRpc(req({ ...apply, token: 'tok' }), 'submit_application', d);
  assert.equal(res.status, 403);
  assert.equal(calls.length, 0);
});

test('no secret configured fails closed', async () => {
  const { d, calls } = deps({ secret: '' });
  assert.equal((await gatedRpc(req({ ...apply, token: 'tok' }), 'submit_application', d)).status, 503);
  assert.equal(calls.length, 0);
});

test('skipTurnstile (dev demo) bypasses the check', async () => {
  const { d, calls } = deps({ secret: '', skipTurnstile: true });
  assert.equal((await gatedRpc(req(apply), 'submit_application', d)).status, 200);
  assert.equal(calls.length, 1);
});

test('foreign or missing origin is refused', async () => {
  const { d } = deps();
  assert.equal((await gatedRpc(req({ ...apply, token: 't' }, 'https://evil.test'), 'submit_application', d)).status, 403);
  assert.equal((await gatedRpc(req({ ...apply, token: 't' }, null), 'submit_application', d)).status, 403);
});

test('malformed bodies are 400', async () => {
  const { d, calls } = deps();
  assert.equal((await gatedRpc(req({ token: 't' }), 'submit_application', d)).status, 400);
  assert.equal((await gatedRpc(req({ payload: [], token: 't' }), 'submit_application', d)).status, 400);
  assert.equal((await gatedRpc(req({ code: 5, token: 't' }), 'submit_share', d)).status, 400);
  assert.equal(calls.length, 0);
});

test('submit_share passes code and post_url', async () => {
  const { d, calls } = deps();
  const res = await gatedRpc(req({ code: 'abc', post_url: 'https://www.linkedin.com/posts/x', token: 't' }), 'submit_share', d);
  assert.equal(res.status, 200);
  assert.deepEqual(calls[0], { fn: 'submit_share', args: { code: 'abc', post_url: 'https://www.linkedin.com/posts/x' } });
});

test('per-network and per-email caps answer 429 with the page hints', async () => {
  const { d } = deps({ store: { hit: async (k) => (k.startsWith('apply:ip') ? 41 : 1) } });
  const r = await gatedRpc(req({ ...apply, token: 't' }), 'submit_application', d);
  assert.equal(r.status, 429);
  assert.equal((await r.json()).hint, 'rate_ip');
  const { d: d2 } = deps({ store: { hit: async (k) => (k.startsWith('apply:email') ? 11 : 1) } });
  assert.equal((await (await gatedRpc(req({ ...apply, token: 't' }), 'submit_application', d2)).json()).hint, 'rate_email');
});

test('RPC exceptions come back as 400 with the original message; other failures are 500', async () => {
  const fail = (code: string, message: string) => ({ rpc: (async () => ({ data: null, error: { code, message } })) as never });
  const a = await gatedRpc(req({ code: 'c', token: 't' }), 'submit_share', deps({ admin: fail('P0001', 'void') }).d);
  assert.equal(a.status, 400);
  assert.equal((await a.json()).message, 'void');
  assert.equal((await gatedRpc(req({ code: 'c', token: 't' }), 'submit_share', deps({ admin: fail('08006', 'down') }).d)).status, 500);
});
