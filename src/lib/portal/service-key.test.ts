import test from 'node:test';
import assert from 'node:assert/strict';
import { serviceKey } from './supabase.ts';

test('serviceKey returns the key when set', () => assert.equal(serviceKey({ SUPABASE_SERVICE_ROLE_KEY: 'k' }), 'k'));
test('serviceKey throws when unset outside dev', () => {
  assert.throws(() => serviceKey({}), /not set/);
  assert.throws(() => serviceKey(undefined), /not set/);
});
test('serviceKey allows a placeholder in dev only', () => assert.equal(serviceKey({ DEV: true }), 'x'));
