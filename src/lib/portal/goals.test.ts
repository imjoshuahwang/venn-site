import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseGoals, FALLBACK_GOALS } from './goals.ts';

const g = [{ title: 'Launch the tutoring bot', how: 'Build it on Lambda with your mentor.' }];

test('valid goals pass through as personal', () => assert.deepEqual(parseGoals(g), { goals: g, personal: true }));
test('a JSON string is parsed', () => assert.deepEqual(parseGoals(JSON.stringify(g)), { goals: g, personal: true }));
test('absent or malformed input falls back', () => {
  for (const bad of [undefined, null, '', '{nope', 'x', 7, {}, [], [{}], [{ title: 'a' }], [null], [{ title: ' ', how: 'b' }]]) {
    assert.deepEqual(parseGoals(bad), { goals: FALLBACK_GOALS, personal: false }, JSON.stringify(bad));
  }
});
test('invalid entries are dropped, text trimmed, count capped at 5', () => {
  const many = Array.from({ length: 8 }, (_, i) => ({ title: ` t${i} `, how: ` h${i} ` }));
  const r = parseGoals([{ title: 1, how: 2 }, ...many]);
  assert.equal(r.goals.length, 5);
  assert.deepEqual(r.goals[0], { title: 't0', how: 'h0' });
});
