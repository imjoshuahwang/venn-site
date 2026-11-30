// G3 (#333, #336): every /demo outcome from the acceptance email: create-account, onboarding (MOU by age), consent, to the sealed reveal. Clicks only after the first /demo load.
// Own dev server on port 8038 (override with DEMO_PORT or BASE, 8030-8039 only) with no secrets. Per path: zero supabase requests, zero console errors, ends on next steps.
// Screenshots (fixture names only) go to out/demo-all/<outcome>/<NN>-<slide>.png.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import * as pw from 'playwright';
import { localServerEnv } from '../scripts/qa/portal.mjs';
import { stopServer } from '../scripts/qa/dev-server.mjs';

const PORT = process.env.DEMO_PORT ?? '8038';
const BASE = process.env.BASE ?? `http://127.0.0.1:${PORT}`;
const OUT = new URL('../out/demo-all/', import.meta.url).pathname;
const CUR = '[data-slide][data-pos="current"]';
let server, browser;

before(async () => {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/SUPABASE|TURNSTILE|RESEND/.test(k)));
  server = spawn('npx', ['astro', 'dev', '--host', '127.0.0.1', '--port', PORT], { env: localServerEnv('http://127.0.0.1:1', 'x', {}, env), stdio: 'ignore', detached: true });
  for (let i = 0; i < 120; i++) {
    if (await fetch(`${BASE}/demo`).then((r) => r.ok, () => false)) break;
    await new Promise((r) => setTimeout(r, 500));
  }
  browser = await pw.chromium.launch();
});
after(async () => { await browser?.close(); stopServer(server); });

const cur = (page) => page.locator(CUR);
const title = (page) => page.locator(`${CUR} h1`);
async function sign(page) {
  const box = await page.locator(`${CUR} canvas`).boundingBox();
  await page.mouse.move(box.x + 20, box.y + 60);
  await page.mouse.down();
  await page.mouse.move(box.x + 160, box.y + 120, { steps: 8 });
  await page.mouse.up();
}
const fill = async (page, name, value) => { await page.locator(`${CUR} [name="${name}"]`).fill(value); await page.keyboard.press('Enter'); };

