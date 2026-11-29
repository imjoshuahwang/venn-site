import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOOM_LINE, shareStart, shareReturn, BOOM_AFTER_MS } from './share-boom.ts';

test('the boom line is exactly "Boom, good job."', () => assert.equal(BOOM_LINE, 'Boom, good job.'));
test('nothing booms until the student has opened LinkedIn', () => {
  assert.equal(shareReturn({ openedAt: null, boomed: false }, 99999).boomed, false);
});
test('a quick bounce back does not boom, a real visit does, once', () => {
  const s = shareStart({ openedAt: null, boomed: false }, 1000);
  assert.equal(shareReturn(s, 1000 + BOOM_AFTER_MS - 1).boomed, false);
  const b = shareReturn(s, 1000 + BOOM_AFTER_MS);
  assert.equal(b.boomed, true);
  assert.equal(shareReturn(b, 99999), b);
});
