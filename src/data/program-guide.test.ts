import test from 'node:test';
import assert from 'node:assert/strict';
import { GUIDE, PILLARS, supportFor, guideText } from './program-guide.ts';

test('six pillars, each one plain line with an https source on aws.amazon.com', () => {
  assert.equal(PILLARS.length, 6);
  for (const p of PILLARS) {
    assert.ok(p.label && p.line && p.line.length < 140);
    assert.match(p.source, /^https:\/\/aws\.amazon\.com\//);
  }
});

test('guide covers ideate steps, materials, ideas, more ideas, question, build to submit, perks', () => {
  assert.ok(GUIDE.ideate.length >= 4);
  assert.ok(GUIDE.materials.length >= 3);
  assert.ok(GUIDE.ideas.length >= 3);
  assert.ok(GUIDE.past.length >= 2);
  assert.equal(GUIDE.question, 'Which AWS pillar do you want to align your project to?');
  assert.ok(GUIDE.build.length >= 3);
  assert.ok(GUIDE.logos.length >= 3 && GUIDE.logos.every((l) => /^\/logos\/.+\.(svg|png)$/.test(l.src) && !/aws/.test(l.src)));
});

test('framing: curriculum with AWS staff, Venn facilitates, no mentoring, tools optional', () => {
  const t = guideText();
  assert.match(t, /worked with AWS staff to build the curriculum/i);
  assert.match(t, /Venn facilitates/i);
  assert.match(t, /AWS staff do not mentor/i);
  assert.match(t, /optional/i);
  assert.match(t, /top 10%/i);
  assert.match(t, /referral/i);
  assert.match(t, /internships/i);
  assert.match(t, /research grants/i);
});

test('copy rules: no em dash, only the public contact address, no phone number', () => {
  const t = guideText();
  assert.doesNotMatch(t, /—|–/);
  assert.deepEqual(t.match(/[\w.+-]+@[\w-]+\.\w+/g) ?? [], ['contact@joinvenn.org']);
  assert.doesNotMatch(GUIDE.build.join(' '), /mentor/i);
  assert.equal(GUIDE.pastTitle, 'More ideas');
  assert.ok(GUIDE.past.every((l) => /^You could /.test(l)));
  assert.doesNotMatch(t, /\+?\d[\d\s().-]{8,}\d/);
});

test('support line: shown from PUBLIC_JOSH_PHONE, hidden when unset or junk', () => {
  assert.equal(supportFor(undefined), null);
  assert.equal(supportFor(''), null);
  assert.equal(supportFor('   '), null);
  assert.equal(supportFor('call me'), null);
  const s = supportFor(' +16505550100 ')!;
  assert.equal(s.href, 'sms:+16505550100');
  assert.equal(s.number, '+16505550100');
  assert.match(s.text, /text Josh/i);
});
