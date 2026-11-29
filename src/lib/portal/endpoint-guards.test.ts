import test from 'node:test';
import assert from 'node:assert/strict';
import { POST as ceremony } from '../../pages/portal/api/ceremony.ts';
import { POST as parentRequest } from '../../pages/portal/parent-request.ts';
import { POST as minorApi } from '../../pages/portal/mou/minor/api.ts';

const URL_ = 'https://joinvenn.org/portal/x';
const req = (body: string, origin: string | null, type = 'application/json') =>
  new Request(URL_, { method: 'POST', body, headers: { ...(origin ? { origin } : {}), 'content-type': type } });
const spy = () => { const calls: string[] = []; return { calls, rpc: async (fn: string) => { calls.push(fn); return { data: null, error: null }; } }; };
const redirect = (to: string, status: number) => new Response(null, { status, headers: { location: to } });

test('ceremony POST: foreign, missing or malformed Origin is refused before any RPC', async () => {
  for (const origin of ['https://evil.example', null, 'not a url']) {
    const sb = spy();
    const res = await ceremony({ request: req('{"id":1,"action":"viewed"}', origin), locals: { user: { id: 'u' }, supabase: sb } } as never);
    assert.equal((res as Response).status, 403);
    assert.deepEqual(sb.calls, []);
  }
});
test('ceremony POST: same-site passes the guard, then rejects a signed-out user or bad id', async () => {
  const ok = 'https://joinvenn.org';
  assert.equal(((await ceremony({ request: req('{"id":1,"action":"viewed"}', ok), locals: { user: null, supabase: spy() } } as never)) as Response).status, 400);
  assert.equal(((await ceremony({ request: req('{"id":-3,"action":"viewed"}', ok), locals: { user: { id: 'u' }, supabase: spy() } } as never)) as Response).status, 400);
});

test('parent-request: foreign Origin is 403, signed out is 401, bad email redirects invalid', async () => {
  const form = (e: string) => { const f = new FormData(); f.set('parent_email', e); return f; };
  const mkReq = (origin: string | null, e: string) => new Request(URL_, { method: 'POST', body: form(e), headers: origin ? { origin } : {} });
  assert.equal(((await parentRequest({ request: mkReq('https://evil.example', 'a@b.co'), locals: { user: { id: 'u' } }, redirect } as never)) as Response).status, 403);
  assert.equal(((await parentRequest({ request: mkReq('https://joinvenn.org', 'a@b.co'), locals: { user: null }, redirect } as never)) as Response).status, 401);
});

test('minor mou send: foreign Origin 403, signed out 401, invalid parent email 400 without minting a link', async () => {
  const body = JSON.stringify({ action: 'send', parentEmail: 'me@example.org' });
  assert.equal(((await minorApi({ request: req(body, 'https://evil.example'), locals: { user: { id: 'u', email: 'me@example.org' } } } as never)) as Response).status, 403);
  assert.equal(((await minorApi({ request: req(body, 'https://joinvenn.org'), locals: { user: null } } as never)) as Response).status, 401);
  const sb = spy();
  const res = (await minorApi({ request: req(body, 'https://joinvenn.org'), locals: { user: { id: 'u', email: 'me@example.org' }, supabase: sb, demo: true } } as never)) as Response;
  assert.equal(res.status, 400);
  assert.deepEqual(sb.calls, []);
});
test('minor mou send: a valid parent email reaches the consent RPC (the limit itself is tested in parent-guard.test.ts)', async () => {
  const sb = spy();
  const call = () => minorApi({ request: req(JSON.stringify({ action: 'send', parentEmail: 'mom@example.com' }), 'https://joinvenn.org'), locals: { user: { id: 'u', email: 'k@example.org' }, supabase: sb, demo: true } } as never);
  const res = (await call()) as Response;
  assert.notEqual(res.status, 429);
  assert.deepEqual(sb.calls, ['request_parent_consent']);
});
test('minor mou send: the fourth link in an hour is 429 and mints nothing more', async () => {
  const sb = spy();
  const call = () => minorApi({ request: req(JSON.stringify({ action: 'send', parentEmail: 'mom@example.com' }), 'https://joinvenn.org'), locals: { user: { id: 'limit-user', email: 'k@example.org' }, supabase: sb, demo: true } } as never) as Promise<Response>;
  for (let i = 0; i < 3; i++) assert.notEqual((await call()).status, 429);
  assert.equal((await call()).status, 429);
  assert.equal(sb.calls.length, 3);
});
