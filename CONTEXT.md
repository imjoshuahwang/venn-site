# Venn site: domain words

- **Thing**: the student's own project, club or team that they run, or "just me". Student-facing copy says Thing, never club, org or MOU (#358, #380). See `src/data/next-steps.ts`, `reveal-letters.ts`, `portal-peer.ts`, `mou.ts`.
- **Applicant**: a student who applied to Venn this season. Facts: 450+ applicants, 27 accepted (`src/lib/portal/proud.ts`).
- **Seat**: one place in a Cohort; a Cohort is full when its seat cap is reached.
- **Cohort**: one company's program inside a season, with its own goal, criteria, timeline and a seat cap. Accepted Things are matched to a Cohort (`src/lib/portal/api.ts`).
- **Partner**: a company that runs a program with Venn and gives Things real courses and coaches.
- **Twin**: the markdown version of a public page, at its path plus `.md` and served for `Accept: text/markdown` (ADR 0007, `src/lib/mirrors.ts`). Agents read twins; people read pages.
