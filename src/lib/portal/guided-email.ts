// The guided email writer after the LinkedIn share (#403): five questions per recipient, one per slide. Pure; links come from compose.ts.
import { PILLARS } from '../../data/program-guide.ts';

export type Recipient = 'venn' | 'dan';
export type GuidedQ = { id: string; q: string; hint: string; example: string; pillar?: true };

const common = (who: string): GuidedQ[] => [
  { id: 'thing', q: 'What is your Thing, and how big is it?', hint: 'Your Thing is the group or project you run. Just me is a fine answer.', example: 'A coding group at Lincoln High with 12 members, running for 2 years.' },
  { id: 'past', q: 'What have you done so far?', hint: `Use numbers if you can, so ${who} can picture it.`, example: 'We taught 40 kids to code at the library over 6 workshops.' },
  { id: 'events', q: 'Have you run or planned any in-person events?', hint: 'Say what, where and when. It is fine if the answer is not yet.', example: 'We ran a hack night for 30 people in March and plan a demo day in December.' },
];

const venn: GuidedQ[] = [
  ...common('the Venn team'),
  { id: 'pillar', q: 'Which AWS pillar fits your next project best?', hint: 'Tap one. You can change it later.', example: PILLARS[0].label, pillar: true },
  { id: 'idea', q: 'What is one project you could do next?', hint: 'Just the idea, in a sentence or two.', example: 'A weekend coding class for 20 middle schoolers at our library, finished by December.' },
];

const dan: GuidedQ[] = [
  ...common('Dan'),
  { id: 'help', q: 'How could Quadron help your Thing?', hint: 'Say what you wish was easier, or what you would like Dan to look at.', example: 'We want to prove our members really wrote their own projects.' },
  { id: 'idea', q: 'What is one project you could do next?', hint: 'Just the idea, in a sentence or two.', example: 'A weekend coding class for 20 middle schoolers at our library, finished by December.' },
];

export const questionsFor = (r: Recipient): GuidedQ[] => (r === 'venn' ? venn : dan);

/** Who gets an email, in order: the Venn team (AWS) first, then Dan (Quadron). */
export function recipientsFor(slugs: string[]): Recipient[] {
  const out: Recipient[] = [];
  if (slugs.includes('aws')) out.push('venn');
  if (slugs.includes('quadron')) out.push('dan');
  return out;
}

/** A compose link only opens once at least one answer is written, so a blank email never opens. */
export const hasAnswer = (answers: string[]): boolean => answers.some((a) => a.trim().length > 0);

const DONE: Record<Recipient, string> = {
  venn: 'We will reply to your email personally, and a member of the Venn team will work with you to flesh out and run your idea.',
  dan: 'Wait for Dan’s reply, and keep in touch with him if you have questions.',
};
export const doneLines = (rs: Recipient[]): string[] => rs.map((r) => DONE[r]);
