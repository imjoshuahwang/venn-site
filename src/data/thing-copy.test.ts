import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Student-facing portal copy says "Thing" for the student's own project, never "club" (#358).
const files = ['data/reveal-letters.ts', 'data/reveal-letter.ts', 'data/reveal-partners.ts', 'data/next-steps.ts', 'data/next-steps-other.ts', 'lib/portal/accept-card.ts', 'lib/match/mail.ts'];
test('student-facing copy has no "your club"', () => {
  for (const f of files) {
    const src = readFileSync(new URL('../' + f, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /\b(your|my|their|a real) club\b|club name/i, f);
  }
});
