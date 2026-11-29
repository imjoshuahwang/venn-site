// Client side of the server-side Turnstile check on /apply and /refer. Tokens are single use: take one per submit, then reset.
type Api = { getResponse(el: Element): string | undefined; reset(el: Element): void };
const api = () => (window as unknown as { turnstile?: Api }).turnstile;

/** The solved token, waiting up to `ms` for an invisible challenge to finish. '' when there is no widget or it never solved. */
export async function turnstileToken(el: Element | null, ms = 12000): Promise<string> {
  if (!el) return '';
  for (let t = 0; t < ms; t += 150) {
    const v = api()?.getResponse(el);
    if (v) return v;
    await new Promise((r) => setTimeout(r, 150));
  }
  return '';
}

export function turnstileReset(el: Element | null): void {
  if (el) try { api()?.reset(el); } catch { /* widget not loaded */ }
}
