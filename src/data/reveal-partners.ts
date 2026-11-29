// Per-partner reveal config (#226, #227). All user-facing copy lives here, keyed by partner, so Quadron (#229) is one more entry
// with a `copy` block and never a fork of a component. The words "partner" and "partnership" never appear in user-facing strings
// (src/data/reveal-partners.test.ts walks every string); internal keys named partner are fine.
export type PartnerCopy = {
  /** Said once on the checklist screen and in the letter: an informal link, never an official, paid or corporate deal. */
  association: string;
  intro: { title: string; body: string };
  items: { share: string; experience: string; phone: string; mou: string; email: string };
  card: { headline: string; sub: (cohortTitle: string) => string };
  letter: {
    title: string; paragraphs: string[]; mentor: string; button: string;
    /** A named mentor who asked to talk to the student (#229): a bio link plus a Gmail compose to the Venn mentor address. */
    dan?: { text: string; linkLabel: string; linkHref: string; actionLabel: string; subject: string };
  };
  linkedin: {
    /** Experience title, one-tap copy. Needs 16+ (LinkedIn's minimum age). */
    title: string;
    expTitle: string; expSteps: string[]; expButton: string;
    postTitle: string; postSteps: string[]; postButton: string;
    /** `{org}` becomes the Thing name when we know it. */
    post: string;
  };
};
export type RevealPartner = { key: string; name: string; cohortTitle: string; logo: string; line: string; copy?: PartnerCopy };

const AWS_COPY: PartnerCopy = {
  association: 'AWS staff worked with Venn to build the curriculum. Venn runs the program and coaches you itself, and using AWS tools is up to you. It is an informal link, not an official, paid or corporate deal.',
  intro: { title: 'Five quick steps', body: 'This takes about 20 minutes. Do it all now, start to finish, and you are done for today.' },
  items: { share: 'Share your news', experience: 'Add it to your LinkedIn Experience', phone: 'Add your phone number', mou: 'Sign the MOU', email: 'Email your Venn mentor' },
  card: { headline: 'I got accepted.', sub: (t) => `Venn x AWS ${t}` },
  letter: {
    title: 'What happens next',
    paragraphs: [
      'Your Thing will create an event, a competition or a community benefit. You pick it, and you run it through the organization that best matches what AWS cares about.',
      'We match you with a Venn mentor at contact@joinvenn.org. Venn gives you the courses, the curriculum and the materials.',
    ],
    mentor: 'AWS staff worked with Venn to build the curriculum. Venn runs the program and coaches you itself, and using AWS tools is up to you. It is an informal link, not an official, paid or corporate deal.',
    button: 'Next',
  },
  linkedin: {
    title: 'Venn x AWS Fellow Fall 2026',
    expTitle: 'Add it to Experience',
    expSteps: ['Tap Open LinkedIn. Then tap Add position.', 'Paste the title below into Title.', 'Paste your Thing name into Company. Save.'],
    expButton: 'Open LinkedIn',
    postTitle: 'Post about it',
    postSteps: ['Tap Post on LinkedIn. Your text is already filled in.', 'Add your share card as the picture.', 'Tap Post.'],
    postButton: 'Post on LinkedIn',
    post: 'I just joined the Venn x AWS Fellow Fall 2026 cohort with {org}. AWS staff worked with Venn to build the curriculum, and Venn coaches us. It is an informal link, not an official AWS program.',
  },
};

const QUADRON_ASSOC = 'This is an informal association between Venn and Quadron, not an official, paid or corporate deal.';
const QUADRON_COPY: PartnerCopy = {
  ...AWS_COPY,
  association: QUADRON_ASSOC,
  card: { headline: 'I got accepted.', sub: (t) => `Venn x Quadron ${t}` },
  letter: {
    title: 'What happens next',
    paragraphs: [
      'Your Thing will create an event, a competition or a community benefit. You pick it, and you run it through your organization.',
      'We match you with a Venn mentor at contact@joinvenn.org. Venn gives you the courses, the curriculum and the materials.',
    ],
    mentor: QUADRON_ASSOC,
    button: 'Next',
    dan: {
      text: 'Dan Pratl wants to talk to you.',
      linkLabel: 'pratl.me',
      linkHref: 'https://pratl.me',
      actionLabel: 'Email Venn to talk to Dan',
      subject: 'Venn x Quadron: I would like to talk to Dan',
    },
  },
  linkedin: {
    ...AWS_COPY.linkedin,
    title: 'Venn x Quadron Fellow Fall 2026',
    post: 'I just joined the Venn x Quadron Fellow Fall 2026 cohort with {org}. It is an informal association, not an official Quadron program.',
  },
};

/** Shown when the cohort row names no known company: Venn only, no logo of anyone else, never a default company. */
export const NEUTRAL: RevealPartner = { key: 'venn', name: 'Venn', cohortTitle: 'Fall Cohort 2026', logo: '/venn-logo.png', line: 'Fall Cohort 2026' };

export const PARTNERS: Record<string, RevealPartner> = {
  aws: { key: 'aws', name: 'AWS', cohortTitle: 'Fall Cohort 2026', logo: '/logos/aws.svg', line: 'Amazon Web Services', copy: AWS_COPY },
  quadron: { key: 'quadron', name: 'Quadron', cohortTitle: 'Fall Cohort 2026', logo: '/logos/quadron.svg', line: 'Fall Cohort 2026', copy: QUADRON_COPY },
};

export const partnerFor = (slug: unknown): RevealPartner | null => (typeof slug === 'string' && Object.hasOwn(PARTNERS, slug) ? PARTNERS[slug] : null);

export const popupTitle = (p: RevealPartner) => `Accepted into ${p.name}`;

/** Every user-facing string of a partner, for the copy tests. */
export function userFacingStrings(p: RevealPartner): string[] {
  const out: string[] = [popupTitle(p)];
  const walk = (v: unknown) => {
    if (typeof v === 'string') out.push(v);
    else if (typeof v === 'function') out.push((v as (t: string) => string)(p.cohortTitle));
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(p.copy);
  return out;
}
