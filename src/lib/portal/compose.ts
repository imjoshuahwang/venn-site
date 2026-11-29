// Gmail compose link for "Email this to Venn" (#345). Pure; the cc address comes from PUBLIC_VENN_CC_EMAIL.
export const COMPOSE_TO = 'contact@joinvenn.org';
export const COMPOSE_CC_FALLBACK = 'cc@example.com';

// Literal read so Vite inlines it; plain node (unit tests) has no import.meta.env, hence the guard.
const BUILD_CC: string | undefined = import.meta.env ? import.meta.env.PUBLIC_VENN_CC_EMAIL : undefined;

export function ccFromEnv(env: string | undefined = BUILD_CC): string {
  const v = (env ?? '').trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? v : COMPOSE_CC_FALLBACK;
}

export type QA = { q: string; a: string };

export function composeSubject(name: string): string {
  return `Venn Fall 2026 acceptance from ${name.trim() || 'a new student'}`;
}

export function composeBody(name: string, answers: QA[]): string {
  const parts = answers.map(({ q, a }) => `${q}\n${a.trim() || '(no answer yet)'}`);
  return `Hi Venn,\n\n${parts.join('\n\n')}\n\nThanks,\n${name.trim() || 'a new student'}`;
}

export function composeUrl(o: { name: string; answers: QA[]; cc?: string }): string {
  const e = encodeURIComponent;
  return `https://mail.google.com/mail/?view=cm&to=${e(COMPOSE_TO)}&cc=${e(o.cc ?? ccFromEnv())}&su=${e(composeSubject(o.name))}&body=${e(composeBody(o.name, o.answers))}`;
}
