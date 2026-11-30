import { test } from 'node:test';
import assert from 'node:assert/strict';
import { founderMailto } from './founder-mail.ts';
import { danCompose, lettersFor, dualLetters } from '../../data/reveal-letters.ts';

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
    danCompose('d@x.test'),
    lettersFor('quadron', { danEmail: 'd@x.test' })!.flatMap((s) => (s.action ? [s.action.href] : []))[0],
    dualLetters([{ slug: 'aws', name: 'AWS' }, { slug: 'quadron', name: 'Quadron' }], { danEmail: 'd@x.test' })!.cards[1].action!.href,
  ];
  for (const l of links) assert.ok((new URL(l).searchParams.get('body') ?? '').trim().length > 20, 'never a blank email');
  for (const l of links) { const u = new URL(l); assert.equal(u.origin + u.pathname, 'https://mail.google.com/mail/'); assert.equal(u.searchParams.get('to'), 'd@x.test'); assert.ok(u.searchParams.get('cc')); }
});
test('Write my email to Dan opens Gmail compose, not a mailto that does nothing without a mail app (#386)', () => {
  const a = lettersFor('quadron', { danEmail: 'd@x.test' })!.at(-1)!.action!;
  assert.equal(a.label, 'Write my email to Dan');
  assert.match(a.href, /^https:\/\/mail\.google\.com\/mail\/\?view=cm/);
});
