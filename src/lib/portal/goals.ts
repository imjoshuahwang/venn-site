// Per-student goals inside the AWS cohort. Source: optional `results.goals` (jsonb) shaped [{ title, how }]. Anything else falls back.
export type Goal = { title: string; how: string };

export const FALLBACK_GOALS: Goal[] = [
  { title: 'Ship something real that people can use', how: 'You work on your own project with weekly check-ins, so each week ends with something a user could try.' },
  { title: 'Learn the AWS tools that fit your project', how: 'Your cohort mentors point you to the few AWS services your build needs, and you try them on your own project.' },
  { title: 'Show it to people who matter', how: 'You demo what you built to the cohort and AWS mentors near the end and leave with feedback you can act on.' },
];

const MAX_GOALS = 5;
const clean = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

/** Accepts the raw column (array, JSON string, null, junk). Returns 1-5 valid goals, or the generic fallback. */
export function parseGoals(raw: unknown): { goals: Goal[]; personal: boolean } {
  let v = raw;
  if (typeof v === 'string') { try { v = JSON.parse(v); } catch { v = null; } }
  const goals = Array.isArray(v)
    ? v.map((g) => ({ title: clean((g as Goal | null)?.title), how: clean((g as Goal | null)?.how) })).filter((g) => g.title && g.how).slice(0, MAX_GOALS)
    : [];
  return goals.length ? { goals, personal: true } : { goals: FALLBACK_GOALS, personal: false };
}
