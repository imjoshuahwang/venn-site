import test from 'node:test';
import assert from 'node:assert/strict';
import { composeUrl, ccFromEnv, composeBody, mailtoUrl, composeCopyText } from './compose.ts';

const answers = [{ q: 'What do you want to do?', a: 'Run a hack night & demo day' }, { q: 'More?', a: 'Line one\nLine two #1 100%' }];

test('composeUrl: native Gmail compose, to, cc, subject with name, body round-trips', () => {
  const raw = composeUrl({ name: 'Maya', answers, cc: 'boss@example.org' });
  assert.ok(raw.startsWith('https://mail.google.com/mail/?view=cm&to=contact%40joinvenn.org&cc=boss%40example.org&su='));
  const u = new URL(raw);
  assert.equal(u.searchParams.get('to'), 'contact@joinvenn.org');
  assert.equal(u.searchParams.get('cc'), 'boss@example.org');
  assert.match(u.searchParams.get('su')!, /Maya/);
  const body = u.searchParams.get('body')!;
  assert.ok(body.includes('Run a hack night & demo day') && body.includes('Line one\nLine two #1 100%'));
  assert.ok(!/[\n ]/.test(raw), 'nothing raw in the url');
  assert.equal(raw.split('?')[1].split('&').length, 5, 'no raw & inside values');
});

test('cc comes from env and falls back to example.com', () => {
  assert.equal(ccFromEnv('team@example.org'), 'team@example.org');
  assert.equal(ccFromEnv(undefined), 'cc@example.com');
  assert.equal(ccFromEnv('not an email'), 'cc@example.com');
  assert.equal(new URL(composeUrl({ name: 'Maya', answers })).searchParams.get('cc'), 'cc@example.com');
});

test('a blank name still gives a usable subject', () => {
  assert.match(new URL(composeUrl({ name: ' ', answers })).searchParams.get('su')!, /a new student/);
});

test('skipped questions leave the email, they do not show a placeholder', () => {
  const body = composeBody('Maya', [{ q: 'One?', a: 'Yes' }, { q: 'Two?', a: '  ' }]);
  assert.ok(body.includes('One?\nYes'));
  assert.ok(!body.includes('Two?') && !/no answer/i.test(body));
});

test('no Gmail: mailto and copy text carry the same to, cc, subject and body', () => {
  const m = mailtoUrl({ name: 'Maya', answers, cc: 'boss@example.org' });
  assert.ok(m.startsWith('mailto:contact@joinvenn.org?'));
  const u = new URL(m);
  assert.equal(u.searchParams.get('cc'), 'boss@example.org');
  assert.match(u.searchParams.get('subject')!, /Maya/);
  assert.ok(u.searchParams.get('body')!.includes('Line one\nLine two #1 100%'));
  const c = composeCopyText({ name: 'Maya', answers, cc: 'boss@example.org' });
  assert.ok(c.startsWith('To: contact@joinvenn.org\nCc: boss@example.org\nSubject: ') && c.includes('Run a hack night & demo day'));
});

test('to Dan: Gmail and mailto go to Dan with the Venn cc, and the greeting names Dan (#386)', () => {
  const o = { name: 'Maya', answers, cc: 'boss@example.org', to: 'dan@invented.test', greet: 'Dan' };
  const u = new URL(composeUrl(o));
  assert.equal(u.searchParams.get('to'), 'dan@invented.test');
  assert.equal(u.searchParams.get('cc'), 'boss@example.org');
  assert.ok(u.searchParams.get('body')!.startsWith('Hi Dan,'));
  assert.ok(mailtoUrl(o).startsWith('mailto:dan@invented.test?cc=boss%40example.org'));
  assert.ok(composeCopyText(o).startsWith('To: dan@invented.test\nCc: boss@example.org'));
});
