// Acceptance letters (#322): one slide list per cohort, shown after the celebration. Each slide answers one question the student has at that
// moment: am I in, what is it, what do I get, what do I do next. Copy is long and human on purpose. `seatCap` always comes from the cohort row.
import { founderMailto } from '../lib/portal/founder-mail.ts';
import { bodyFor } from '../lib/portal/stay-in-touch.ts';
export type LetterImage = { src: string; alt: string; width: number; height: number };
export type LetterSlide = { title: string; lead?: string; images?: LetterImage[]; paragraphs: string[]; list?: { head: string; text: string }[]; cta: string; action?: { label: string; href: string } };
export type LetterCtx = { seatCap?: number | null; danEmail?: string };

export const VENN_CONTACT = 'contact@joinvenn.org';
/** Read from PUBLIC_QUADRON_CONTACT_EMAIL so no real address lives in this public repo (#322). Never shown as text; only the Email Dan action points at it. */
const DAN_EMAIL_FALLBACK = 'dan@example.com';
export const resolveDanEmail = (v?: string | null): string => v?.trim() || DAN_EMAIL_FALLBACK;
export const DAN_EMAIL: string = resolveDanEmail(import.meta.env ? import.meta.env.PUBLIC_QUADRON_CONTACT_EMAIL : undefined);
export const danMailto = (email: string = DAN_EMAIL): string => founderMailto('Venn x Quadron Fall 2026: hello Dan', { to: email });

const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const count = (n: number) => NUMBER_WORDS[n] ?? String(n);
const oneOf = (seatCap?: number | null) => (seatCap && seatCap > 0 ? `one of ${count(seatCap)} students` : 'one of a small group of students');

const aws = ({ seatCap }: LetterCtx): LetterSlide[] => [
  { title: 'Welcome to the AWS cohort.', paragraphs: [
    `You are ${oneOf(seatCap)} we picked for the Venn x AWS Fall 2026 cohort. We read a lot of applications this season, and the way you described what you want to build is one we kept going back to.`,
    'Take a second with that. Nothing is asked of you on this screen, so the next few are only here to tell you what you just joined.',
  ], cta: 'What is the cohort?' },
  { title: 'A small cohort that gives back.', lead: 'The AWS Fall 2026 cohort is a small group of students who learn from Venn coaches and then put it to work close to home.', paragraphs: [
    'Each member takes four of the Amazon Leadership Principles, the ones AWS works by, and turns them into something their own community can use, like a workshop at school, a club event or a project for the town. What you learn does not stay in the room. It reaches the people around you.',
  ], list: [
    { head: 'Learn and Be Curious', text: 'Keep exploring, even when nobody is grading it.' },
    { head: 'Bias for Action', text: 'Build a small thing this week. Most choices can be undone.' },
    { head: 'Think Big', text: 'Picture something that helps your school or your town.' },
    { head: 'Earn Trust', text: 'Listen first. It is how a community comes to count on you.' },
  ], cta: 'What do I get?' },
  { title: 'You get to see it land.', paragraphs: [
    'Venn coaches you, you run something real for the people around you, and you watch what it leads to, so the impact is something you can point at and not a line on a form.',
    'AWS staff worked with Venn to build the curriculum. Venn runs the program and coaches you, and using AWS tools is up to you. It is an informal link, not an official or paid AWS program.',
  ], cta: 'What do I do next?' },
  { title: 'Stay in touch with us.', lead: 'This is the next step, and everyone in the cohort does it.', paragraphs: [
    `Email Josh and the Venn team at ${VENN_CONTACT}. The email has five questions about you and what you want to build, and your answers are how we plan your first session.`,
  ], cta: 'Continue', action: { label: 'Open the email', href: `mailto:${VENN_CONTACT}?subject=${encodeURIComponent('Venn x AWS Fall 2026: my answers')}&body=${encodeURIComponent(bodyFor())}` } },
];

