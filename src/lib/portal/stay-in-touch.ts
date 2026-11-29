// Pure helpers for the "Stay in touch" email (#338). No I/O, no network.
import { PILLARS } from '../../data/program-guide.ts';
export const VENN_TEAM = 'contact@joinvenn.org';

/** Stable 4-digit ref from an applicant id: FNV-1a hash mod 10000, zero-padded. */
export function refFor(applicantId: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < applicantId.length; i++) { h ^= applicantId.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return String(h % 10000).padStart(4, '0');
}

export const subjectFor = (ref: string) => `Venn Fall 2026 ref ${ref}`;

// Five concrete questions (#371), each with an example answer the student replaces. Pillars come from the program guide.
export const QUESTIONS: { q: string; example: string }[] = [
  { q: 'What is your Thing, and how big is it?', example: 'A coding club at Lincoln High. 12 members, running for 2 years.' },
  { q: 'What have you done so far?', example: 'We taught 40 kids to code at the library over 6 workshops.' },
  { q: 'Have you run or planned any in-person events?', example: 'We ran a hack night for 30 people in March and plan a demo day in December.' },
  { q: 'Which AWS pillar fits your next project best?', example: `Pick one: ${PILLARS.map((p) => p.label).join(', ')}.` },
  { q: 'What is one project you could do next?', example: 'A weekend coding class for 20 middle schoolers at our library, finished by December.' },
];

/** Body in the student's voice to the Venn team, with blanks to fill in. */
export function bodyFor(): string {
  const qs = QUESTIONS.map((x, i) => `${i + 1}. ${x.q}\nExample: ${x.example}\n\n`).join('');
  return `Hi Venn team,\n\nHere are my answers to your five questions. Replace each example with your own answer.\n\n${qs}Thank you for reading.\n\n[Your name]\n`;
}

export function mailtoFor(applicantId: string, to: string = VENN_TEAM): string {
  return `mailto:${to}?subject=${encodeURIComponent(subjectFor(refFor(applicantId)))}&body=${encodeURIComponent(bodyFor())}`;
}

/** Same-site path only: rejects //host, /\\host (browsers read it as //host) and control characters. */
export function safePath(v: string | null, d: string): string {
  return v && /^\/(?![/\\])/.test(v) && !/[\u0000-\u001f]/.test(v) ? v : d;
}
