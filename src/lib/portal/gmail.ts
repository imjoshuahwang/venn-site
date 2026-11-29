export const MENTOR_TO = 'contact@joinvenn.org';
// The cc comes from PUBLIC_VENN_CC_EMAIL so no real address lives in this public repo.
export const MENTOR_CC: string = (import.meta.env ? import.meta.env.PUBLIC_VENN_CC_EMAIL : undefined)?.trim() || 'cc@example.com';

/** Gmail web compose URL. Every value goes through encodeURIComponent so & and newlines survive. */
export function gmailComposeUrl(o: { subject: string; body: string; to?: string; cc?: string }): string {
  const e = encodeURIComponent;
  return `https://mail.google.com/mail/?view=cm&fs=1&to=${e(o.to ?? MENTOR_TO)}&cc=${e(o.cc ?? MENTOR_CC)}&su=${e(o.subject)}&body=${e(o.body)}`;
}

/** mailto: fallback with the same to, cc, subject and body as the Gmail URL. */
export function mailtoUrl(o: { subject: string; body: string; to?: string; cc?: string }): string {
  const e = encodeURIComponent;
  return `mailto:${o.to ?? MENTOR_TO}?cc=${e(o.cc ?? MENTOR_CC)}&subject=${e(o.subject)}&body=${e(o.body)}`;
}
