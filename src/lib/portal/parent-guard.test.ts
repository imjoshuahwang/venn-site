import test from 'node:test';
import assert from 'node:assert/strict';
import { guardParentMail, PARENT_MAIL_LIMIT } from './parent-guard.ts';
import { memoryStore } from './ratelimit.ts';

const base = { userId: 'u1', studentEmail: 'kid@example.org', parentEmail: 'mom@example.com' };

test('a different, well-formed address passes', async () => {
  assert.equal(await guardParentMail({ ...base, store: memoryStore() }), 'ok');
});
test('the student own address (plus tag or case) is invalid', async () => {
  for (const p of ['kid@example.org', 'Kid+x@Example.org']) assert.equal(await guardParentMail({ ...base, parentEmail: p, store: memoryStore() }), 'invalid');
});
test('malformed, header-injection and oversize addresses are invalid', async () => {
  for (const p of ['nope', 'a@b', 'a@b.co\r\nBcc: x@y.co', 'a b@c.co', `${'a'.repeat(250)}@c.co`]) {
    assert.equal(await guardParentMail({ ...base, parentEmail: p, store: memoryStore() }), 'invalid', p);
  }
});
test('invalid input does not spend the user budget', async () => {
  const store = memoryStore();
  for (let i = 0; i < 20; i++) await guardParentMail({ ...base, parentEmail: 'bad', store });
  assert.equal(await guardParentMail({ ...base, store }), 'ok');
});
test('the next send after the per-user limit is limited, other users are not', async () => {
  const store = memoryStore();
  for (let i = 0; i < PARENT_MAIL_LIMIT; i++) assert.equal(await guardParentMail({ ...base, store }), 'ok');
  assert.equal(await guardParentMail({ ...base, store }), 'limited');
  assert.equal(await guardParentMail({ ...base, userId: 'u2', store }), 'ok');
});
test('the limit is per user, not per address: rotating parent emails does not escape it', async () => {
  const store = memoryStore();
  for (let i = 0; i < PARENT_MAIL_LIMIT; i++) await guardParentMail({ ...base, parentEmail: `p${i}@example.com`, store });
  assert.equal(await guardParentMail({ ...base, parentEmail: 'fresh@example.com', store }), 'limited');
});
