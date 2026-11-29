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

export function composeBody(name: string, answers: QA[], greet = 'Venn'): string {
  const parts = answers.filter(({ a }) => a.trim()).map(({ q, a }) => `${q}\n${a.trim()}`);
  return `Hi ${greet},\n\n${parts.length ? `${parts.join('\n\n')}\n\n` : ''}Thanks,\n${name.trim() || 'a new student'}`;
}

type ComposeIn = { name: string; answers: QA[]; cc?: string; to?: string; greet?: string };

export function composeUrl(o: ComposeIn): string {
  const e = encodeURIComponent;
  return `https://mail.google.com/mail/?view=cm&to=${e(o.to ?? COMPOSE_TO)}&cc=${e(o.cc ?? ccFromEnv())}&su=${e(composeSubject(o.name))}&body=${e(composeBody(o.name, o.answers, o.greet))}`;
}

/** For students without Gmail: opens whatever mail app the phone has. */
export function mailtoUrl(o: ComposeIn): string {
  const e = encodeURIComponent;
  return `mailto:${o.to ?? COMPOSE_TO}?cc=${e(o.cc ?? ccFromEnv())}&subject=${e(composeSubject(o.name))}&body=${e(composeBody(o.name, o.answers, o.greet))}`;
}

/** For students with no mail app set up: the whole email as plain text to paste anywhere. */
export function composeCopyText(o: ComposeIn): string {
  return `To: ${o.to ?? COMPOSE_TO}\nCc: ${o.cc ?? ccFromEnv()}\nSubject: ${composeSubject(o.name)}\n\n${composeBody(o.name, o.answers, o.greet)}`;
}
