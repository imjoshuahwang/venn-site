// The acceptance email's per-recipient token for the demo (#336). Dev only; nothing here reaches a build.
import { OUTCOMES, demoEmail, demoToken } from './fake.ts';
export { demoEmail, demoToken };


/** The recipient a fixture token was sent to, or null for a token the demo never issued. */
export function emailForToken(token: string | null | undefined): string | null {
  const o = OUTCOMES.find((x) => demoToken(x) === token);
  return o ? demoEmail(o) : null;
}
