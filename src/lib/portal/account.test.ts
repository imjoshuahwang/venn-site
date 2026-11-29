import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { validateAccount, showDemoChrome, resultsCta } from './account.ts';

test('an empty form changes nothing and is fine', () => {
  assert.deepEqual(validateAccount({}), { ok: true, birthday: null, phone: null, email: null });
});
test('a good form is cleaned up', () => {
  const r = validateAccount({ birthday: '2009-05-01', phone: '+1 (415) 555-0100', email: ' Me@Example.com ' }, new Date('2026-11-28'));
  assert.deepEqual(r, { ok: true, birthday: '2009-05-01', phone: '+14155550100', email: 'me@example.com' });
});
test('bad values say what to fix in plain words', () => {
  assert.match(String((validateAccount({ birthday: '2030-01-01' }) as { error: string }).error), /birthday/i);
  assert.match(String((validateAccount({ phone: '555' }) as { error: string }).error), /country code/i);
  assert.match(String((validateAccount({ email: 'nope' }) as { error: string }).error), /email/i);
});
test('demo chrome shows only in dev with a demo session', () => {
  assert.equal(showDemoChrome({ dev: true, demoSession: true }), true);
  assert.equal(showDemoChrome({ dev: true, demoSession: false }), false);
  assert.equal(showDemoChrome({ dev: false, demoSession: true }), false);
});
test('the results link changes once results are seen', () => {
  assert.equal(resultsCta(false), 'View your results');
  assert.equal(resultsCta(true), 'See your results again');
});
test('prod routes never render Back to demo or demo chrome', () => {
  const walk = (d: string): string[] => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
  const files = ['src/pages', 'src/components', 'src/layouts'].flatMap(walk).filter((f) => /\.(astro|ts)$/.test(f) && !f.endsWith('.test.ts'));
  for (const f of files) {
    const s = readFileSync(f, 'utf8');
    if (/Back to demo/i.test(s)) assert.match(s, /showDemoChrome\(/, `${f} renders demo chrome without the gate`);
  }
  assert.doesNotMatch(readFileSync('src/layouts/Portal.astro', 'utf8'), /Back to demo/);
});
