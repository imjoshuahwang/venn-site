import test from 'node:test';
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';

// Run with `npm run test:build` (needs a full build). The agent layer (ADR 0007): every public page has a non-empty
// markdown twin, llms.txt links only to things the build wrote, and each twin answers `Accept: text/markdown`.
const SITE = 'https://joinvenn.org';
const out = 'dist/client';
const twin = (path) => `${out}${path === '/' ? '/index' : path.replace(/\/$/, '')}.md`;
const file = (path) => {
  const p = `${out}${path}`;
  return [p, `${p}/index.html`, `${p}.html`].find((f) => existsSync(f) && statSync(f).isFile());
};

test('agent layer', { timeout: 300000 }, async (t) => {
  if (!process.env.SKIP_BUILD) execSync('npm run build', { stdio: 'pipe' });

  const sitemap = readFileSync(`${out}/sitemap-0.xml`, 'utf8');
  const pages = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  // /apply and /refer stay out of the sitemap (noindex) but agents still need them.
  const routes = [...new Set([...pages, '/apply', '/refer'])];
  assert.ok(routes.length > 5, 'sitemap looks empty');

  await t.test('every public route has a non-empty twin', () => {
    const missing = routes.filter((p) => !existsSync(twin(p)) || readFileSync(twin(p), 'utf8').trim().length < 40);
    assert.deepEqual(missing, []);
  });

  await t.test('every llms.txt link resolves to a built file', () => {
    const llms = readFileSync(`${out}/llms.txt`, 'utf8');
    const links = [...llms.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1]).filter((u) => u.startsWith(SITE));
    assert.ok(links.length > routes.length / 2, 'llms.txt has too few links');
    assert.deepEqual(links.filter((u) => !file(new URL(u).pathname)), []);
    for (const p of routes) assert.ok(llms.includes(`${SITE}${twin(p).slice(out.length)}`), `llms.txt does not list the twin of ${p}`);
  });

  await t.test('each twin is served for Accept: text/markdown ahead of static files', () => {
    const { routes: rs } = JSON.parse(readFileSync('.vercel/output/config.json', 'utf8'));
    const fs = rs.findIndex((r) => r.handle === 'filesystem');
    const neg = rs.slice(0, fs).filter((r) => r.has?.some((h) => h.key === 'accept'));
    const served = (p) => neg.find((r) => new RegExp(r.src).test(p));
    assert.deepEqual(routes.filter((p) => !served(p)), []);
    assert.equal(served('/students').dest.replace('$1', 'students'), '/students.md');
  });
});
