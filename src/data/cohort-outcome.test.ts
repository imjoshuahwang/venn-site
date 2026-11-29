import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveCohortOutcome } from './cohort-outcome.ts';

const aws = { slug: 'aws', name: 'AWS Fall Cohort 2026', seat_cap: 10 };
const quadron = { slug: 'quadron', name: 'Quadron Fall Cohort 2026', seat_cap: 20 };

test('AWS only', () => {
  const o = resolveCohortOutcome({ outcome: 'cohort', cohort: aws });
  assert.equal(o.kind, 'aws');
  assert.deepEqual(o.slugs, ['aws']);
  assert.equal(o.headline, 'Accepted into AWS');
});

test('Quadron only', () => {
  const o = resolveCohortOutcome({ outcome: 'cohort', cohort: quadron });
  assert.equal(o.kind, 'quadron');
  assert.deepEqual(o.slugs, ['quadron']);
  assert.equal(o.headline, 'Accepted into Quadron');
});

test('both, in any row order, is its own outcome with both letters', () => {
  for (const cohorts of [[aws, quadron], [quadron, aws]]) {
    const o = resolveCohortOutcome({ outcome: 'cohort', cohort: aws, cohorts });
    assert.equal(o.kind, 'both');
    assert.deepEqual(o.slugs, ['aws', 'quadron']);
    assert.equal(o.headline, 'Accepted into AWS and Quadron');
  }
});

test('a cohorts list of one follows that cohort, not the cohort column', () => {
  assert.equal(resolveCohortOutcome({ outcome: 'cohort', cohort: aws, cohorts: [quadron] }).kind, 'quadron');
});

test('non-accepted outcomes and unknown cohorts resolve to none', () => {
  for (const outcome of ['peer', 'network_waitlist', 'track_waitlist', 'not_this_season']) {
    assert.equal(resolveCohortOutcome({ outcome, cohort: null }).kind, 'none');
  }
  const o = resolveCohortOutcome({ outcome: 'cohort', cohort: { slug: 'other', name: 'X' } });
  assert.equal(o.kind, 'none');
  assert.equal(o.headline, null);
});
