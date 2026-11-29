import { test } from 'node:test';
import assert from 'node:assert/strict';
import { founderMailto } from './founder-mail.ts';
import { danMailto, lettersFor, dualLetters } from '../../data/reveal-letters.ts';

test('to is Dan and cc is Venn, both from the given env values', () => {
  const h = founderMailto('Hi', { to: 'dan@corp.test', cc: 'venn@corp.test' });
  assert.match(h, /^mailto:dan@corp\.test\?/);
  assert.equal(new URL(h).searchParams.get('cc'), 'venn@corp.test');
  assert.equal(new URL(h).searchParams.get('subject'), 'Hi');
});
test('falls back to example.com when env is missing or blank', () => {
  const h = founderMailto('Hi', { to: '  ', cc: null });
  assert.match(h, /^mailto:dan@example\.com\?/);
  assert.equal(new URL(h).searchParams.get('cc'), 'cc@example.com');
});
test('every Quadron email link carries to and cc', () => {
  const links = [
    danMailto('d@x.test'),
    lettersFor('quadron', { danEmail: 'd@x.test' })!.flatMap((s) => (s.action ? [s.action.href] : []))[0],
    dualLetters([{ slug: 'aws', name: 'AWS' }, { slug: 'quadron', name: 'Quadron' }], { danEmail: 'd@x.test' })!.cards[1].action!.href,
  ];
  for (const l of links) { assert.match(l, /^mailto:d@x\.test\?/); assert.ok(new URL(l).searchParams.get('cc')); }
});
