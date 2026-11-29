import test from 'node:test';
import assert from 'node:assert/strict';
import { POST } from '../../pages/portal/mou.ts';
import { mouMode } from '../../data/mou.ts';

function call(minor: boolean, confirmed = false) {
  const rpcs: string[] = [];
  const sb: any = { rpc: async (fn: string) => {
    rpcs.push(fn);
    if (fn === 'minor_mou_state') return { data: { minor, confirmed }, error: null };
    if (fn === 'sign_mou') return { data: { typed_name: 'Ann', signed_at: '2026-11-28T00:00:00Z' }, error: null };
    return { data: null, error: null };
  } };
  const request = new Request('https://x.test/portal/mou', { method: 'POST', headers: { origin: 'https://x.test' }, body: JSON.stringify({ resultId: 1, name: 'Ann Lee', agreed: true }) });
  return POST({ locals: { user: { id: 'u' }, supabase: sb }, request } as any).then((res) => ({ res: res as Response, rpcs }));
}

test('minor gets 403 and sign_mou is never called', async () => {
  const { res, rpcs } = await call(true);
  assert.equal(res.status, 403);
  assert.ok(!rpcs.includes('sign_mou'));
});

test('confirmed minor gets through to sign_mou', async () => {
  const { res, rpcs } = await call(true, true);
  assert.equal(res.status, 200);
  assert.ok(rpcs.includes('sign_mou'));
});

test('adult still signs', async () => {
  const { res, rpcs } = await call(false);
  assert.equal(res.status, 200);
  assert.ok(rpcs.includes('sign_mou'));
});

test('mouMode routes an unsigned minor lead to the minor path, signature still wins', () => {
  assert.equal(mouMode({ signature: null, isLead: true }, false, true), 'minor');
  assert.equal(mouMode({ signature: { x: 1 }, isLead: true }, false, true), 'signed');
  assert.equal(mouMode({ signature: null, isLead: true }, false, false), 'sign');
});
