// One place that decides which cohorts a student was accepted into (#403). AWS only, Quadron only and both are three
// separate outcomes. The results table holds one cohort per row, so only the demo carries a `cohorts` list for both.
import { PARTNERS } from './reveal-partners.ts';

type Row = { slug?: string | null; name?: string; seat_cap?: number | null };
export type CohortKind = 'aws' | 'quadron' | 'both' | 'none';
export type CohortOutcome = { kind: CohortKind; slugs: string[]; headline: string | null };

export function resolveCohortOutcome(r: { outcome?: string | null; cohort?: Row | null; cohorts?: Row[] | null }): CohortOutcome {
  const rows = r.cohorts?.length ? r.cohorts : r.cohort ? [r.cohort] : [];
  const slugs = (['aws', 'quadron'] as const).filter((s) => rows.some((c) => c.slug === s));
  if (r.outcome !== 'cohort' || !slugs.length) return { kind: 'none', slugs: [], headline: null };
  const names = slugs.map((s) => PARTNERS[s].name).join(' and ');
  return { kind: slugs.length > 1 ? 'both' : slugs[0], slugs, headline: `Accepted into ${names}` };
}
