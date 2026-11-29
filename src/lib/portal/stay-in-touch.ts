// Pure helpers for the "Stay in touch" email (#338). No I/O, no network.
export const VENN_TEAM = 'contact@joinvenn.org';

/** Stable 4-digit ref from an applicant id: FNV-1a hash mod 10000, zero-padded. */
export function refFor(applicantId: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < applicantId.length; i++) { h ^= applicantId.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return String(h % 10000).padStart(4, '0');
}

export const subjectFor = (ref: string) => `Venn Fall 2026 ref ${ref}`;

export const QUESTIONS = [
  'What does your organization or project do, and who is it for?',
  'What have you built or run so far, and what happened when you did?',
  'What would you want from a partner company, and what would you offer in return?',
  'What is the one thing blocking you right now?',
  'How many people do you reach today, and how do they find you?',
] as const;

/** Body in the student's voice to the Venn team, with blanks to fill in. */
export function bodyFor(): string {
  const qs = QUESTIONS.map((q, i) => `${i + 1}. ${q}\n\n`).join('');
  return `Hi Venn team,\n\nThank you for reading my application. I would love to stay in touch, so here is a little more about my organization and what I am working on.\n\n${qs}Thanks again, and I hope we get to work together.\n\n[Your name]\n`;
}

export function mailtoFor(applicantId: string, to: string = VENN_TEAM): string {
  return `mailto:${to}?subject=${encodeURIComponent(subjectFor(refFor(applicantId)))}&body=${encodeURIComponent(bodyFor())}`;
}

/** Same-site path only: rejects //host, /\\host (browsers read it as //host) and control characters. */
export function safePath(v: string | null, d: string): string {
  return v && /^\/(?![/\\])/.test(v) && !/[\u0000-\u001f]/.test(v) ? v : d;
}