const quadron = ({ seatCap, danEmail }: LetterCtx): LetterSlide[] => [
  { title: 'Welcome to the Quadron cohort.', paragraphs: [
    `You are ${oneOf(seatCap)} we picked for the Venn x Quadron Fall 2026 cohort. We read a lot of applications this season, and yours made the short pile for a reason we were glad to find.`,
    'Take a second with that, then read on for who you will be talking to and the one thing to do next.',
  ], cta: 'Who is Dan?' },
  { title: 'Who is Dan?', lead: 'Dan Pratl, founder and CEO of Quadron.', images: [
    { src: '/quadron/dan-pratl.jpg', alt: 'Dan Pratl', width: 441, height: 640 },
    { src: '/quadron/quadron.jpg', alt: 'Quadron: your work does not speak for itself anymore, prove what is yours', width: 900, height: 472 },
  ], paragraphs: [
    'Quadron is what he is building now. It is verification infrastructure for credible human insight, which is his answer to a world where AI can do the work and the harder question becomes who can prove it was theirs.',
  ], list: [
    { head: 'SEC', text: 'Started there after law school, during the Great Recession.' },
    { head: 'Red Hat', text: 'Chief of staff to the CTO as open source took off.' },
    { head: 'A crowdfunding startup', text: 'Built it after helping write the enabling legislation.' },
    { head: 'Ava Labs', text: 'Went deep into crypto.' },
  ], cta: 'What does he want?' },
  { title: 'Dan Pratl wants to talk to you.', lead: 'He is the founder of Quadron and a great mentor.', paragraphs: [
    'Dan wants to see how Quadron can help you, so the first thing on offer here is a real conversation with him and not a form to fill out.',
    'He would also love your help with the rollout, because Quadron is fresh out of development and the people who use it first shape what it becomes.',
  ], cta: 'What do I get?' },
  { title: 'Your club builds something real.', paragraphs: [
    'Your club will create an event, a competition or a community benefit, and you decide which. Venn gives you the courses, the curriculum and the materials, and matches you with a Venn mentor.',
    'This is an informal association between Venn and Quadron, not an official, paid or corporate deal.',
  ], cta: 'What do I do next?' },
  { title: 'Email Dan.', lead: 'One email to schedule a time is the whole job.', paragraphs: [
    'Tell him who you are and what your club wants to build, and ask for a time that works for you. From there the conversation is between you and Dan, and Venn stays out of it.',
  ], cta: 'Continue', action: { label: 'Email Dan', href: danMailto(danEmail ?? DAN_EMAIL) } },
];

export const LETTERS: Record<string, (c: LetterCtx) => LetterSlide[]> = { aws, quadron };
export const lettersFor = (slug: string, ctx: LetterCtx): LetterSlide[] | null => (Object.hasOwn(LETTERS, slug) ? LETTERS[slug](ctx) : null);

export const BALANCE_LINE = 'We recommend balancing both evenly, so give each cohort the same care instead of letting one crowd out the other.';
export type DualCard = { slug: 'aws' | 'quadron'; name: string; summary: string; action?: { label: string; href: string } };
/** Two letters side by side for a student accepted to both: AWS on the left, Quadron on the right, whatever order the rows arrive in. */
export function dualLetters(cohorts: { slug: string; name: string; seatCap?: number | null }[], ctx: LetterCtx): { cards: DualCard[]; balance: string } | null {
  const a = cohorts.find((c) => c.slug === 'aws'), q = cohorts.find((c) => c.slug === 'quadron');
  if (!a || !q) return null;
  return { balance: BALANCE_LINE, cards: [
    { slug: 'aws', name: 'AWS', summary: `You are ${oneOf(a.seatCap)} in the AWS cohort. You will turn four Amazon Leadership Principles into workshops and events that help your community, with Venn coaches behind you.` },
    { slug: 'quadron', name: 'Quadron', summary: `You are ${oneOf(q.seatCap)} in the Quadron cohort. Dan Pratl, Quadron's founder and a great mentor, wants to talk with you about how Quadron can help and about the rollout.`, action: { label: 'Email Dan', href: danMailto(ctx.danEmail ?? DAN_EMAIL) } },
  ] };
}
