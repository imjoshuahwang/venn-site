// #398: the acceptance email wizard (#385). Skip advances without writing the answer and nothing is sent. Dev stub, no Supabase, no secrets.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
import { localServerEnv } from '../scripts/qa/portal.mjs';
import { freePort, stopServer } from '../scripts/qa/dev-server.mjs';

const CUR = '[data-slide][data-pos="current"]';
let base, server, browser;

before(async () => {
  const port = await freePort();
  base = `http://127.0.0.1:${port}`;
  server = spawn('npx', ['astro', 'dev', '--host', '127.0.0.1', '--port', String(port)], { env: localServerEnv('http://127.0.0.1:1', 'x', { PUBLIC_QUADRON_CONTACT_EMAIL: 'dan@example.com' }), stdio: 'ignore', detached: true });
  for (let i = 0; i < 120; i++) {
    if (await fetch(`${base}/portal/email?stub=cohort`).then((r) => r.status < 500, () => false)) break;
    await new Promise((r) => setTimeout(r, 500));
  }
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); stopServer(server); });

async function open() {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  const posts = [];
  page.on('request', (r) => { if (r.method() !== 'GET') posts.push(r.url()); });
  await page.goto(`${base}/portal/email?stub=cohort`);
  await page.locator(CUR).waitFor();
  return { ctx, page, posts };
}
const composeBody = async (page) => new URL(await page.locator('[data-compose]').getAttribute('href')).searchParams.get('body') ?? '';

test('Skip advances one step, drops that answer from the email, and sends nothing', async () => {
  const { ctx, page, posts } = await open();
  const total = await page.locator('[data-accept-email] [data-q]').count();
  assert.equal(total, 7);
  assert.match(await page.locator(`${CUR} .step`).innerText(), /Step 1 of 7/);
  await page.locator(`${CUR} textarea`).fill('KEEP-ME first answer');
  await page.locator(`${CUR} [data-next]:not([data-skip])`).click();
  assert.match(await page.locator(`${CUR} .step`).innerText(), /Step 2 of 7/);
  await page.locator(`${CUR} textarea`).fill('DROP-ME second answer');
  await page.locator(`${CUR} [data-skip]`).click();
  assert.match(await page.locator(`${CUR} .step`).innerText(), /Step 3 of 7/, 'Skip moves on');
  assert.equal(await page.locator('[data-q] textarea').nth(1).inputValue(), '', 'Skip clears the typed answer');
  for (let i = 2; i < total; i++) await page.locator(`${CUR} [data-skip]`).click();
  await page.locator('[data-compose]').waitFor();
  const body = await composeBody(page);
  assert.ok(body.includes('KEEP-ME first answer'));
  assert.ok(!body.includes('DROP-ME'), 'a skipped answer is left out');
  assert.equal(posts.length, 0, 'Skip and reaching the end send nothing');
  await ctx.close();
});

test('skipping every step still gives a plain email to copy, and mail is never sent by the page', async () => {
  const { ctx, page, posts } = await open();
  for (let i = 0; i < 7; i++) await page.locator(`${CUR} [data-skip]`).click();
  const body = await composeBody(page);
  assert.match(body, /^Hi Venn,\n\nThanks,/);
  assert.equal(posts.length, 0);
  await ctx.close();
});
