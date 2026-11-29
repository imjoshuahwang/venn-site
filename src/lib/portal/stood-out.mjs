// The dark intro before the sealed reveal (#359): pure plan, no DOM. Only an accepted cohort result hears "But you stood out."
import { ACCEPTANCE } from './proud.ts';

// Tap to skip shows from the first frame, so nobody waits on a screen that looks stuck (#379).
export const SKIP_AFTER_MS = 0;
const FAST = 0.04;

const FULL = [
  'Out of 450+ applications across STEM, research, startup incubators and more, Venn looks for truly the best of the best.',
  'We read every single one.',
  'Almost all of them were impressive.',
  `Only ${ACCEPTANCE.accepted} students got a spot across all cohorts.`,
  'So we kept asking one question. Who would we be proud to back?',
];
const NEUTRAL = ['Venn read 450+ applications this season.', 'Thank you for sending yours.'];
export const CLOSING = 'But you stood out.';

// ?intro=fast|full|off in the URL beats PUBLIC_REVEAL_INTRO; anything else is full speed.
export function introSpeed(search, env) {
  for (const v of [new URLSearchParams(search ?? '').get('intro'), env]) if (v === 'fast' || v === 'full' || v === 'off') return v;
  return 'full';
}

export function introPlan({ outcome, speed = 'full', reduced = false, replay = false }) {
  if (speed === 'off' || replay) return { kind: 'none', paragraphs: [], closing: null, steps: [], paragraphStartsMs: [], totalMs: 0, skipAfterMs: 0, motion: false };
  const k = speed === 'fast' ? FAST : 1;
  const full = outcome === 'cohort';
  const paragraphs = full ? FULL : NEUTRAL;
  const closing = full ? CLOSING : null;
  const motion = !reduced;
  const darkMs = 1000, gap = full ? 2000 : 1800, fade = full ? 1000 : 800;
  const starts = paragraphs.map((_, i) => darkMs + (motion ? i * gap : 0));
  const textEnd = starts.at(-1) + fade;
  const closingAt = textEnd + 800;
  const holdEnd = closingAt + (full ? 1800 : 0);
  const liftMs = motion ? 500 : 0;
  const endAt = (full ? holdEnd : textEnd + 1500) + liftMs;
  const steps = [
    { name: 'dark', at: 0 },
    { name: 'text', at: darkMs },
    ...(closing ? [{ name: 'closing', at: closingAt }] : []),
    ...(motion ? [{ name: 'lift', at: closing ? holdEnd : textEnd + 1500 }] : []),
    { name: 'arrive', at: endAt },
  ].map((s) => ({ ...s, at: Math.round(s.at * k) }));
  return {
    kind: full ? 'full' : 'neutral', paragraphs, closing, steps, motion,
    paragraphStartsMs: starts.map((t) => Math.round(t * k)),
    fadeMs: Math.round(fade * k), leaveMs: Math.round((motion ? 400 : 200) * k), liftMs: Math.round(liftMs * k),
    totalMs: Math.round((endAt + 600) * k),
    skipAfterMs: Math.round(SKIP_AFTER_MS * k),
  };
}
