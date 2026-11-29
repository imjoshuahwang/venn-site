// After the student opens LinkedIn and comes back, we say "Boom, good job." and celebrate. We cannot see their post, so a visit of a few seconds counts.
export const BOOM_LINE = 'Boom, good job.';
export const BOOM_AFTER_MS = 2500;
export type BoomState = { openedAt: number | null; boomed: boolean };

export const shareStart = (s: BoomState, now: number): BoomState => (s.boomed ? s : { ...s, openedAt: now });
export const shareReturn = (s: BoomState, now: number): BoomState => (s.boomed || s.openedAt === null || now - s.openedAt < BOOM_AFTER_MS ? s : { ...s, boomed: true });
