import test from 'node:test';
import assert from 'node:assert/strict';
import { NOTICE_COOKIE, NOTICE_LEAD, PORTAL_URL, noticeTarget, takeAccountNotice } from './account-notice.ts';

const jar = (init: Record<string, string>) => {
  const m = new Map(Object.entries(init));
  return { get: (k: string) => (m.has(k) ? { value: m.get(k)! } : undefined), delete: (k: string) => { m.delete(k); } };
};

test('the notice shows once: the first take returns the next step, the second returns null', () => {
  const j = jar({ [NOTICE_COOKIE]: encodeURIComponent('/portal/onboarding/profile') });
  assert.equal(takeAccountNotice(j), '/portal/onboarding/profile');
  assert.equal(takeAccountNotice(j), null);
});
test('no cookie means no notice on a revisit', () => assert.equal(takeAccountNotice(jar({})), null));
test('a hostile target falls back to the portal home', () => {
  for (const v of ['https://evil.example', '//evil.example', '/other', '', null]) assert.equal(noticeTarget(v), '/portal');
  assert.equal(noticeTarget('/portal/mou/agree'), '/portal/mou/agree');
});
test('the copy names the portal link and the hub', () => {
  assert.match(NOTICE_LEAD, /joinvenn\.org\/portal/);
  assert.match(NOTICE_LEAD, /main hub/);
  assert.equal(PORTAL_URL, 'https://joinvenn.org/portal');
});
test('a malformed cookie value does not throw and falls back to the portal home', () => {
  assert.equal(takeAccountNotice(jar({ [NOTICE_COOKIE]: '%E0%A4%A' })), '/portal');
});
test('backslash and double-slash targets are unsafe', () => {
  for (const v of ['/portal/\\evil', '/\\evil.example', '/portal//evil']) assert.equal(noticeTarget(v), '/portal');
});
