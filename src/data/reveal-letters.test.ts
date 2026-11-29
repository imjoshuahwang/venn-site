import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lettersFor, DAN_EMAIL, resolveDanEmail, danCompose, dualLetters } from './reveal-letters.ts';
import { SHARE_TEXT, intentUrl, cohortLine, SIZES } from '../lib/portal/letter-share.ts';

const text = (slug: string, seatCap?: number | null) => lettersFor(slug, { seatCap })!.flatMap((s) => [s.title, s.lead ?? '', ...s.paragraphs, ...(s.list ?? []).map((x) => x.head + ' ' + x.text)]).join('\n');

test('aws letter takes its seat count from the cohort, never a literal', () => {
  assert.match(text('aws', 10), /one of ten students/);
  assert.match(text('aws', 7), /one of seven students/);
  assert.doesNotMatch(text('aws', null), /one of (ten|twenty|\d+) students/);
  assert.match(text('quadron', 20), /one of 20 students/);
  const src = readFileSync(new URL('./reveal-letters.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /\b(ten|10|twenty|20) students/);
});
test('aws letter names four real principles and never says partner', () => {
  const t = text('aws', 10);
  for (const p of ['Learn and Be Curious', 'Bias for Action', 'Think Big', 'Earn Trust']) assert.match(t, new RegExp(p));
  assert.doesNotMatch(t, /partner/i);
});
test('quadron letter ends on Write my email to Dan and never mentions AWS', () => {
  const s = lettersFor('quadron', { seatCap: 20 })!;
  assert.equal(s.at(-1)!.title, 'Email Dan.');
  assert.match(s.at(-1)!.action!.href, /^https:\/\/mail\.google\.com/);
  assert.doesNotMatch(text('quadron', 20), /aws|amazon|partner/i);
});
test('unknown cohort has no letter', () => { for (const k of ['cohort', 'constructor', '__proto__']) assert.equal(lettersFor(k, {}), null); });
test('share text and LinkedIn intent', () => {
  assert.equal(SHARE_TEXT, 'I got accepted into Venn Fall 2026');
  const u = new URL(intentUrl());
  assert.equal(u.origin + u.pathname, 'https://www.linkedin.com/feed/');
  assert.equal(u.searchParams.get('shareActive'), 'true');
  assert.equal(u.searchParams.get('text'), SHARE_TEXT);
});
test('dual card names both cohorts; sizes match the contract', () => {
  assert.equal(cohortLine(['AWS', 'Quadron']), 'AWS and Quadron');
  assert.equal(cohortLine(['AWS']), 'AWS');
  assert.deepEqual(SIZES, { square: { w: 1200, h: 1200 }, wide: { w: 1200, h: 627 } });
});

test('Write my email to Dan falls back to the example.com placeholder when no env var is set', () => {
  assert.equal(DAN_EMAIL, 'dan@example.com');
  const a = lettersFor('quadron', { seatCap: 20 })!.find((s) => s.action?.label === 'Write my email to Dan')!.action!;
  assert.equal(new URL(a.href).searchParams.get('to'), 'dan@example.com');
});

test('quadron letter is mostly about Dan: mentor, wants to help, fresh rollout, email to schedule, hands off', () => {
  const t = text('quadron', 20);
  assert.match(t, /Dan/);
  assert.match(t, /mentor/i);
  assert.match(t, /how Quadron can help/i);
  assert.match(t, /rollout/i);
  assert.match(t, /fresh out of development/i);
  assert.match(t, /schedule a time/i);
  assert.match(t, /Venn stays out of it/i);
});
test('Write my email to Dan points at the env address, with the fallback only when unset', () => {
  const href = lettersFor('quadron', { seatCap: 20, danEmail: 'dan@invented.test' })!.at(-1)!.action!.href;
  assert.equal(new URL(href).searchParams.get('to'), 'dan@invented.test');
  assert.ok(new URL(href).searchParams.get('cc'));
  assert.equal(resolveDanEmail('real@invented.test'), 'real@invented.test');
  assert.equal(resolveDanEmail(''), 'dan@example.com');
  assert.equal(resolveDanEmail(undefined), 'dan@example.com');
  assert.equal(new URL(danCompose('a@b.test')).searchParams.get('to'), 'a@b.test');
});
test('dual letters: AWS left, Quadron right, both seat counts from the rows, the balance line, Dan on the Quadron card', () => {
  const d = dualLetters([{ slug: 'quadron', name: 'Quadron', seatCap: 20 }, { slug: 'aws', name: 'AWS', seatCap: 10 }], { danEmail: 'dan@invented.test' })!;
  assert.deepEqual(d.cards.map((c) => c.slug), ['aws', 'quadron']);
  assert.match(d.cards[0].summary, /one of ten students/);
  assert.match(d.cards[1].summary, /one of 20 students/);
  assert.match(d.cards[1].summary, /Dan/);
  assert.match(d.balance, /recommend balancing both evenly/i);
  assert.equal(new URL(d.cards[1].action!.href).searchParams.get("to"), "dan@invented.test");
  assert.equal(d.cards[0].action, undefined);
});
test('dual letters exist only when both cohorts are present', () => {
  assert.equal(dualLetters([{ slug: 'aws', name: 'AWS' }], {}), null);
  assert.equal(dualLetters([], {}), null);
});

test('Write my email to Dan is the only action on the Quadron letters', () => {
  const actions = lettersFor('quadron', { seatCap: 20, danEmail: 'dan@invented.test' })!.filter((l) => l.action).map((l) => l.action!.label);
  assert.deepEqual(actions, ['Write my email to Dan']);
});
test('quadron path shows one photo of Dan and no screenshot', () => {
  const imgs = lettersFor('quadron', { seatCap: 20 })!.flatMap((s) => s.images ?? []);
  assert.deepEqual(imgs.map((i) => i.src), ['/quadron/dan-pratl.jpg']);
});

test('AWS framing comes on the first slide, before the cohort is explained (#379)', () => {
  const first = lettersFor('aws', { seatCap: 10 })![0].paragraphs.join(' ');
  assert.match(first, /AWS staff worked with Venn to build the curriculum/);
  assert.match(first, /Venn runs the program/);
  assert.match(first, /AWS tools are optional/);
});
test('AWS cohort copy never says club', () => {
  assert.doesNotMatch(text('aws', 10), /\bclub/i);
});
test('Quadron says what Dan wants before who he is, and his bio is one line (#379)', () => {
  const titles = lettersFor('quadron', { seatCap: 20 })!.map((s) => s.title);
  assert.ok(titles.findIndex((t) => /wants to talk/.test(t)) < titles.findIndex((t) => /Who is Dan/.test(t)), titles.join('|'));
  const who = lettersFor('quadron', { seatCap: 20 })!.find((s) => /Who is Dan/.test(s.title))!;
  assert.equal(who.list, undefined);
  assert.doesNotMatch(text('quadron', 20), /verification infrastructure|Ava Labs|Great Recession/);
});
