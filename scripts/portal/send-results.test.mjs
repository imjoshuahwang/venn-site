import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseArgs, pickRows, render, linkFor, firstName, sendOne, run, FROM, REPLY_TO } from './send-results.mjs';

const template = readFileSync(new URL('../../supabase/templates/results-ready.html', import.meta.url), 'utf8');
const row = (id, email, is_test = false, name = 'Ada Lovelace') => ({ id, applications: { name, email, is_test } });

test('dry run is the default; --send and --to parse', () => {
  assert.deepEqual(parseArgs([]), { send: false, to: null, test: false });
  assert.deepEqual(parseArgs(['--send', '--to', 'A@x.com, b@y.com']), { send: true, to: ['a@x.com', 'b@y.com'], test: false });
  assert.equal(parseArgs(['--test']).test, true);
  assert.throws(() => parseArgs(['--to']));
  assert.throws(() => parseArgs(['--nope']));
});

test('test applicants are skipped unless named with --to', () => {
  const rows = [row(1, 'real@x.com'), row(2, 'contact+portal-josh@joinvenn.org', true)];
  assert.deepEqual(pickRows(rows, null).map((r) => r.id), [1]);
  assert.deepEqual(pickRows(rows, ['contact+portal-josh@joinvenn.org']).map((r) => r.id), [2]);
});

