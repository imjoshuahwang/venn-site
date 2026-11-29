// Program guide copy (#356). Plain words, no em dashes. Pillars come from AWS community pages (see the research comment on #356).
import { normalizePhone } from '../scripts/portal/text-link.ts';

const COMMUNITY = 'https://aws.amazon.com/about-aws/global-infrastructure/community-engagement/';
const IMPACT = 'https://aws.amazon.com/about-aws/our-impact/';

export const PILLARS = [
  { id: 'stem', label: 'STEM education', line: 'Make science, tech and math easier to reach, especially for students who get less access.', source: COMMUNITY },
  { id: 'skills', label: 'Local skills', line: 'Teach cloud and tech skills that lead to real jobs in your own town.', source: COMMUNITY },
  { id: 'sustainability', label: 'Sustainability', line: 'Protect water, cut carbon, and teach people about the environment.', source: IMPACT },
  { id: 'local', label: 'Hyperlocal impact', line: 'Meet a need in your community, like school supplies, health or food.', source: COMMUNITY },
  { id: 'disaster', label: 'Disaster response', line: 'Use data and tech to help people prepare for and recover from emergencies.', source: IMPACT },
  { id: 'equity', label: 'Education equity and AI for good', line: 'Use tech to help underserved learners, or to solve a problem like health or farming.', source: IMPACT },
] as const;

export const GUIDE = {
  title: 'Your project guide',
  intro: 'Venn worked with AWS staff to build the curriculum for this program, and Venn facilitates it. AWS staff do not mentor students. Using AWS tools in your project is optional.',
  ideate: [
    'Write down three problems you see at your school, club or town.',
    'Circle the one you care about most and could still care about in two months.',
    'Ask five real people if the problem is real, and write down what they say.',
    'Pick a goal with a number, like 50 people helped or 200 items collected.',
    'Shrink it until you can finish it in the time you have.',
  ],
  materialsTitle: 'Reference materials',
  materials: [
    { label: 'How AWS describes its community work', href: COMMUNITY },
    { label: 'What AWS says about its impact', href: IMPACT },
    { label: 'Free AWS Educate cloud and AI courses', href: 'https://aws.amazon.com/education/awseducate/' },
  ],
  ideasTitle: 'Example ideas',
  ideas: [
    'A weekend coding class for middle schoolers at your library.',
    'A free tool that maps which local shops give away extra food.',
    'A school water use tracker with a monthly goal.',
    'A checklist app that helps families get ready for storms.',
  ],
  pastTitle: 'Past examples',
  past: [
    'A student club taught basic coding to younger kids and tracked how many finished.',
    'A team counted the food their school wasted for a month, then cut it with a new sign-up.',
    'A student built a small site that connected tutors with classmates who needed help.',
  ],
  question: 'Which AWS pillar do you want to align your project to?',
  buildTitle: 'Then build it',
  build: [
    'Build your project around the pillar you picked.',
    'Track your numbers as you go, like people reached, hours given or items made.',
    'Submit it by email to your Venn mentor with proof anyone can check, like a link, a photo, a sign-up sheet or a message from someone you helped.',
  ],
  supportTitle: 'Support',
  support: 'Venn helps you come up with ideas and coaches you along the way, and holds calls whenever you need one.',
  getTitle: 'What you get',
  get: [
    'The top 10% of each cohort get referrals.',
    'A strong first impression with AWS, and Venn helps you turn it into a real connection.',
    'Past students got internships and research grants from sponsors, and Venn helped them build ties with partners.',
  ],
  logos: [
    { name: 'Microsoft', src: '/logos/microsoft.svg' },
    { name: 'Y Combinator', src: '/logos/y-combinator.svg' },
    { name: 'Stanford', src: '/logos/stanford.svg' },
    { name: 'MIT', src: '/logos/mit.svg' },
  ],
};

/** The text-Josh line, or null (line hidden) when PUBLIC_JOSH_PHONE is unset or not a phone. The number is never in the repo. */
export function supportFor(raw: string | undefined): { number: string; href: string; text: string } | null {
  const n = normalizePhone((raw ?? '').trim());
  return n ? { number: n, href: `sms:${n}`, text: 'You can also text Josh anytime.' } : null;
}

export const guideText = (): string =>
  [GUIDE.intro, ...GUIDE.ideate, ...GUIDE.materials.map((m) => m.label), ...GUIDE.ideas, ...GUIDE.past, GUIDE.question,
    ...PILLARS.flatMap((p) => [p.label, p.line]), ...GUIDE.build, GUIDE.support, ...GUIDE.get].join('\n');
