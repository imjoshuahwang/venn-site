import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import vercel from '@astrojs/vercel';

// Dev-only /demo (#318) and /portal/dev/* (#390): these routes exist only while `astro dev` runs, so no build can contain them.
export const DEV_ROUTES = [
  ['/demo', './src/demo/demo.astro'],
  ['/portal/dev', './src/dev/portal/index.astro'],
  ['/portal/dev/deck', './src/dev/portal/deck.astro'],
  ['/portal/dev/result', './src/dev/portal/result.astro'],
  ['/portal/dev/guiding', './src/dev/portal/guiding.ts'],
  ['/portal/dev/mou', './src/dev/portal/mou.ts'],
  ['/portal/dev/email/[name]', './src/dev/portal/email/[name].ts'],
];
const demoRoute = { name: 'demo-route', hooks: { 'astro:config:setup': ({ command, injectRoute }) => {
  if (command === 'dev') for (const [pattern, entrypoint] of DEV_ROUTES) injectRoute({ pattern, entrypoint });
} } };

// Pages answer `Accept: text/markdown` with their .md twin (ADR 0007). vercel.json rewrites run after static files, so these
// routes go into the build output ahead of the filesystem check, one per twin the build wrote.
const mdNegotiation = { name: 'md-negotiation', hooks: { 'astro:build:done': async ({ dir }) => {
  const { readFile, writeFile, readdir } = await import('node:fs/promises');
  const out = '.vercel/output', cfgPath = `${out}/config.json`;
  const cfg = JSON.parse(await readFile(cfgPath, 'utf8'));
  const twins = (await readdir(dir, { recursive: true })).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3));
  const names = twins.filter((t) => t !== 'index').join('|'); // twin names are slugs: letters, digits, - and /
  const src = `^/(${names})/?$`;
  const has = [{ type: 'header', key: 'accept', value: '.*text/markdown.*' }];
  const md = { src, has, dest: '/$1.md', headers: { Vary: 'Accept' } };
  const home = { src: '^/$', has, dest: '/index.md', headers: { Vary: 'Accept' } };
  const vary = { src: `^/(?:${names})?/?$`, headers: { Vary: 'Accept' }, continue: true };
  cfg.routes.splice(cfg.routes.findIndex((r) => r.handle === 'filesystem'), 0, vary, home, md);
  await writeFile(cfgPath, JSON.stringify(cfg, null, 2));
} } };

export default defineConfig({
  site: 'https://joinvenn.org',
  trailingSlash: 'ignore',
  adapter: vercel(),
  integrations: [demoRoute, mdNegotiation, sitemap({ filter: (page) => !page.includes('/apply') && !page.includes('/refer') && !page.includes('/unsubscribe') && !page.includes('/startups/thanks') && !page.includes('/portal') })],
  security: { allowedDomains: [{ hostname: 'joinvenn.org', protocol: 'https' }, { hostname: 'www.joinvenn.org', protocol: 'https' }] },
  devToolbar: { enabled: false },
  redirects: { '/seasons': '/#seasons' },
  server: { host: true, port: 8000 },
  vite: { server: { allowedHosts: true } },
});
