// Every email link to Dan Pratl (#346): to is Dan, cc is Venn, both from env so no real address lives in this public repo.
// Literal import.meta.env.X reads so Vite inlines them; the guard keeps plain node tests (no Vite) working.
const DAN: string | undefined = import.meta.env ? import.meta.env.PUBLIC_QUADRON_CONTACT_EMAIL : undefined;
const CC: string | undefined = import.meta.env ? import.meta.env.PUBLIC_VENN_CC_EMAIL : undefined;
const pick = (v: string | null | undefined, fallback: string) => v?.trim() || fallback;

export const founderTo = (v?: string | null) => pick(v ?? DAN, 'dan@example.com');
export const founderCc = (v?: string | null) => pick(v ?? CC, 'cc@example.com');

/** mailto: link to Dan with Venn on cc. Pass `to` and `cc` to override the env values (tests). */
export function founderMailto(subject: string, o: { to?: string | null; cc?: string | null } = {}): string {
  return `mailto:${founderTo(o.to)}?cc=${encodeURIComponent(founderCc(o.cc))}&subject=${encodeURIComponent(subject)}`;
}

/** Gmail compose to Dan with Venn on cc, opened in a new tab: a mailto: does nothing on a computer with no mail app (#386). */
export function founderCompose(subject: string, o: { to?: string | null; cc?: string | null; body?: string } = {}): string {
  const e = encodeURIComponent;
  return `https://mail.google.com/mail/?view=cm&fs=1&to=${e(founderTo(o.to))}&cc=${e(founderCc(o.cc))}&su=${e(subject)}${o.body ? `&body=${e(o.body)}` : ''}`;
}
