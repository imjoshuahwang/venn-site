import test from 'node:test';
import assert from 'node:assert/strict';
import { POST } from '../../pages/portal/mou.ts';

function call() {
  const rpcs: string[] = [];
  const sb: any = { rpc: async (fn: string) => {
    rpcs.push(fn);
    if (fn === 'sign_mou') return { data: { typed_name: 'Ann', signed_at: '2026-11-28T00:00:00Z' }, error: null };
    return { data: null, error: null };
  } };
  const request = new Request('https://x.test/portal/mou', { method: 'POST', headers: { origin: 'https://x.test' }, body: JSON.stringify({ resultId: 1, name: 'Ann Lee', agreed: true }) });
  return POST({ locals: { user: { id: 'u' }, supabase: sb }, request } as any).then((res) => ({ res: res as Response, rpcs }));
}

test('every student, minor or adult, goes straight to sign_mou with no state lookup', async () => {
  const { res, rpcs } = await call();
  assert.equal(res.status, 200);
  assert.deepEqual(rpcs, ['sign_mou', 'portal_event']);
});
