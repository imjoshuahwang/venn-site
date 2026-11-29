// Next-steps page copy, keyed by partner (#228, #229). An unknown or missing partner gets the neutral Venn entry, never AWS.
export const TRADEMARK_NOTICE = 'Amazon Web Services, AWS and the AWS logo are trademarks of Amazon.com, Inc. or its affiliates.';

export interface NextStepsConfig {
  partner: string;
  steps: [string, string];
  legal: string[];
  prompts: string[];
  subject: string;
  logo?: string;
  done: { title: string; lead: string; next: [string, string] };
}

const AWS_PROMPTS = [
  'What is your organization?',
  'What event or competition do you want to run?',
  'What is your timeline?',
  'What help do you need from us?',
];
const DONE: NextStepsConfig['done'] = {
  title: "You're in",
  lead: 'Both steps are done. Here is what happens next.',
  next: ['A Venn team member will message you on WhatsApp.', 'Then your cohort kickoff.'],
};

export const NEXT_STEPS: Record<string, NextStepsConfig> = {
  aws: {
    partner: 'aws',
    steps: ['Before you start', 'Email your mentor'],
    legal: [
      "You can't use the AWS logo in your own slides or local promotions.",
      'AWS staff worked with Venn to build the curriculum. Venn runs the program and coaches you itself, and using AWS tools is up to you. This is an informal association, not an official deal with AWS.',
      TRADEMARK_NOTICE,
    ],
    prompts: [
      'What is your organization?',
      'What event or competition do you want to run?',
      'What is your timeline?',
      'What help do you need from us?',
    ],
    subject: 'Venn x AWS Fall Cohort 2026: hello from my organization',
    done: {
      title: "You're in",
      lead: 'Both steps are done. Here is what happens next.',
      next: ['A Venn team member will message you on WhatsApp.', 'Then your cohort kickoff.'],
    },
  },
  quadron: {
    partner: 'quadron',
    steps: ['Before you start', 'Email your mentor'],
    logo: '/logos/quadron.svg',
    legal: [
      "You can't use the Quadron logo in your own slides or local promotions.",
      'This is an informal association between Venn and Quadron, not an official, paid or corporate deal.',
    ],
    prompts: AWS_PROMPTS,
    subject: 'Venn x Quadron Fall Cohort 2026: hello from my organization',
    done: DONE,
  },
  venn: {
    partner: 'venn',
    steps: ['Before you start', 'Email your mentor'],
    legal: ['Your Venn mentor will walk you through the details.'],
    prompts: AWS_PROMPTS,
    subject: 'Venn Fall Cohort 2026: hello from my organization',
    done: DONE,
  },
};

export function nextStepsFor(partner: string | null | undefined): NextStepsConfig {
  return partner != null && Object.hasOwn(NEXT_STEPS, partner) ? NEXT_STEPS[partner] : NEXT_STEPS.venn;
}

// Acceptance email (#355, #371): five concrete questions, one per slide. Each has an example answer shown as the placeholder.
// The pillar question has no textarea: the student taps one of the PILLARS cards (src/data/program-guide.ts).
export const EMAIL_QUESTIONS: { id: string; q: string; hint: string; example: string; pillar?: true }[] = [
  { id: 'thing', q: 'What is your Thing, and how big is it?', hint: 'Say what it is, how many people are in it, and how long it has run.', example: 'Example: A coding club at Lincoln High. 12 members, running for 2 years.' },
  { id: 'past', q: 'What have you done so far?', hint: 'Use numbers. How many events, people or hours?', example: 'Example: We taught 40 kids to code at the library over 6 workshops.' },
  { id: 'events', q: 'Have you run or planned any in-person events?', hint: 'Say what, where and when. It is fine if the answer is not yet.', example: 'Example: We ran a hack night for 30 people in March and plan a demo day in December.' },
  { id: 'pillar', q: 'Which AWS pillar fits your next project best?', hint: 'Tap one. You can change it later.', example: '', pillar: true },
  { id: 'idea', q: 'What is one project you could do next?', hint: 'One idea, who it helps, and one number you want to hit.', example: 'Example: A weekend coding class for 20 middle schoolers at our library, finished by December.' },
];
