import test from 'node:test';
import assert from 'node:assert/strict';
import { questionsFor, recipientsFor, hasAnswer, doneLines } from './guided-email.ts';
import { composeUrl, mailtoUrl } from './compose.ts';

test('recipients: AWS is Venn, Quadron is Dan, both is Venn then Dan', () => {
  assert.deepEqual(recipientsFor(['aws']), ['venn']);
  assert.deepEqual(recipientsFor(['quadron']), ['dan']);
  assert.deepEqual(recipientsFor(['quadron', 'aws']), ['venn', 'dan']);
  assert.deepEqual(recipientsFor([]), []);
});

test('five questions per recipient, each with what to put in and an example, plain words', () => {
  for (const r of ['venn', 'dan'] as const) {
    const qs = questionsFor(r);
    assert.equal(qs.length, 5);
    for (const q of qs) {
      assert.ok(q.q && q.hint && q.example, q.q);
      assert.doesNotMatch(JSON.stringify(q), /—|\bclub\b/i);
    }
  }
  assert.ok(questionsFor('venn').some((q) => q.pillar), 'AWS asks for a pillar');
  assert.ok(!questionsFor('dan').some((q) => q.pillar));
  assert.match(questionsFor('dan')[3].q, /Quadron/);
});

test('a blank answer set never counts as writable; one real answer does', () => {
  assert.equal(hasAnswer(['', '  ', '\n']), false);
  assert.equal(hasAnswer(['', 'We ran 4 workshops']), true);
});

test('compose links always carry a body and the right recipient', () => {
  for (const to of ['venn@example.org', 'dan@example.org']) {
    const o = { name: 'Maya', to, answers: [{ q: 'Q?', a: 'An answer' }] };
    for (const href of [composeUrl(o), mailtoUrl(o)]) {
      const u = new URL(href);
      assert.ok((u.searchParams.get('body') ?? '').includes('An answer'));
    }
    assert.equal(new URL(composeUrl(o)).searchParams.get('to'), to);
  }
});

test('done screen: Quadron waits on Dan, AWS gets a personal reply and a team member, both says both', () => {
  assert.match(doneLines(['dan']).join(' '), /wait for Dan.s reply/i);
  assert.match(doneLines(['dan']).join(' '), /keep in touch with him/i);
  assert.match(doneLines(['venn']).join(' '), /reply to your email personally/i);
  assert.match(doneLines(['venn']).join(' '), /member of the Venn team will work with you to flesh out and run your idea/i);
  assert.equal(doneLines(['venn', 'dan']).length, 2);
  for (const l of doneLines(['venn', 'dan'])) assert.doesNotMatch(l, /—/);
});
