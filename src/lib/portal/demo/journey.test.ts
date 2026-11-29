import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OUTCOMES } from './index.ts';
import { demoEmail, demoToken, emailForToken } from './journey.ts';

test('every outcome has its own recipient email and token, and the token maps back to that email', () => {
  const emails = new Set(), tokens = new Set();
  for (const o of OUTCOMES) {
    assert.match(demoEmail(o), /@example\.com$/);
    assert.equal(emailForToken(demoToken(o)), demoEmail(o));
    emails.add(demoEmail(o)); tokens.add(demoToken(o));
  }
  assert.equal(emails.size, OUTCOMES.length);
  assert.equal(tokens.size, OUTCOMES.length);
});

test('an unknown or empty token maps to no email', () => {
  assert.equal(emailForToken('nope'), null);
  assert.equal(emailForToken(''), null);
  assert.equal(emailForToken(null), null);
});

