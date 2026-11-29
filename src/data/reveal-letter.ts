// The opening of the result moment (#335): who it is for, what they won and why it matters, in long plain sentences.
// Seat counts always come from the cohort row's seat_cap. The Venn logo is on every letter; partner logos sit beside it.
import { ACCEPTANCE } from '../lib/portal/proud.ts';
export const VENN_LOGO = '/venn-logo.png';
export type RevealCohort = { slug: string; name: string; seatCap?: number | null };
export type RevealLetter = { greeting: string; headline: string; paragraphs: string[]; logos: { src: string; alt: string }[]; tone: 'win' | 'calm' };

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const TENS: Record<number, string> = { 30: 'thirty', 40: 'forty', 50: 'fifty' };
export const inWords = (n: number): string => WORDS[n] ?? TENS[n] ?? String(n);
const PARTNER: Record<string, { name: string; src: string }> = {
  aws: { name: 'AWS', src: '/logos/aws.svg' },
  quadron: { name: 'Quadron', src: '/logos/quadron.svg' },
};
const join = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs[0] ?? '');

export function revealLetter(o: { outcome: string; firstName?: string | null; cohorts?: RevealCohort[] }): RevealLetter {
  const name = o.firstName?.trim();
  const greeting = name ? `${name},` : 'Hello,';
  const venn = { src: VENN_LOGO, alt: 'Venn' };
  const cs = (o.cohorts ?? []).filter((c) => PARTNER[c.slug]);
  const partners = cs.map((c) => PARTNER[c.slug]);
  if (o.outcome === 'cohort') {
    const names = join(partners.map((p) => p.name));
    const seats = cs.map((c) => (c.seatCap && c.seatCap > 0 ? `one of ${inWords(c.seatCap)} students` : 'one of a small group of students'));
    const seat = cs.length > 1 ? `${seats[0]} in the ${partners[0].name} cohort and ${seats[1]} in the ${partners[1].name} cohort` : `${seats[0] ?? 'one of a small group of students'}${partners[0] ? ` in the ${partners[0].name} cohort` : ''}`;
    return { tone: 'win', greeting, logos: [venn, ...partners.map((p) => ({ src: p.src, alt: p.name }))],
      headline: names ? `You are in the ${names} Fall 2026 ${cs.length > 1 ? 'cohorts' : 'cohort'}.` : 'You are in the Fall 2026 cohort.',
      paragraphs: [
        `You are ${seat}, and one of the ${ACCEPTANCE.accepted} students we picked across all cohorts this season, and the way you described what you want to build is the reason you made it.`,
        names ? `That matters because ${names} ${cs.length > 1 ? 'work' : 'works'} with Venn to give a few students real courses, real Venn coaches and a real Thing to run, and your seat means that door is open to you.` : 'That matters because a seat means real courses, real Venn coaches and a real Thing to run.',
        'Next, read about your cohort, share your news, and write to the Venn team, who will walk you through your first session.',
      ] };
  }
  const base = { greeting, logos: [venn] };
  if (o.outcome === 'peer') return { ...base, tone: 'calm', headline: 'You have been matched with another peer.', paragraphs: [
    'We had far more strong applicants than seats this season, and rather than leave you on your own we matched you with one other builder whose work fits yours.',
    'Next, meet them on the following page and say yes if you would like an introduction.'] };
  if (o.outcome === 'network_waitlist' || o.outcome === 'track_waitlist') return { ...base, tone: 'calm', headline: 'You are on the waitlist.', paragraphs: [
    'Your application was strong enough that we are holding your place instead of letting it go, and runners-up are the first people we write to when a seat opens.',
    'Next, nothing is needed from you, and we will write the moment something changes.'] };
  return { ...base, tone: 'calm', headline: 'Not this season.', paragraphs: [
    'We read your application closely and could not offer you a seat this time, which says more about how few seats we have than about the work you showed us.',
    'Next, your results page in the portal has what tends to help, and you are welcome to apply again.'] };
}

/** The celebrations in order. A student in both cohorts gets AWS first and then Quadron as a second celebration; everyone else gets one. */
export function revealSteps(o: { outcome: string; firstName?: string | null; cohorts?: RevealCohort[] }): RevealLetter[] {
  const cs = (o.cohorts ?? []).filter((c) => PARTNER[c.slug]);
  const aws = cs.find((c) => c.slug === 'aws'), quadron = cs.find((c) => c.slug === 'quadron');
  if (o.outcome !== 'cohort' || !aws || !quadron) return [revealLetter(o)];
  const first = revealLetter({ ...o, cohorts: [aws] });
  const second = revealLetter({ ...o, cohorts: [quadron] });
  return [first, { ...second, headline: 'Double congratulations, you are in the Quadron Fall 2026 cohort too.', paragraphs: [
    second.paragraphs[0],
    'Quadron wants to meet you as well, and the next page puts both of your letters side by side.',
  ] }];
}
