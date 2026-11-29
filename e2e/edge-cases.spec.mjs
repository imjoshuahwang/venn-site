// Logic edge cases (#382), LOCAL stack only (supabase start + astro dev). Run: npm run test:e2e
// Test users are made through the local admin API with plus-addressed contact+portal-*@joinvenn.org emails; no email is sent.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { signIn } from './login.mjs';
import { chromium, devices } from 'playwright';
import { localServerEnv } from '../scripts/qa/portal.mjs';
import { freePort, stopServer, supabaseStatus } from '../scripts/qa/dev-server.mjs';
import { createClient } from '@supabase/supabase-js';

const st = supabaseStatus();
const API = st.API_URL;
const admin = createClient(API, st.SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const PORT = await freePort();
const BASE = `http://127.0.0.1:${PORT}`;
const PASSWORD = 'e2e-Edge-pass-1';
const run = Date.now().toString(36);
const created = [];
const CUR = '[data-slide][data-pos="current"]';
let server, browser;

// email_key strips +tags, so every contact+portal-* user maps to the same applications; keep one live at a time.
async function dropApps() {
  for (const u of created) {
    await admin.from('results').delete().eq('application_id', u.appId);
    await admin.from('applications').delete().eq('id', u.appId);
  }
}

async function makeUser(tag, level, { result = true } = {}) {
  await dropApps();
  const email = `contact+portal-e2e-${run}-${tag}@joinvenn.org`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
  assert.ifError(error);
  const app = await admin.from('applications').insert({ role: 'student', level, name: 'E2E Student', email, working_on: 'e2e' }).select('id').single();
  assert.ifError(app.error);
  if (result) {
    const now = new Date().toISOString();
    const res = await admin.from('results').insert({ application_id: app.data.id, season: 'fall-2026', outcome: 'cohort', status: 'approved', approved_at: now, viewed_at: now, ceremony_done_at: now });
    assert.ifError(res.error);
  }
  created.push({ id: data.user.id, appId: app.data.id });
  return { email, id: data.user.id, appId: app.data.id };
}

before(async () => {
  server = spawn('npx', ['astro', 'dev', '--host', '127.0.0.1', '--port', String(PORT)], {
    env: localServerEnv(API, st.ANON_KEY),
    stdio: 'ignore', detached: true,
  });
  for (let i = 0; i < 120; i++) {
    if (await fetch(`${BASE}/portal/login`).then((r) => r.ok, () => false)) break;
    await new Promise((r) => setTimeout(r, 500));
  }
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
  stopServer(server);
  for (const u of created) {
    await admin.from('consents').delete().eq('user_id', u.id);
    await admin.from('minor_mou').delete().eq('user_id', u.id);
    await admin.from('parent_consents').delete().eq('user_id', u.id);
    await admin.from('results').delete().eq('application_id', u.appId);
    await admin.from('applications').delete().eq('id', u.appId);
    await admin.auth.admin.deleteUser(u.id);
  }
});

async function login(page, email) {
  await admin.from('portal_rate_hits').delete().gte('id', 0);
  await signIn(page, BASE, email, PASSWORD);
  await page.waitForURL((u) => !u.pathname.endsWith('/portal/login'));
}
const path = (page) => new URL(page.url()).pathname;
const newPage = async () => { const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); return { ctx, page: await ctx.newPage() }; };
const consentCount = async (id) => (await admin.from('consents').select('clause', { count: 'exact', head: true }).eq('user_id', id)).count;
const readAll = async (page) => { while (await page.locator(`${CUR} [data-next]:not(:text("Yes, I understand"))`).count()) await page.locator(`${CUR} [data-next]`).click(); };
const draw = async (page, sel) => {
  const b = await page.locator(sel).boundingBox();
  await page.mouse.move(b.x + 20, b.y + 40); await page.mouse.down();
  for (let i = 1; i <= 12; i++) await page.mouse.move(b.x + 20 + i * 10, b.y + 40 + (i % 2) * 40);
  await page.mouse.up();
};

test('no result yet: portal pages show a pending state, not a crash or a blank page', async () => {
  const u = await makeUser('nores', 'college', { result: false });
  const { ctx, page } = await newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await login(page, u.email);
  for (const p of ['/portal', '/portal/result', '/portal/next-steps']) {
    const res = await page.goto(`${BASE}${p}`);
    assert.ok(res.status() < 500, `${p} returned ${res.status()}`);
    assert.doesNotMatch(path(page), /\/portal\/login/, p);
    const text = (await page.locator('body').innerText()).trim();
    assert.ok(text.length > 20, `${p} is blank`);
    assert.doesNotMatch(text, /undefined|NaN|\[object|Internal Server Error/, p);
  }
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('double submit of consent writes one set of rows, not two', async () => {
  const u = await makeUser('dbl-consent', 'college');
  const { ctx, page } = await newPage();
  await login(page, u.email);
  await page.goto(`${BASE}/portal/consent`);
  await page.waitForSelector('[data-deck]');
  for (let i = 0; i < 2; i++) await page.locator(`${CUR} [data-next]`).click();
  await readAll(page);
  const posts = [];
  page.on('request', (r) => { if (r.method() === 'POST' && r.url().endsWith('/portal/consent')) posts.push(r.postData()); });
  await page.locator(`${CUR} [data-next]`).dblclick();
  await page.waitForURL(`${BASE}/portal`);
  assert.equal(await consentCount(u.id), 5, 'one row per clause');
  // The same save replayed in parallel (a flaky-network retry) still leaves one row per clause.
  assert.ok(posts.length >= 1 && posts[0], 'the form posted');
  const codes = await page.evaluate((b) => Promise.all([1, 2].map(() => fetch('/portal/consent', { method: 'POST', headers: { 'content-type': 'application/json' }, body: b }).then((r) => r.status))), posts[0]);
  assert.deepEqual(codes, [204, 204]);
  assert.equal(await consentCount(u.id), 5);
  await ctx.close();
});

test('double submit of the minor MOU signature leaves one MOU row', async () => {
  const u = await makeUser('dbl-mou', 'high_school');
  const { ctx, page } = await newPage();
  await login(page, u.email);
  await page.goto(`${BASE}/portal/mou/minor`);
  await page.locator(`${CUR} .bullets`).waitFor({ state: 'visible' });
  await page.locator(`${CUR} [data-next]`).click();
  await page.locator('[data-pad=minor]').waitFor({ state: 'visible' });
  await draw(page, '[data-pad=minor]');
  await page.locator(`${CUR} [data-next]`).dblclick();
  await page.locator('[name=parent_email]').waitFor({ state: 'visible' });
  const png = await page.evaluate(() => document.querySelector('[data-pad=minor]').toDataURL('image/png').split(',')[1]);
  const sign = () => page.evaluate((p) => fetch('/portal/mou/minor/api', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'sign', role: 'minor', png: p }) }).then((r) => r.status), png);
  await Promise.all([sign(), sign()]);
  const rows = (await admin.from('minor_mou').select('user_id,minor_sig').eq('user_id', u.id)).data;
  assert.equal(rows.length, 1);
  assert.ok(rows[0].minor_sig);
  await ctx.close();
});