function recorder(outcome) {
  const dir = `${OUT}${outcome}/`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  let n = 0;
  return async (page, slide) => {
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${dir}${String(++n).padStart(2, '0')}-${slide}.png` });
    return n;
  };
}

// The student's front door: the acceptance email in /demo, its button, then create-account with the email preloaded and only a password to type.
async function createAccount(page, outcome, shot) {
  await page.locator('iframe[title="Email"]').waitFor({ timeout: 8000 }).catch(async () => { throw new Error(page.url() + ' ' + (await page.locator('body').innerText()).slice(0, 300)); });
  await shot(page, 'email');
  await page.frameLocator('iframe[title="Email"]').locator('a[href*="/portal/set-password?token="]').first().click();
  await page.waitForURL(/\/portal\/set-password\?token=/);
  await title(page).filter({ hasText: 'Create your account' }).waitFor();
  assert.match(await cur(page).innerText(), /You are creating a password for maya\.[a-z-]+@example\.com/);
  assert.equal(await cur(page).locator('input[name="email"]').getAttribute('readonly'), '');
  await cur(page).getByRole('button', { name: 'Not you? Switch accounts' }).waitFor();
  await shot(page, 'account');
  await page.locator(`${CUR} input[type="password"]`).fill('demo-pass-123');
  await shot(page, 'password');
  await page.keyboard.press('Enter');
  // The one-time account-created notice (#339), then on.
  await page.waitForURL(/\/portal\/account-created/);
  await page.locator('[data-account-created] a[href="https://joinvenn.org/portal"]').waitFor();
  await shot(page, 'account-created');
  await page.locator('[data-account-created] .btn', { hasText: 'Continue' }).click();
}

async function journey(outcome, minor) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  const errors = [], external = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('request', (r) => /supabase/.test(new URL(r.url()).hostname) && external.push(r.url()));
  const shot = recorder(outcome);

  await page.goto(`${BASE}/demo`);
  if (minor) await page.getByLabel('Minor').check();
  await shot(page, 'demo');
  await page.locator(`button[value="${outcome}"]`).click();
  await createAccount(page, outcome, shot);
  await page.waitForURL(/\/portal\/onboarding\/profile/);
  await shot(page, 'profile-name');
  await fill(page, 'name', 'Maya Okafor');
  await shot(page, 'profile-location');
  await fill(page, 'location', 'Columbus, Ohio');
  await shot(page, 'profile-birthday');
  await fill(page, 'birthday', minor ? '2010-05-05' : '2005-05-05');

  if (minor) {
    await page.waitForURL(/\/portal\/mou\/minor/);
    await shot(page, 'mou-terms');
    await page.keyboard.press('Enter');
    await sign(page);
    await shot(page, 'mou-signed');
    await page.keyboard.press('Enter');
    await title(page).filter({ hasText: 'parent or guardian' }).waitFor();
    await shot(page, 'mou-parent');
    // #387: the student cannot sign for the parent. They send the link, the parent signs on it, then the student confirms.
    await cur(page).locator('[name=parent_email]').fill('ada.okafor@example.com');
    await cur(page).locator('[data-next]').click();
    await cur(page).locator('[data-mode-ready]').waitFor({ state: 'visible' });
    await shot(page, 'mou-parent-sent');
    const parent = await ctx.newPage();
    await parent.goto(`${BASE}/portal/parent/demo-parent-1`);
    await parent.getByRole('button', { name: 'I agree' }).click();
    await parent.getByText('you are all set').waitFor();
    await parent.close();
    await cur(page).locator('[data-next]').click();
    await page.waitForURL((u) => !/\/mou\/minor/.test(u.pathname));
  } else {
    await page.waitForURL(/\/portal\/mou\/agree/);
    assert.equal(await cur(page).locator('canvas').count(), 0, '18+ signs no signature');
    await shot(page, 'mou-terms');
    await cur(page).locator('[data-next]').click();
    await title(page).filter({ hasText: 'Ready to agree' }).waitFor();
    await shot(page, 'mou-agree');
    await cur(page).getByRole('button', { name: 'I agree' }).click();
  }

  await page.waitForURL(/\/portal\/ceremony/);
  while (!(await title(page).filter({ hasText: 'sound fair' }).count())) await page.keyboard.press('Enter');
  await shot(page, 'consent');
  await cur(page).locator('[data-next]').click();
  await page.waitForURL(/\/portal(\?.*)?$/);

  // Sealed reveal, then every slide the outcome shows until the deck leaves for another page.
  await page.locator('[data-ceremony][data-ready]').waitFor({ state: 'attached' });
  await shot(page, 'sealed');
  await cur(page).getByRole('button', { name: 'Open' }).click();
  return { ctx, page, errors, external, shot };
}

const slug = async (page) => (await cur(page).locator('h1, h2, h3').first().innerText().catch(() => 'slide')).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24);
// Screenshots the current slide, and returns true when it holds `last` (the control that ends the deck).
async function step(page, shot, label, last) {
  await shot(page, `${label}-${await slug(page)}`);
  const end = cur(page).locator(last);
  if (await end.count()) return end.first();
  await cur(page).locator('[data-next]').first().click();
  return null;
}
async function walk(page, shot, label, last) {
  for (let i = 0; i < 30; i++) {
    const end = await step(page, shot, label, last);
    if (end) return end;
  }
  assert.fail(`${label}: no end slide`);
}

// After the reveal: results, then next steps, then back to /demo. Only clicks on the page's own buttons; no page.goto.
async function finish(outcome, page, shot) {
  const cohort = outcome.startsWith('cohort');
  const end = await walk(page, shot, 'reveal', cohort ? '[data-card-dl]' : 'button:has-text("Go to my portal"), button:has-text("See my match")');
  if (cohort) {
    assert.match(await cur(page).innerText(), /Your card names/);
    await page.evaluate(() => document.querySelector('[data-linkedin]').addEventListener('click', (e) => e.preventDefault()));
    await cur(page).locator('[data-linkedin]').click();
    await page.waitForTimeout(4000); // away a few seconds, then back
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await cur(page).locator('[data-boom]').waitFor();
    await shot(page, 'linkedin-boom');
    await cur(page).locator('[data-next]').first().click();
  } else {
    await end.click();
  }
  // The peer reveal hands off to the results page; waiting for it stops the check below racing the navigation off /portal.
  if (outcome === 'peer') await page.waitForURL(/\/portal\/result/);
  // Accepted students land on the email step (#355); home is one goto away.
  // Accepted students now write the guided email (#403): five questions per recipient, the compose, then done and back to /portal.
  if (cohort) {
    const who = outcome === 'cohort-quadron' ? ['dan'] : outcome === 'cohort-aws' ? ['venn'] : ['venn', 'dan'];
    for (const w of who) {
      for (let i = 0; i < 5; i++) {
        if (await cur(page).locator('.pillar').count()) await cur(page).locator('.pillar').first().click();
        else await cur(page).locator('textarea').fill(ANSWERS[i]);
        await cur(page).locator('[data-next]').first().click();
      }
      await cur(page).locator('[data-compose]').waitFor();
      await cur(page).locator('[data-next]').first().click();
    }
    assert.match(await cur(page).innerText(), /Congratulations, you.re done/);
    await cur(page).locator('[data-next]').first().click();
  }
  await page.waitForURL(/\/portal(\/result)?(\?.*)?$/);
  await cur(page).waitFor();
  // A reveal ends on the home or straight on the results page, depending on the outcome.
  if (!/\/portal\/result/.test(page.url())) {
    await shot(page, 'home');
    await page.getByRole('link', { name: /View your results|See your results again/ }).click();
  }
  await page.waitForURL(/\/portal\/result/);
  if (cohort) {
    await page.getByRole('link', { name: 'Back to your home' }).first().waitFor();
    await shot(page, 'result');
    // A blank email never opens (#403): every Gmail compose on the result page carries a body.
    const gmail = page.locator('a[href^="https://mail.google.com/mail/"]');
    for (let i = 0; i < await gmail.count(); i++) assert.ok(((new URL(await gmail.nth(i).getAttribute('href'))).searchParams.get('body') ?? '').trim().length > 20, 'compose body is not blank');
  } else if (outcome === 'peer') {
    await cur(page).getByRole('button', { name: 'Would you be down to meet them?' }).waitFor({ timeout: 15000 });
    await shot(page, 'match');
    await cur(page).getByRole('button', { name: 'Would you be down to meet them?' }).click();
    await cur(page).getByText("Sounds good. We've accepted your match.").waitFor();
    await shot(page, 'accepted');
  } else {
    // Not accepted: the results end on Stay in touch (#338), which opens and comes back to the same slide.
    const link = await walk(page, shot, 'result', '[data-stay-link]');
    await link.click();
    await page.waitForURL(/\/portal\/stay-in-touch/);
    await page.locator('[data-stay-in-touch]').waitFor();
    await shot(page, 'stay-in-touch');
    await page.locator('[data-sit-back]').click();
    await page.waitForURL(/\/portal\/result/);
    await walk(page, shot, 'again', '[data-stay-link]'); // back on the results deck, which restarts
  }
  await page.getByRole('link', { name: 'Back to your home' }).first().click();
  await page.waitForURL(/\/portal(\?.*)?$/);
  await page.getByRole('link', { name: /^Next:/ }).click();
  if (cohort) {
    await page.waitForURL(/\/portal\/email/);
    await cur(page).waitFor();
    await shot(page, 'email-step');
    await page.goto(`${BASE}/portal`);
  } else {
    await page.waitForURL(/\/portal\/next-steps/);
    await cur(page).waitFor();
    await walk(page, shot, 'steps', '[data-steps-done]');
    // Stay in touch (#338) ends only the not-accepted outcomes; peer is an active intro and ends on Back to your home.
    if (outcome !== 'peer') await cur(page).locator('[data-stay-link]').waitFor();
    await page.getByRole('link', { name: 'Back to your home' }).first().click();
  }
  await page.waitForURL(/\/portal(\?.*)?$/);
  await page.getByRole('link', { name: 'Back to demo' }).click();
  await page.waitForURL(/\/demo$/);
  await page.locator(`button[value="${outcome}"]`).waitFor();
}

for (const [outcome, minor] of [
  ['cohort-aws', false], ['cohort-quadron', true], ['cohort-both', false],
  ['peer', false], ['network_waitlist', false], ['track_waitlist', true], ['not_this_season', false],
]) {
  test(`${outcome}${minor ? ' (minor)' : ''}: email to the way back to /demo`, { timeout: 120000 }, async () => {
    const { ctx, page, errors, external, shot } = await journey(outcome, minor);
    await finish(outcome, page, shot);
    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
    await ctx.close();
  });
}

// Round 3 (#351): cohort reveal (AWS goals, Dan email), green result card replay, acceptance email (5 questions, Gmail compose).
const ANSWERS = ['A robotics club, 6 students, 2 years', 'We ran 4 workshops for 50 kids', 'A fair in May for 80 people', 'STEM education', 'A weekend robotics class', 'Twenty kids at our library', '20 kids by June'];
for (const [outcome, minor] of [['cohort-aws', false], ['cohort-quadron', true], ['cohort-both', false]]) {
  test(`${outcome}${minor ? ' (minor)' : ''}: round 3 reveal, result card, email, Gmail compose`, { timeout: 150000 }, async () => {
    const { ctx, page, errors, external, shot } = await journey(outcome, minor);
    const seen = [];
    for (let i = 0; i < 40 && !(await cur(page).locator('[data-card-dl]').count()); i++) {
      seen.push(await cur(page).innerText());
      await shot(page, `r3-${await slug(page)}`);
      await cur(page).locator('[data-next]').first().click();
    }
    const all = seen.join('\n');
    if (outcome !== 'cohort-quadron') {
      assert.match(all, /here are some ideas on what we can do together/i);
      assert.match(all, /Ship the homework helper/);
    } else assert.doesNotMatch(all, /Ship the homework helper/);
    await page.evaluate(() => document.querySelector('[data-linkedin]').addEventListener('click', (e) => e.preventDefault()));
    await cur(page).locator('[data-next]').first().click();
    // Guided email (#403): five questions, then the compose per recipient, then done and back to the portal.
    const who = outcome === 'cohort-quadron' ? ['dan'] : outcome === 'cohort-aws' ? ['venn'] : ['venn', 'dan'];
    for (const w of who) {
      for (let i = 0; i < 5; i++) {
        if (await cur(page).locator('.pillar').count()) await cur(page).locator('.pillar').first().click();
        else await cur(page).locator('textarea').fill(ANSWERS[i]);
        await cur(page).locator('[data-next]').first().click();
      }
      const g = new URL(await cur(page).locator('[data-compose]').getAttribute('href'));
      assert.equal(g.origin + g.pathname, 'https://mail.google.com/mail/');
      assert.match(g.searchParams.get('to') ?? '', /^[^\s@]+@[^\s@]+\.[^\s@]+$/);
      assert.match(g.searchParams.get('cc') ?? '', /^[^\s@]+@[^\s@]+\.[^\s@]+$/);
      assert.match(g.searchParams.get('su') ?? '', /Maya/);
      assert.ok((g.searchParams.get('body') ?? '').includes(ANSWERS[0]));
      if (w === 'dan') assert.notEqual(g.searchParams.get('to'), 'contact@joinvenn.org');
      await cur(page).locator('[data-next]').first().click();
    }
    assert.match(await cur(page).innerText(), /Congratulations, you.re done/);
    await cur(page).locator('[data-next]').first().click();
    await page.waitForURL(/\/portal(\?.*)?$/);
    await cur(page).waitFor();
    await shot(page, 'r3-compose');
    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
    await ctx.close();
  });
}

// The 'Already onboarded' shortcut still skips profile, MOU and consent: set-password goes straight to the sealed reveal.
test('Already onboarded: account, then the reveal, no onboarding', { timeout: 120000 }, async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  const errors = [], external = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('request', (r) => /supabase/.test(new URL(r.url()).hostname) && external.push(r.url()));
  await page.goto(`${BASE}/demo`);
  await page.getByLabel('Already onboarded').check();
  await page.locator('button[value="cohort-aws"]').click();
  await createAccount(page, 'cohort-aws', async () => {});
  await page.waitForURL(/\/portal(\?.*)?$/);
  await page.locator('[data-ceremony][data-ready]').waitFor({ state: 'attached' });
  await cur(page).getByRole('button', { name: 'Open' }).waitFor();
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  await ctx.close();
});
