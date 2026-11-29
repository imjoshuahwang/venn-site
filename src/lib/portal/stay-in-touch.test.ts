import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PILLARS } from '../../data/program-guide.ts';
import { refFor, subjectFor, bodyFor, mailtoFor, safePath, QUESTIONS } from './stay-in-touch.ts';

test('ref is stable and exactly 4 digits', () => {
  for (const id of ['a1', 'f3b2c1d0-0000-4000-8000-000000000001', '', 'zzzz']) {
    assert.match(refFor(id), /^\d{4}$/);
    assert.equal(refFor(id), refFor(id));
  }
  assert.notEqual(refFor('maya'), refFor('theo'));
});

test('subject format', () => assert.equal(subjectFor('0042'), 'Venn Fall 2026 ref 0042'));

test('body has exactly 5 numbered questions with blank space after each', () => {
  const b = bodyFor();
  assert.equal(QUESTIONS.length, 5);
  assert.equal((b.match(/\?$/gm) ?? []).length, 5);
  assert.equal((b.match(/^\d\. /gm) ?? []).length, 5);
  assert.match(b, /^Hi Venn team,/);
});

test('every question has an example answer, plain words, no em dashes, and the pillar question lists the pillars', () => {
  const b = bodyFor();
  assert.equal((b.match(/^Example: /gm) ?? []).length, 5);
  assert.ok(!/\u2014/.test(b));
  assert.ok(QUESTIONS.some((x) => /AWS pillar/.test(x.q) && PILLARS.every((p) => x.example.includes(p.label))));
  assert.ok(QUESTIONS.every((x) => !/club/i.test(x.q)), 'the word is Thing');
});

test('mailto carries encoded subject and body to the Venn team', () => {
  const u = mailtoFor('applicant-1');
  assert.ok(u.startsWith('mailto:contact@joinvenn.org?subject='));
  assert.ok(u.includes(encodeURIComponent(subjectFor(refFor('applicant-1')))));
  assert.ok(u.includes(encodeURIComponent(bodyFor())));
});

test('safePath keeps same-site paths and rejects open redirects', () => {
  assert.equal(safePath('/demo', '/x'), '/demo');
  for (const v of ['//evil.com', '/\\evil.com', 'https://evil.com', '/\t/evil.com', null, '']) assert.equal(safePath(v, '/x'), '/x');
});
