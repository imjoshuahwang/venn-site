import test from 'node:test';
import assert from 'node:assert/strict';
import { MOU_COPY, MOU_TEXT, goalLine } from './mou.ts';

test('18+ agreement says Thing, never org or MOU, and does not point at a goal that is not on the page (#380)', () => {
  const all = JSON.stringify([MOU_TEXT, MOU_COPY.heading, MOU_COPY.agreeLabel, MOU_COPY.orgs(2)]);
  assert.doesNotMatch(all, /\borgs?\b|\bMOU\b|goal above/i);
  assert.match(MOU_TEXT.join(' '), /Thing/);
  assert.match(MOU_TEXT.join(' '), /shown above the agreement/);
});

test('goalLine trims a real goal and drops anything else', () => {
  assert.equal(goalLine('  Build a demo  '), 'Build a demo');
  assert.equal(goalLine(null), '');
  assert.equal(goalLine('   '), '');
});