test('refresh mid-flow keeps saved progress and corrupts nothing', async () => {
  const u = await makeUser('refresh', 'college');
  const { ctx, page } = await newPage();
  await login(page, u.email);
  // Consent: nothing is saved until the last slide, so a reload midway restarts cleanly with no partial rows.
  await page.goto(`${BASE}/portal/consent`);
  await page.waitForSelector('[data-deck]');
  await page.locator(`${CUR} [data-next]`).click();
  await page.locator(`${CUR} [data-next]`).click();
  await page.reload();
  await page.waitForSelector('[data-deck]');
  assert.equal(await page.locator(CUR).count(), 1);
  assert.equal(await consentCount(u.id), 0);
  for (let i = 0; i < 2; i++) await page.locator(`${CUR} [data-next]`).click();
  await readAll(page);
  await page.locator(`${CUR} [data-next]`).click();
  await page.waitForURL(`${BASE}/portal`);
  assert.equal(await consentCount(u.id), 5);
  // Onboarding profile: after it is saved, a reload resumes on a later step and the saved values stay.
  const post = await page.request.post(`${BASE}/portal/onboarding/profile`, { form: { name: 'Ada Tester', location: 'Lagos, Nigeria', birthday: (() => { const d = new Date(); d.setUTCFullYear(d.getUTCFullYear() - 21); return d.toISOString().slice(0, 10); })() }, headers: { origin: BASE } });
  assert.ok(post.status() < 500);
  assert.equal((await admin.from('applications').select('full_name').eq('id', u.appId).single()).data.full_name, 'Ada Tester', 'profile saved');
  await page.goto(`${BASE}/portal/onboarding/contact`);
  await page.waitForSelector('[data-deck]');
  await page.reload();
  await page.waitForSelector('[data-deck]');
  const row = (await admin.from('applications').select('full_name,location,phone').eq('id', u.appId).single()).data;
  assert.equal(row.full_name, 'Ada Tester');
  assert.equal(row.location, 'Lagos, Nigeria');
  assert.equal(row.phone, null);
  assert.equal(await consentCount(u.id), 5);
  await ctx.close();
});

test('expired or cleared session sends portal pages to login without an error', async () => {
  const u = await makeUser('expired', 'college');
  const { ctx, page } = await newPage();
  await login(page, u.email);
  const gated = ['/portal', '/portal/consent', '/portal/result', '/portal/next-steps'];
  // Garbage tokens, as an expired or tampered session leaves behind.
  const cookies = (await ctx.cookies()).filter((c) => c.name.startsWith('sb-'));
  assert.ok(cookies.length > 0, 'a session cookie exists');
  await ctx.clearCookies();
  await ctx.addCookies(cookies.map((c) => ({ ...c, value: 'expired.invalid.token' })));
  for (const p of gated) {
    const res = await page.goto(`${BASE}${p}`);
    assert.ok(res.status() < 500, `${p} returned ${res.status()} with a bad token`);
    assert.equal(path(page), '/portal/login', `${p} with a bad token`);
  }
  await ctx.clearCookies();
  for (const p of gated) {
    const res = await page.goto(`${BASE}${p}`);
    assert.ok(res.status() < 500, `${p} returned ${res.status()} with no cookies`);
    assert.equal(path(page), '/portal/login', `${p} with no cookies`);
    await page.locator('input[name=email]').waitFor({ state: 'visible' });
  }
  await ctx.close();
});

test('minor MOU page and API without a session: page goes to login, API says 401', async () => {
  const { ctx, page } = await newPage();
  await page.goto(`${BASE}/portal/mou/minor`);
  assert.equal(path(page), '/portal/login');
  // The middleware turns the unauthenticated API call away at the door (302 to login); the handler's own 401 is the backstop behind it.
  const res = await page.request.post(`${BASE}/portal/mou/minor/api`, { data: { action: 'confirm' }, headers: { origin: BASE }, maxRedirects: 0 });
  assert.ok([302, 401].includes(res.status()), `status ${res.status()}`);
  if (res.status() === 302) assert.match(res.headers().location, /\/portal\/login/);
  await ctx.close();
});
