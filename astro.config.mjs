import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import vercel from '@astrojs/vercel';

// Dev-only /demo (#318) and /portal/dev/* (#390): these routes exist only while `astro dev` runs, so no build can contain them.
export const DEV_ROUTES = [
  ['/demo', './src/demo/demo.astro'],
  ['/portal/dev', './src/dev/portal/index.astro'],
  ['/portal/dev/deck', './src/dev/portal/deck.astro'],
  ['/portal/dev/parent', './src/dev/portal/parent.astro'],
  ['/portal/dev/result', './src/dev/portal/result.astro'],
  ['/portal/dev/guiding', './src/dev/portal/guiding.ts'],
  ['/portal/dev/mou', './src/dev/portal/mou.ts'],
  ['/portal/dev/peer-down', './src/dev/portal/peer-down.ts'],
  ['/portal/dev/email/[name]', './src/dev/portal/email/[name].ts'],
];
const demoRoute = { name: 'demo-route', hooks: { 'astro:config:setup': ({ command, injectRoute }) => {
  if (command === 'dev') for (const [pattern, entrypoint] of DEV_ROUTES) injectRoute({ pattern, entrypoint });
} } };

export default defineConfig({
  site: 'https://joinvenn.org',
  trailingSlash: 'ignore',
  adapter: vercel(),
  integrations: [demoRoute, sitemap({ filter: (page) => !page.includes('/apply') && !page.includes('/refer') && !page.includes('/unsubscribe') && !page.includes('/portal') })],
  security: { allowedDomains: [{ hostname: 'joinvenn.org', protocol: 'https' }, { hostname: 'www.joinvenn.org', protocol: 'https' }] },
  devToolbar: { enabled: false },
  redirects: { '/seasons': '/#seasons' },
  server: { host: true, port: 8000 },
  vite: { server: { allowedHosts: true } },
});
