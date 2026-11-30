import type { SupabaseClient } from '@supabase/supabase-js';
import type { Outcome } from '../../data/portal-copy';
import { getMyMouSignature, isLead, cohortOrgCount } from './api.ts';

export type CohortView = { signature: { typed_name: string; signed_at: string } | null; isLead: boolean; orgCount: number | null };

/** What the Cohort page needs beyond the result: signed state (from mou_signatures), lead flag, org count. Throws on any read error. */
export async function getCohortView(supabase: SupabaseClient, resultId: number): Promise<CohortView> {
  const [sig, lead, count] = await Promise.all([getMyMouSignature(supabase, resultId), isLead(supabase, resultId), cohortOrgCount(supabase, resultId)]);
  const err = sig.error ?? lead.error ?? count.error;
  if (err) throw new Error(err.message);
  return { signature: sig.data ? { typed_name: sig.data.typed_name, signed_at: sig.data.signed_at } : null, isLead: lead.data === true, orgCount: count.data };
}

export type MyResult = { outcome: Outcome; letter: string | null };

/** The signed-in Applicant's approved Result (RLS scopes the rows to them). Names follow #116's getMyResult. */
export async function getMyResult(supabase: SupabaseClient): Promise<MyResult | null> {
  const { data, error } = await supabase
    .from('results')
    .select('outcome, letter')
    .eq('status', 'approved')
    .order('approved_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data ? { outcome: data.outcome as Outcome, letter: data.letter ?? null } : null;
}

/** Dev-only stand-in so the real /portal route can be exercised without a database. */
export function stubResult(outcome: string | null): MyResult | null {
  if (outcome === 'cohort') return { outcome, letter: null };
  if (outcome === 'network_waitlist' || outcome === 'track_waitlist' || outcome === 'not_this_season') {
    return { outcome, letter: `Dear Maya,\n\nThank you for applying this Season. This is a stand-in letter for ${outcome}.\n\nThe Venn team` };
  }
  return null;
}

/** Dev-only save_phone stand-in: one fixed code per session, whatever the phone, like the real RPC (#132). */
export const stubSavePhone = (_phone: string, _whatsapp: boolean): string => 'VENN-4F2K';

/** Dev stub for the cohort reveal (#226): `?stub=cohort` is AWS, `&partner=quadron` swaps the config entry, any unknown value renders the neutral Venn reveal. No Supabase reads. */
export function stubCohort(partner: string | null) {
  // Any other `partner` value is passed through as an unknown cohort slug, to exercise the neutral reveal.
  const slug = partner ?? 'aws';
  const name = slug === 'quadron' ? 'Quadron' : slug === 'aws' ? 'AWS' : 'Venn';
  return {
    result: { id: 1, letter: 'Dear Maya,\n\nWe picked you for this cohort. The Venn team', ceremony_done_at: null, cohort: { slug, name: `${name} Fall Cohort 2026`, company: name, logo_path: null, goal: null, criteria: null, timeline: null, video_url: null, slides_url: null } },
    view: { signature: null, isLead: false, orgCount: null },
  };
}
