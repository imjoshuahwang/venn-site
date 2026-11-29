# Venn site: where things live

joinvenn.org, built on Astro, Vercel and Supabase. The student portal lives under `src/pages/portal`, and the backend is `supabase/` (migrations, tests, edge functions).

1. `CONTEXT.md`: domain words (Thing, Applicant, Cohort, Seat). Read it before naming a concept or writing copy.
2. `~/venn/venn-facts.md` (imjoshuahwang/venn): the only source for claims and numbers in copy.
3. `supabase/functions/README.md`: edge function secrets.

Tests: `npm test` (unit) and `npm run test:e2e` (serial, against the local Supabase stack only). One issue per PR, branch `<issue#>-slug`, `Closes #N`, squash-merge. Never apply migrations to prod from an agent, and keep real emails and phones out of the repo.
