import { test } from 'node:test';
import assert from 'node:assert/strict';
import { revealLetter, revealSteps, VENN_LOGO } from './reveal-letter.ts';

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

test('cohort-both: AWS is celebrated first, then Quadron as a second celebration, each with Venn beside the partner', () => {
  const steps = revealSteps({ outcome: 'cohort', firstName: 'Maya', cohorts: [cohort('quadron', 20), cohort('aws', 10)] });
  assert.equal(steps.length, 2);
  assert.match(steps[0].headline, /AWS/);
  assert.doesNotMatch(steps[0].headline, /Quadron/);
  assert.deepEqual(steps[0].logos.map((l) => l.alt), ['Venn', 'AWS']);
  assert.match(steps[1].headline, /Quadron/);
  assert.match(steps[1].headline, /too/i);
  assert.deepEqual(steps[1].logos.map((l) => l.alt), ['Venn', 'Quadron']);
  assert.equal(steps[0].greeting, 'Maya,');
  assert.doesNotMatch(steps.map(text).join('\n'), /dear applicant/i);
  assert.match(steps[0].paragraphs[0], /one of ten/);
  assert.match(steps[1].paragraphs[0], /one of twenty/);
});
test('single cohort and other outcomes stay one step', () => {
  assert.equal(revealSteps({ outcome: 'cohort', firstName: 'Maya', cohorts: [cohort('aws', 10)] }).length, 1);
  assert.equal(revealSteps({ outcome: 'peer', firstName: 'Maya' }).length, 1);
});

test('seat count says which cohort and ties to the one season total (#379)', () => {
  const t = revealLetter({ outcome: 'cohort', firstName: 'Maya', cohorts: [cohort('aws', 10)] }).paragraphs[0];
  assert.match(t, /one of ten students in the AWS cohort/);
  assert.match(t, /27 students .*across all cohorts/);
});
test('Next sentence follows the real order: cohort pages, share, then the email; no signing', () => {
  const t = revealLetter({ outcome: 'cohort', firstName: 'Maya', cohorts: [cohort('aws', 10)] }).paragraphs.at(-1)!;
  assert.doesNotMatch(t, /sign/i);
  assert.ok(t.indexOf('cohort') < t.indexOf('share') && t.indexOf('share') < t.indexOf('write'), t);
});
