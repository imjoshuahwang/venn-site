# 0007: Every public page has a markdown twin, served on request

Date: 2026-12-10. Status: accepted.

Agents read joinvenn.org through plain markdown instead of scraping the HTML. Every public page has a twin at its path plus `.md` (`/students` has `/students.md`, `/` has `/index.md`, `/guides/` has `/guides.md`), written by `src/lib/mirrors.ts` from the same data files the HTML renders, so copy lives in one place. `src/pages/[page].md.ts` serves the top-level twins and `src/pages/guides/[slug].md.ts` the guides. `/llms.txt` follows the llmstxt.org layout (H1, summary quote, link sections) and lists every twin plus an Actions section; `/llms-full.txt` is everything in one file. Each HTML page carries `<link rel="alternate" type="text/markdown">` pointing at its twin.

A request with `Accept: text/markdown` on a page URL gets the twin, with `Vary: Accept` so caches keep the two apart. Pages are prerendered, so Astro middleware never runs for them, and `has` rewrites in `vercel.json` run only after Vercel has already matched the static HTML (proven on a preview deploy). The `md-negotiation` hook in `astro.config.mjs` therefore writes those routes into `.vercel/output/config.json` ahead of `handle: filesystem`, built from the `.md` files the build actually wrote, so a new page or guide is covered without a hand-kept list and nothing runs per request.

`/apply.md` describes the form and its questions but no agent submit path; applying stays a person filling in the form, behind Turnstile. `/startups/thanks` (noindex, after payment) left the sitemap so the sitemap only lists pages with twins.

`npm run test:build` checks that every sitemap page plus `/apply` and `/refer` has a non-empty twin, that every llms.txt link resolves to a built file, and that every twin has a negotiation route before the filesystem. It lives in `test:build` rather than `npm test` because it needs a full build.

Trade-off. The negotiation depends on the Vercel Build Output API route format; if the adapter or Vercel changes it, the build test fails before prod does.
