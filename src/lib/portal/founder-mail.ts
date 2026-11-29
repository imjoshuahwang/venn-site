// Every email link to Dan Pratl (#346): to is Dan, cc is Venn, both from env so no real address lives in this public repo.
const env = (): Record<string, string | undefined> => (import.meta as { env?: Record<string, string | undefined> }).env ?? {};
const pick = (v: string | null | undefined, fallback: string) => v?.trim() || fallback;

export const founderTo = (v?: string | null) => pick(v ?? env().PUBLIC_QUADRON_CONTACT_EMAIL, 'dan@example.com');
export const founderCc = (v?: string | null) => pick(v ?? env().PUBLIC_VENN_CC_EMAIL, 'cc@example.com');

/** mailto: link to Dan with Venn on cc. Pass `to` and `cc` to override the env values (tests). */
export function founderMailto(subject: string, o: { to?: string | null; cc?: string | null } = {}): string {
  return `mailto:${founderTo(o.to)}?cc=${encodeURIComponent(founderCc(o.cc))}&subject=${encodeURIComponent(subject)}`;
}
