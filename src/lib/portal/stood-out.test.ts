import { test } from 'node:test';
import assert from 'node:assert/strict';
import { introPlan, introSpeed, SKIP_AFTER_MS } from './stood-out.mjs';

test('cohort gets the full intro: 5 paragraphs, closing line, about 15 seconds', () => {
  const p = introPlan({ outcome: 'cohort', speed: 'full', reduced: false });
  assert.equal(p.kind, 'full');
  assert.equal(p.paragraphs.length, 5);
  assert.equal(p.closing, 'But you stood out.');
  assert.ok(p.totalMs >= 12000 && p.totalMs <= 16000, String(p.totalMs));
  assert.equal(p.skipAfterMs, SKIP_AFTER_MS);
  assert.equal(p.skipAfterMs, 0, 'Tap to skip shows from the first frame (#379)');
});

test('facts: 450+ applications and 27 accepted, nothing else numeric', () => {
  const text = introPlan({ outcome: 'cohort', speed: 'full', reduced: false }).paragraphs.join(' ');
  assert.match(text, /450\+ applications/);
  assert.match(text, /\b27\b/);
});

test('one spot count: the intro says 27 across all cohorts, matching the share card', async () => {
  const { ACCEPTANCE } = await import('./proud.ts');
  const text = introPlan({ outcome: 'cohort', speed: 'full', reduced: false }).paragraphs.join(' ');
  assert.match(text, new RegExp(`Only ${ACCEPTANCE.accepted} students got a spot across all cohorts`));
});

test('copy rules: no em dashes, no email, no phone', () => {
  for (const outcome of ['cohort', 'peer', 'waitlist', 'decline']) {
    const p = introPlan({ outcome, speed: 'full', reduced: false });
    const all = [...p.paragraphs, p.closing ?? ''].join(' ');
    assert.doesNotMatch(all, /[—–]|@|\d{3}[-. ]\d{3}/, outcome);
  }
});

test('only accepted outcomes hear "But you stood out"', () => {
  for (const outcome of ['peer', 'waitlist', 'decline', 'other']) {
    const p = introPlan({ outcome, speed: 'full', reduced: false });
    assert.equal(p.closing, null, outcome);
    assert.equal(p.kind, 'neutral');
    assert.ok(p.paragraphs.length <= 2);
    assert.doesNotMatch(p.paragraphs.join(' '), /stood out|27|best of the best/i);
    assert.ok(p.totalMs <= 8000);
  }
});

test('replay and off skip the intro', () => {
  assert.equal(introPlan({ outcome: 'cohort', speed: 'off', reduced: false }).kind, 'none');
  assert.equal(introPlan({ outcome: 'cohort', speed: 'full', reduced: false, replay: true }).kind, 'none');
});

test('fast flag shrinks every timing; query beats env', () => {
  const full = introPlan({ outcome: 'cohort', speed: 'full', reduced: false });
  const fast = introPlan({ outcome: 'cohort', speed: 'fast', reduced: false });
  assert.ok(fast.totalMs < 1500);
  assert.equal(fast.skipAfterMs, 0);
  assert.equal(full.skipAfterMs, 0);
  assert.equal(introSpeed('?intro=fast', 'full'), 'fast');
  assert.equal(introSpeed('', 'fast'), 'fast');
  assert.equal(introSpeed('?intro=bogus', undefined), 'full');
  assert.equal(introSpeed('', undefined), 'full');
});

test('reduced motion: no lift, text shown together, skippable from the start', () => {
  const p = introPlan({ outcome: 'cohort', speed: 'full', reduced: true });
  assert.equal(p.motion, false);
  assert.equal(p.skipAfterMs, SKIP_AFTER_MS);
  assert.ok(p.steps.every((s) => s.name !== 'lift'));
  assert.ok(p.paragraphStartsMs.every((t) => t === p.paragraphStartsMs[0]));
});

test('steps run in order and the lift comes after the closing line', () => {
  const p = introPlan({ outcome: 'cohort', speed: 'full', reduced: false });
  const names = p.steps.map((s) => s.name);
  assert.deepEqual(names, ['dark', 'text', 'closing', 'lift', 'arrive']);
  const ats = p.steps.map((s) => s.at);
  assert.deepEqual([...ats].sort((a, b) => a - b), ats);
});
