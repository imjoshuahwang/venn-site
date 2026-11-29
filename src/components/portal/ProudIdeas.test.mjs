import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { getViteConfig } from 'astro/config';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { ACCEPTANCE, acceptancePercent } from '../../lib/portal/proud.ts';

async function render(props) {
  const config = await getViteConfig({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' })({ command: 'serve', mode: 'test' });
  const server = await createServer({ ...config, configFile: false });
  try {
    const mod = await server.ssrLoadModule('/src/components/portal/ProudIdeas.astro');
    return await (await AstroContainer.create()).renderToString(mod.default, { props });
  } finally { await server.close(); }
}

test('percent is derived from the constant', () => {
  assert.equal(acceptancePercent(), 6);
});

test('rendered text comes from the constant', async () => {
  const html = await render({});
  assert.ok(html.includes(`${ACCEPTANCE.accepted} students out of about ${ACCEPTANCE.applicants} applicants, about ${acceptancePercent()}%`));
  assert.ok(!html.includes('—'));
});

test('changing the numbers changes the page', async () => {
  const html = await render({ stats: { accepted: 40, applicants: 200 } });
  assert.ok(html.includes('40 students out of about 200 applicants, about 20%'));
});
