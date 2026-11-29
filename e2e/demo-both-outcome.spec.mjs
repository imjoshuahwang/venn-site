// #403: AWS only, Quadron only and both are three distinct outcomes on the result screen, each with its own headline and letters.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import * as pw from 'playwright';
import { localServerEnv } from '../scripts/qa/portal.mjs';
import { freePort, stopServer } from '../scripts/qa/dev-server.mjs';

const PORT = process.env.DEMO_PORT ? Number(process.env.DEMO_PORT) + 1 : await freePort();
const BASE = `http://127.0.0.1:${PORT}`;
let server, browser;

before(async () => {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/SUPABASE|TURNSTILE|RESEND/.test(k)));
  server = spawn('npx', ['astro', 'dev', '--host', '127.0.0.1', '--port', String(PORT)], { env: localServerEnv('http://127.0.0.1:1', 'x', {}, env), stdio: 'ignore', detached: true });
  for (let i = 0; i < 120; i++) {
    if (await fetch(`${BASE}/demo`).then((r) => r.ok, () => false)) break;
    await new Promise((r) => setTimeout(r, 500));
  }
  browser = await pw.chromium.launch();
});
after(async () => { await browser?.close(); stopServer(server); });

const CASES = [
  ['cohort-aws', 'Accepted into AWS', ['aws'], 0],
  ['cohort-quadron', 'Accepted into Quadron', [], 0],
  ['cohort-both', 'Accepted into AWS and Quadron', ['aws', 'quadron'], 2],
];

for (const [outcome, headline, cards, cardCount] of CASES) {
  test(`${outcome}: result headline and letters`, async () => {
    const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
    await page.goto(`${BASE}/demo`);
    await page.getByLabel('Already onboarded').check();
    await page.locator(`button[value="${outcome}"]`).click();
    await page.frameLocator('iframe[title="Email"]').locator('a[href*="/portal/set-password?token="]').first().click();
    await page.waitForURL(/\/portal\/set-password/);
    await page.goto(`${BASE}/portal/result`);
    const h2 = page.locator('[data-letter] h2');
    await h2.waitFor();
    assert.equal((await h2.innerText()).trim(), headline);
    assert.equal(await page.locator('[data-letter-card]').count(), cardCount);
    const text = await page.locator('[data-letter]').innerText();
    if (outcome === 'cohort-both') {
      assert.match(text, /one of ten students/);
      assert.match(text, /one of 20 students/);
      assert.deepEqual(await page.locator('[data-letter-card]').evaluateAll((els) => els.map((e) => e.dataset.letterCard)), ['aws', 'quadron']);
      const mail = new URL(await page.locator('[data-letter-card] a.pill').getAttribute('href'));
      assert.ok(mail.searchParams.get('to')?.includes('@'), 'compose has a recipient');
    } else {
      assert.doesNotMatch(text, /one of (ten|20) students/);
    }
    // The cohort the page names matches the headline: single outcomes never mention the other company.
    if (outcome === 'cohort-aws') assert.doesNotMatch(await page.locator('h1').first().innerText(), /Quadron/);
    if (outcome === 'cohort-quadron') assert.doesNotMatch(await page.locator('h1').first().innerText(), /AWS/);
    await page.context().close();
  });
}
