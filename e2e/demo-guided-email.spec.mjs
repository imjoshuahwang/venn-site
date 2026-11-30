// Guided email writer (#403): after the share, one question per step, then a prefilled compose per recipient, then the done screen.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import * as pw from 'playwright';
import { localServerEnv } from '../scripts/qa/portal.mjs';
import { stopServer } from '../scripts/qa/dev-server.mjs';

const PORT = process.env.DEMO_PORT || '8131';
const BASE = process.env.BASE || `http://127.0.0.1:${PORT}`;
let server, browser;
before(async () => {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/SUPABASE|TURNSTILE|RESEND/.test(k)));
  server = spawn('npx', ['astro', 'dev', '--host', '127.0.0.1', '--port', new URL(BASE).port], { env: localServerEnv('http://127.0.0.1:1', 'x', { PUBLIC_QUADRON_CONTACT_EMAIL: 'dan@example.org' }, env), stdio: 'ignore', detached: true });
  for (let i = 0; i < 120; i++) {
    if (await fetch(`${BASE}/demo`).then((r) => r.ok, () => false)) break;
    await new Promise((r) => setTimeout(r, 500));
  }
  browser = await pw.chromium.launch();
});
after(async () => { await browser?.close(); stopServer(server); });

const current = (page) => page.locator('[data-slide][data-pos="current"]');
async function walk(outcome) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [], external = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('request', (r) => /supabase\.co/.test(r.url()) && external.push(r.url()));
  await page.goto(`${BASE}/demo`);
  await page.getByLabel('Already onboarded').check();
  await page.locator(`button[value="${outcome}"]`).click();
  await page.frameLocator('iframe[title="Email"]').locator('a[href*="/portal/set-password?token="]').first().click();
  await page.waitForURL(/\/portal\/set-password/);
  await page.goto(`${BASE}/portal`);
  await page.locator('[data-ceremony][data-ready]').waitFor({ state: 'attached' });
  await current(page).getByRole('button', { name: 'Open' }).click();
  await current(page).getByRole('button', { name: 'Continue' }).click();
  for (let i = 0; i < 3 && !(await page.locator('[data-slide][data-pos="current"] [data-letter-slot]').count()); i++) {
    await page.waitForTimeout(500);
    await current(page).locator('[data-next]').click();
  }
  return { ctx, page, errors, external };
}

const next = (page) => current(page).locator('[data-next]').first().click();
async function toShare(page) {
  for (let i = 0; i < 20 && !(await page.locator('[data-share-slide][data-pos="current"]').count()); i++) {
    await page.waitForTimeout(150);
    await next(page);
  }
  await page.locator('[data-share-slide][data-pos="current"]').waitFor();
}
const ADDR = { venn: 'contact@joinvenn.org', dan: 'dan@example.org' };
async function writeOne(page, who, answer) {
  const slides = page.locator(`[data-gq="${who}"]`);
  const n = await slides.count();
  assert.equal(n, 5, `five questions for ${who}`);
  for (let i = 0; i < n; i++) {
    const s = current(page);
    assert.equal(await s.getAttribute('data-gq'), who, 'question slide');
    assert.ok((await s.locator('.lead').innerText()).length > 5, 'says what to put in');
    if (answer) {
      if (await s.locator('.pillar').count()) await s.locator('.pillar').first().click();
      else await s.locator('textarea').fill(`${answer} ${i}`);
    }
    await next(page);
  }
}
async function checkCompose(page, who, answer) {
  const s = current(page);
  await s.locator('[data-compose]').waitFor();
  const g = new URL(await s.locator('[data-compose]').getAttribute('href'));
  assert.equal(g.origin + g.pathname, 'https://mail.google.com/mail/');
  assert.equal(g.searchParams.get('to'), ADDR[who]);
  const gb = g.searchParams.get('body') ?? '';
  assert.ok(gb.includes(answer), 'gmail body has the answers');
  const m = await s.locator('[data-mailto]').getAttribute('href');
  assert.ok(m.startsWith(`mailto:${ADDR[who]}?`), 'mailto recipient');
  const mb = new URL(m).searchParams.get('body') ?? '';
  assert.ok(mb.includes(answer), 'mailto body has the answers');
  assert.equal(gb, mb);
  return page.screenshot({ path: `/tmp/403-${who}-compose.png` });
}

for (const [outcome, who, done] of [
  ['cohort-aws', ['venn'], [/reply to your email personally/, /member of the Venn team will work with you to flesh out and run your idea/]],
  ['cohort-quadron', ['dan'], [/wait for Dan/i, /keep in touch with him/]],
  ['cohort-both', ['venn', 'dan'], [/reply to your email personally/, /wait for Dan/i]],
]) {
  test(`${outcome}: steps say Continue, guided email per recipient, every compose link prefilled, then done`, async () => {
    const { ctx, page, errors, external } = await walk(outcome);
    for (let i = 0; i < 20 && !(await page.locator('[data-share-slide][data-pos="current"]').count()); i++) {
      const cta = (await current(page).locator('[data-next]').first().innerText()).trim();
      assert.ok(cta === 'Continue' || cta === 'Open' || cta === 'Next', `plain Continue before the share, got "${cta}"`);
      assert.equal(await current(page).locator('[data-letter-action]').count(), 0, 'no email buttons before the share');
      await page.waitForTimeout(150);
      await next(page);
    }
    assert.match(await current(page).locator('[data-next]').first().innerText(), new RegExp(`Write my email to ${who[0] === 'venn' ? 'Venn' : 'Dan'}`));
    await page.evaluate(() => document.querySelector('[data-linkedin]').addEventListener('click', (e) => e.preventDefault()));
    await next(page);
    for (const w of who) {
      await writeOne(page, w, `Answer for ${w}`);
      await checkCompose(page, w, `Answer for ${w}`);
      await next(page);
    }
    const text = await current(page).innerText();
    assert.match(text, /Congratulations, you.re done/);
    for (const t of done) assert.match(text, t);
    await page.screenshot({ path: `/tmp/403-${outcome}-done.png` });
    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
    await ctx.close();
  });
}

test('a blank email never opens: no answers means no compose link', async () => {
  const { ctx, page } = await walk('cohort-aws');
  await toShare(page);
  await next(page);
  await writeOne(page, 'venn', '');
  const s = current(page);
  await s.locator('[data-compose]').waitFor();
  assert.equal(await s.locator('[data-compose]').getAttribute('href'), null);
  assert.equal(await s.locator('[data-mailto]').getAttribute('href'), null);
  await ctx.close();
});
