import { test } from 'node:test';
import assert from 'node:assert/strict';
import { revealLetter, VENN_LOGO } from './reveal-letter.ts';

const cohort = (slug: string, seatCap: number | null) => ({ slug, name: `${slug} Fall Cohort 2026`, seatCap });
const all = ['cohort', 'peer', 'network_waitlist', 'track_waitlist', 'not_this_season'] as const;
const text = (l: ReturnType<typeof revealLetter>) => [l.greeting, l.headline, ...l.paragraphs].join('\n');

test('every letter greets a known first name and never says Dear applicant', () => {
  for (const o of all) {
    const l = revealLetter({ outcome: o, firstName: 'Maya', cohorts: o === 'cohort' ? [cohort('aws', 10)] : [] });
    assert.equal(l.greeting, 'Maya,');
    assert.doesNotMatch(text(l), /dear applicant/i);
  }
});
test('no name: a plain greeting, still no Dear applicant', () => {
  assert.doesNotMatch(text(revealLetter({ outcome: 'cohort', firstName: null, cohorts: [cohort('aws', 10)] })), /dear applicant/i);
});
test('seat count words come from seatCap, two values', () => {
  assert.match(text(revealLetter({ outcome: 'cohort', firstName: 'Maya', cohorts: [cohort('aws', 10)] })), /one of ten/);
  assert.match(text(revealLetter({ outcome: 'cohort', firstName: 'Maya', cohorts: [cohort('quadron', 7)] })), /one of seven/);
  assert.doesNotMatch(text(revealLetter({ outcome: 'cohort', firstName: 'Maya', cohorts: [cohort('quadron', 7)] })), /ten/);
});
test('Venn logo on every letter, partner logos beside it for cohorts', () => {
  for (const o of all) assert.equal(revealLetter({ outcome: o, firstName: 'Maya', cohorts: [] }).logos[0].src, VENN_LOGO);
  const both = revealLetter({ outcome: 'cohort', firstName: 'Maya', cohorts: [cohort('aws', 10), cohort('quadron', 20)] });
  assert.deepEqual(both.logos.map((x) => x.alt), ['Venn', 'AWS', 'Quadron']);
  assert.match(text(both), /AWS and Quadron/);
});
test('cohort letter names the cohort, why it matters and what happens next', () => {
  const t = text(revealLetter({ outcome: 'cohort', firstName: 'Maya', cohorts: [cohort('aws', 10)] }));
  assert.match(t, /Fall 2026/); assert.match(t, /next/i);
});