test('email is human: one pill, one link, first name, no postal address', () => {
  const { html, text } = render(template, { name: 'Ada <b>Lovelace', link: linkFor('H', 'invite') });
  assert.equal((html.match(/<a /g) ?? []).length, 1);
  assert.equal((html.match(/border-radius:999px/g) ?? []).length, 1);
  assert.match(html, /Hi Ada,/);
  assert.match(html, /Sign in at joinvenn\.org/);
  assert.match(html, /token_hash=H&amp;type=invite&amp;next=\/portal\/set-password/);
  assert.match(text, /results are out/);
  assert.doesNotMatch(html + text, /\b(Street|Ave|CA 9\d{4})\b|{{/);
  assert.equal(firstName(''), 'there');
});

function fakeSb({ claimed }) {
  const calls = [];
  const chain = (t, op) => ({ eq() { return this; }, neq() { return this; }, is() { return this; }, select: async () => ({ data: claimed ? [{ id: 1 }] : [], error: null }), then: (f) => f({ error: null }) });
  return { calls, from: (t) => ({ update: (v) => { calls.push([t, v]); return chain(t, 'update'); }, insert: async (v) => { calls.push([t, 'insert']); return { error: null }; } }),
    auth: { admin: { generateLink: async () => ({ data: { user: { id: 'u' }, properties: { hashed_token: 'tok' } }, error: null }) } } };
}

test('a row someone else already claimed is never sent', async () => {
  let n = 0;
  const r = await sendOne({ allowlist: '*', sb: fakeSb({ claimed: false }), row: row(1, 'a@x.com'), template, from: 'f', resendKey: 'k', fetchImpl: async () => { n++; return { ok: true }; } });
  assert.equal(r, 'already'); assert.equal(n, 0);
});

test('a failed send releases the claim', async () => {
  const sb = fakeSb({ claimed: true });
  await assert.rejects(sendOne({ allowlist: '*', sb, row: row(1, 'a@x.com'), template, from: 'f', resendKey: 'k', fetchImpl: async () => ({ ok: false, status: 500, text: async () => 'no' }) }));
  assert.equal(sb.calls.at(-1)[1].emailed_at, null);
});

test('--test never picks a real applicant, even when --to names one', () => {
  const rows = [row(1, 'real@x.com'), row(2, 'imjoshuahwang+aws@gmail.com', true), row(3, 'imjoshuahwang+peer@gmail.com', true)];
  assert.deepEqual(pickRows(rows, null, true).map((r) => r.id), [2, 3]);
  assert.deepEqual(pickRows(rows, ['real@x.com'], true), []);
  assert.deepEqual(pickRows(rows, ['real@x.com', 'imjoshuahwang+aws@gmail.com'], true).map((r) => r.id), [2]);
});

test('mail goes From the verified domain with Reply-To contact@joinvenn.org', async () => {
  let body;
  await sendOne({ allowlist: '*', sb: fakeSb({ claimed: true }), row: row(1, 'a@x.com'), template, from: FROM, resendKey: 'k', fetchImpl: async (_u, o) => { body = JSON.parse(o.body); return { ok: true }; } });
  assert.equal(REPLY_TO, 'contact@joinvenn.org');
  assert.equal(body.reply_to, 'contact@joinvenn.org');
  assert.match(body.from, /<hello@vennstudentorgs\.com>$/);
});

test('missing student key: nothing sent, fetch never called, claim never taken', async () => {
  const sb = fakeSb({ claimed: true });
  let n = 0;
  const fetchImpl = async () => { n++; return { ok: true }; };
  await assert.rejects(sendOne({ allowlist: '*', sb, row: row(1, 'a@x.com'), template, from: FROM, resendKey: undefined, fetchImpl }), /STUDENT_RESEND_API_KEY/);
  await assert.rejects(run({ allowlist: '*', args: { send: true, to: null, test: false }, sb: { ...sb, from: () => ({ select: () => ({ eq() { return this; }, neq() { return this; }, is() { return this; }, order() { return this; }, limit: async () => ({ data: [row(1, 'a@x.com')], error: null }) }) }) }, template, from: FROM, resendKey: '', log() {}, fetchImpl }), /STUDENT_RESEND_API_KEY/);
  assert.equal(n, 0);
  assert.equal(sb.calls.length, 0);
});

test('logs carry row id and resend_id but no applicant email', async () => {
  const sb = fakeSb({ claimed: true });
  const pending = [row(5, 'ada.secret@example.com')];
  const lines = [];
  const base = sb.from;
  const sbq = { ...sb, from: (t) => { const f = base(t); return { ...f, select: () => ({ eq() { return this; }, neq() { return this; }, is() { return this; }, order() { return this; }, limit: async () => ({ data: pending, error: null }) }) }; } };
  const fetchImpl = async () => ({ ok: true, json: async () => ({ id: 're_abc' }) });
  await run({ allowlist: '*', args: { send: false, to: null, test: false }, sb: sbq, template, from: FROM, resendKey: 'k', log: (m) => lines.push(m) });
  await run({ allowlist: '*', args: { send: true, to: null, test: false }, sb: sbq, template, from: FROM, resendKey: 'k', log: (m) => lines.push(m), fetchImpl, sleep: async () => {} });
  const out = lines.join('\n');
  assert.doesNotMatch(out, /ada\.secret|@example\.com/);
  assert.match(out, /result 5 resend_id=re_abc/);
  assert.match(out, /sample for result 5/);
});

test('a failed send throws the status only, never the response body or an email', async () => {
  const sb = fakeSb({ claimed: true });
  await assert.rejects(
    sendOne({ allowlist: '*', sb, row: row(1, 'a@x.com'), template, from: FROM, resendKey: 'k', fetchImpl: async () => ({ ok: false, status: 422, text: async () => 'invalid to a@x.com' }) }),
    (e) => e.message === 'resend 422' && !e.message.includes('@'),
  );
});

test('429/5xx retries reuse the same Idempotency-Key; a 500 then 200 sends once with a plain-text part', async () => {
  const keys = []; const bodies = [];
  const answers = [{ ok: false, status: 500, text: async () => '' }, { ok: true, status: 200, json: async () => ({ id: 're_9' }) }];
  const slept = [];
  const r = await sendOne({ allowlist: '*', sb: fakeSb({ claimed: true }), row: row(1, 'a@x.com'), template, from: FROM, resendKey: 'k', sleep: async (ms) => { slept.push(ms); },
    fetchImpl: async (_u, o) => { keys.push(o.headers['Idempotency-Key']); bodies.push(JSON.parse(o.body)); return answers.shift(); } });
  assert.equal(r, 'sent');
  assert.equal(keys.length, 2); assert.equal(keys[0], keys[1]); assert.equal(slept.length, 1);
  assert.ok(bodies[1].text.includes('joinvenn.org')); assert.match(bodies[1].html, />Sign in at joinvenn\.org</);
});

test('three retries then give up: the claim is released', async () => {
  const sb = fakeSb({ claimed: true }); let n = 0;
  await assert.rejects(sendOne({ allowlist: '*', sb, row: row(1, 'a@x.com'), template, from: FROM, resendKey: 'k', sleep: async () => {}, fetchImpl: async () => { n++; return { ok: false, status: 429, text: async () => '' }; } }), /resend 429/);
  assert.equal(n, 4); assert.equal(sb.calls.at(-1)[1].emailed_at, null);
});

test('SEND_ALLOWLIST unset or not matching refuses before any claim, fetch or log of the address', async () => {
  let n = 0; const lines = [];
  const sb = { from() { n++; throw new Error('touched db'); } };
  const fetchImpl = async () => { n++; return { ok: true }; };
  assert.equal(await sendOne({ sb, row: row(1, 'refuse-check@example.com'), template, from: FROM, resendKey: 'k', fetchImpl }), 'not_allowlisted');
  assert.equal(await sendOne({ sb, row: row(1, 'refuse-check@example.com'), template, from: FROM, resendKey: 'k', allowlist: 'imjoshuahwang+*@gmail.com', fetchImpl }), 'not_allowlisted');
  assert.equal(n, 0);
  const sbq = { from: () => ({ select: () => ({ eq() { return this; }, neq() { return this; }, is() { return this; }, order() { return this; }, limit: async () => ({ data: [row(1, 'refuse-check@example.com')], error: null }) }) }) };
  const r = await run({ args: { send: true, to: null, test: false }, sb: sbq, template, from: FROM, resendKey: 'k', allowlist: 'imjoshuahwang+*@gmail.com', log: (m) => lines.push(m), fetchImpl, sleep: async () => {} });
  assert.deepEqual(r, { sent: 0, failed: 0, refused: 1 });
  assert.ok(lines.some((l) => l.includes('not_allowlisted')));
  assert.ok(!lines.join().includes('example.com'));
});

import { renderNts, nextLink, makeNtsLink, NTS_SUBJECT, dedupe } from './send-results.mjs';
const ntsTemplate = readFileSync(new URL('../../supabase/templates/results-not-this-season.html', import.meta.url), 'utf8');

test('warm no: short, human, one link to the no-account page, no sign-in or dates', () => {
  const { html, text } = renderNts(ntsTemplate, { name: 'Ada <b>Lovelace', link: nextLink('TOK') });
  assert.equal((html.match(/<a /g) ?? []).length, 1);
  assert.match(html, /Hi Ada,/);
  assert.match(html, /href="https:\/\/joinvenn\.org\/next\/TOK"/);
  assert.equal((html.match(/<p>/g) ?? []).length, 4); // greeting, two sentences-paragraphs, sign-off
  assert.doesNotMatch(html + text, /password|sign in|20\d\d|{{|\b(Street|Ave)\b/i);
  assert.ok(text.split('\n\n').slice(1, 3).join(' ').split(/(?<=\.)\s/).length <= 4);
  assert.match(NTS_SUBJECT, /application/);
});

test('a not_this_season row gets the warm no and only a token hash is stored', async () => {
  const sb = fakeSb({ claimed: true }); const bodies = [];
  const r = await sendOne({ allowlist: '*', sb, row: { ...row(7, 'a@x.com'), outcome: 'not_this_season' }, template, ntsTemplate, from: 'f', resendKey: 'k', fetchImpl: async (_u, o) => { bodies.push(JSON.parse(o.body)); return { ok: true, json: async () => ({ id: 'i' }) }; } });
  assert.equal(r, 'sent');
  assert.equal(bodies[0].subject, NTS_SUBJECT);
  const tok = /\/next\/([\w-]+)/.exec(bodies[0].text)[1];
  const upd = sb.calls.find(([t, v]) => t === 'results' && v.next_token_hash);
  assert.notEqual(upd[1].next_token_hash, tok);
  assert.match(upd[1].next_token_hash, /^[0-9a-f]{64}$/);
  assert.ok(!sb.calls.some(([t]) => t === 'portal_links'));
});

// AWS is parked (#409): only Quadron people are mailed. A cohort-aws row is skipped and left pending (never claimed), a cohort-both row gets the one
// partner-neutral results mail, quadron and non-accepted rows are unchanged. PARK_AWS is the single switch.
import { PARK_AWS, SUBJECT } from './send-results.mjs';
const aws = { slug: 'aws' }, quadron = { slug: 'quadron' };
const cohortRow = (id, outcome, ...cohorts) => ({ ...row(id, `p${id}@x.com`), outcome, cohort: cohorts[0] ?? null, ...(cohorts.length > 1 ? { cohorts } : {}) });
const sentBodies = () => { const bodies = []; return { bodies, fetchImpl: async (_u, o) => { bodies.push(JSON.parse(o.body)); return { ok: true, json: async () => ({ id: 'i' }) }; } }; };

test('AWS is parked by default', () => assert.equal(PARK_AWS, true));

test('park on: a cohort-aws row is skipped, never claimed, never mailed, left pending', async () => {
  const sb = fakeSb({ claimed: true }); const { bodies, fetchImpl } = sentBodies();
  const r = await sendOne({ allowlist: '*', sb, row: cohortRow(1, 'cohort', aws), template, from: FROM, resendKey: 'k', fetchImpl, parkAws: true });
  assert.equal(r, 'parked');
  assert.equal(bodies.length, 0);
  assert.equal(sb.calls.length, 0); // no claim, so emailed_at stays null
});

test('park on: a cohort-both row gets the one results mail, no AWS in it', async () => {
  const sb = fakeSb({ claimed: true }); const { bodies, fetchImpl } = sentBodies();
  const r = await sendOne({ allowlist: '*', sb, row: cohortRow(2, 'cohort', aws, quadron), template, from: FROM, resendKey: 'k', fetchImpl, parkAws: true });
  assert.equal(r, 'sent');
  assert.equal(bodies[0].subject, SUBJECT);
  assert.doesNotMatch(bodies[0].html + bodies[0].text, /aws|amazon/i);
});

test('park on: a cohort-quadron row is sent as before', async () => {
  const sb = fakeSb({ claimed: true }); const { bodies, fetchImpl } = sentBodies();
  const r = await sendOne({ allowlist: '*', sb, row: cohortRow(3, 'cohort', quadron), template, from: FROM, resendKey: 'k', fetchImpl, parkAws: true });
  assert.equal(r, 'sent');
  assert.equal(bodies[0].subject, SUBJECT);
});

test('every non-accepted outcome gets the warm no (#412)', async () => {
  for (const [id, outcome] of [[4, 'network_waitlist'], [5, 'track_waitlist'], [6, 'not_this_season'], [7, 'peer']]) {
    const sb = fakeSb({ claimed: true }); const { bodies, fetchImpl } = sentBodies();
    const r = await sendOne({ allowlist: '*', sb, row: cohortRow(id, outcome), template, ntsTemplate, from: FROM, resendKey: 'k', fetchImpl, parkAws: true });
    assert.equal(r, 'sent');
    assert.equal(bodies[0].subject, NTS_SUBJECT);
    assert.match(bodies[0].text, /4\.3%/);
  }
});

test('park off: one flip un-parks a cohort-aws row', async () => {
  const sb = fakeSb({ claimed: true }); const { bodies, fetchImpl } = sentBodies();
  assert.equal(await sendOne({ allowlist: '*', sb, row: cohortRow(1, 'cohort', aws), template, from: FROM, resendKey: 'k', fetchImpl, parkAws: false }), 'sent');
  assert.equal(bodies.length, 1);
});

test('run with park on: aws rows are left out of the send and logged as parked', async () => {
  const pending = [cohortRow(1, 'cohort', aws), cohortRow(2, 'cohort', quadron), cohortRow(3, 'cohort', aws, quadron)];
  const sbq = { ...fakeSb({ claimed: true }), from: () => ({ select: () => ({ eq() { return this; }, neq() { return this; }, is() { return this; }, order() { return this; }, limit: async () => ({ data: pending, error: null }) }), update: () => ({ eq() { return this; }, is() { return this; }, select: async () => ({ data: [{ id: 1 }], error: null }) }), insert: async () => ({ error: null }) }) };
  const { bodies, fetchImpl } = sentBodies(); const lines = [];
  const r = await run({ allowlist: '*', args: { send: true, to: null, test: false }, sb: sbq, template, from: FROM, resendKey: 'k', log: (m) => lines.push(m), fetchImpl, sleep: async () => {}, parkAws: true });
  assert.equal(r.sent, 2); assert.equal(bodies.length, 2);
  assert.match(lines.join('\n'), /1 parked/);
});

test('dedupe: one mail per address, never a no to an accepted address (#412)', () => {
  const rows = [cohortRow(1, 'not_this_season'), cohortRow(2, 'peer'), cohortRow(3, 'peer')];
  rows[0].applications.email = 'In@x.com'; rows[1].applications.email = 'in@x.com '; rows[2].applications.email = 'acc@x.com';
  assert.deepEqual(dedupe(rows, new Set(['acc@x.com'])).map((r) => r.id), [1]);
});
