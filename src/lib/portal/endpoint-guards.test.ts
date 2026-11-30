import test from 'node:test';
import assert from 'node:assert/strict';
import { POST as ceremony } from '../../pages/portal/api/ceremony.ts';

const URL_ = 'https://joinvenn.org/portal/x';
const req = (body: string, origin: string | null, type = 'application/json') =>
  new Request(URL_, { method: 'POST', body, headers: { ...(origin ? { origin } : {}), 'content-type': type } });
const spy = () => { const calls: string[] = []; return { calls, rpc: async (fn: string) => { calls.push(fn); return { data: null, error: null }; } }; };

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
