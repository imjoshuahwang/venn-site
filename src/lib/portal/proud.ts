// Numbers behind the "things to be proud of" ideas on the share step (#357). Update here and the page follows.
export const ACCEPTANCE = { accepted: 27, applicants: 450 };

export const acceptancePercent = ({ accepted, applicants } = ACCEPTANCE) => Math.round((accepted / applicants) * 100);

export const proudIdeas = (s = ACCEPTANCE) => [
  `Venn accepted ${s.accepted} students out of about ${s.applicants} applicants, about ${acceptancePercent(s)}%.`,
  'Why you applied, and what you want to build with other students.',
  'Something you want to learn or make this year.',
];
