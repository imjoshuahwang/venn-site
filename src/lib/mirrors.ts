// Markdown mirrors for agents. Pages and guides are read from the same data the HTML renders, so nothing is written twice.
import { getCollection } from 'astro:content';
import { faq } from '../data/faq';
import { gets as studentGets, how as studentHow } from '../data/students';
import { stats, steps, season, gets as companyGets, rules } from '../data/startups';
import { roles, levels, building, collegeOnly, roleCopy } from '../data/apply';

export const SITE = 'https://joinvenn.org';
export const NAME = 'Venn';
export const SUMMARY = 'Venn is a selective network of student organizations that companies run programs through. Students apply free every Season and Venn picks a small batch; companies bring a program and a goal and Venn matches it to accepted orgs.';

export type Mirror = { path: string; url: string; title: string; description: string; md: string };

const link = (path: string) => `${SITE}${path}`;
// '/' -> /index.md, '/guides/' -> /guides.md, '/guides/x/' -> /guides/x.md
const mdPath = (path: string) => `${path === '/' ? '/index' : path.replace(/\/$/, '')}.md`;
const mdUrl = (path: string) => `${SITE}${mdPath(path)}`;

function home(): Mirror {
  const md = `# Venn: the student organization connector

> ${SUMMARY}

Venn is free for students, always. Companies pay Venn. Venn never sells or shares student data.

Venn has worked with 223 partner organizations across 4 batches (3 complete, Fall 2026 in progress). Together they have reached 500,320 students across 21 countries. Fall 2026 drew 450+ applicants and Venn accepted 27. Summer 2026 was a five-week season with Microsoft India: nine student organizations reached 58K+ students.

Apply: ${link('/apply')}
For students: ${link('/students')} (markdown: ${mdUrl('/students')})
For companies: ${link('/startups')} (markdown: ${mdUrl('/startups')})
Guides: ${link('/guides/')}
Contact: contact@joinvenn.org

## Questions

${faq.map(([q, a]) => `### ${q}\n\n${a}`).join('\n\n')}
`;
  return { path: '/', url: link('/'), title: 'Venn: the student organization connector', description: 'What Venn is, who it is for and how to apply.', md };
}

function students(): Mirror {
  const md = `# For students: Venn is free, always

> Venn connects students building clubs, nonprofits, projects and startups with college clubs and companies in their field. Companies fund it. You never pay.

Page: ${link('/students')}
Apply: ${link('/apply')}

## What you get

${studentGets.map(([h, p]) => `### ${h}\n\n${p}`).join('\n\n')}

## How picks work

Venn is hard to get into, on purpose.

${studentHow.map(([h, p], i) => `${i + 1}. **${h}.** ${p}`).join('\n')}
`;
  return { path: '/students', url: link('/students'), title: 'For students', description: 'Venn is free for students. What you get and how picks work.', md };
}

function startups(): Mirror {
  const md = `# For companies: run your program through the student orgs that build

> Venn is a selective network of student organizations. You bring a program; Venn matches it, runs it and counts every student it reaches.

Page: ${link('/startups')}
Contact: contact@joinvenn.org

## By the numbers

${stats.map(([n, l]) => `- ${n} ${l}`).join('\n')}

## The problem

Companies want young builders for marketing, early recruiting and CSR. Doing it yourself means finding, vetting and contracting hundreds of groups run by students, many of them minors, then guessing what it did. Orgs apply every Season and only some get in, so the network is made of groups that ship. You get one contract and one contact for all of them.

## How it works

${steps.map(([h, p], i) => `${i + 1}. **${h}.** ${p}`).join('\n')}

## A Season

${season.map(([w, h, p]) => `- ${w}, ${h}: ${p}`).join('\n')}

## What you get

${companyGets.map(([h, p]) => `- **${h}.** ${p}`).join('\n')}

## What Venn will never do

${rules.map((r) => `- ${r}`).join('\n')}

## Next step

One email, one 20-minute call, and a match plan for your program: contact@joinvenn.org
`;
  return { path: '/startups', url: link('/startups'), title: 'For companies', description: 'How companies run programs through Venn: steps, Season timeline, what you get.', md };
}

function apply(): Mirror {
  const [org, work, need] = roleCopy.student;
  const md = `# Apply to Venn

> Students in high school or college who are building something apply free. Every application is read by a person, and the answer comes to the email given.

Form: ${link('/apply')}

The form is one question per screen and needs a person to fill it in. It asks:

1. **Who are you?** ${roles.map((r) => `${r.title} (${r.sub.toLowerCase()})`).join('; ')}.
2. **Where are you in school?** (students) ${levels.map((l) => l.title).join(', ')}.
3. **What are you building?** (students, pick all that apply) ${building.join(', ')}. ${collegeOnly} shows only to college students.
4. **What's your name?**
5. **Where can we reach you?** An email address.
6. **${org}** College clubs are asked "${roleCopy.college_club[0]}" and companies "${roleCopy.organization[0]}".
7. **Anywhere we can see it?** Optional link or handle.
8. **${work}**
9. **${need}** Optional.

Companies can skip the form and write to contact@joinvenn.org.
`;
  return { path: '/apply', url: link('/apply'), title: 'Apply', description: 'Who can apply and every question the application form asks.', md };
}

function refer(): Mirror {
  const md = `# Refer friends to Venn

> After applying, each applicant gets a private link in their confirmation email to share their application and bring a friend.

Page: ${link('/refer')}

The page only works from the link in the confirmation email. Without it, start at ${link('/apply')}.
`;
  return { path: '/refer', url: link('/refer'), title: 'Refer friends', description: 'What the referral page is and why it needs the confirmation email link.', md };
}

async function guides(): Promise<Mirror> {
  const list = (await getGuides()).map(guideMirror);
  const md = `# Guides

> Playbooks from Venn for students running clubs, nonprofits, projects and startups.

Page: ${link('/guides/')}

${list.map((g) => `- [${g.title}](${mdUrl(g.path)}): ${g.description}`).join('\n')}
`;
  return { path: '/guides/', url: link('/guides/'), title: 'Guides', description: 'Every Venn guide, newest first.', md };
}

export async function getGuides() {
  return (await getCollection('guides')).sort((a, b) => +b.data.pubDate - +a.data.pubDate);
}

export function guideMirror(g: Awaited<ReturnType<typeof getGuides>>[number]): Mirror {
  const path = `/guides/${g.id}/`;
  const date = g.data.pubDate.toISOString().slice(0, 10);
  const md = `# ${g.data.title}

> ${g.data.description}

Published ${date} by Joshua Hwang, Venn. Page: ${link(path)}

${(g.body ?? '').trim()}
`;
  return { path, url: link(path), title: g.data.title, description: g.data.description, md };
}

export async function getPages() {
  return [home(), students(), startups(), apply(), refer(), await guides()];
}

export const llmsHeader = `# ${NAME}

> ${SUMMARY}

Free for students, always. Companies pay Venn. Venn never sells or shares student data. Students in high school or college who are building something can apply. Every page has a plain markdown version at its path plus .md, and pages also return markdown when asked with \`Accept: text/markdown\`. Contact: contact@joinvenn.org
`;

export async function llmsTxt() {
  const pages = await getPages();
  const guides = (await getGuides()).map(guideMirror);
  const line = (m: Mirror) => `- [${m.title}](${mdUrl(m.path)}): ${m.description}`;
  return `${llmsHeader}
## Pages

${pages.map(line).join('\n')}

## Guides

${guides.map(line).join('\n')}

## Actions

- [Apply](${link('/apply')}): a person fills in the form, one question per screen; the questions are in ${mdUrl('/apply')}
- [Contact](mailto:contact@joinvenn.org): companies, partnerships and anything else

## Optional

- [Full text of this site](${link('/llms-full.txt')}): every page and guide in one file
- [Sitemap](${link('/sitemap-index.xml')}): every public page
`;
}

export async function llmsFullTxt() {
  const pages = await getPages();
  const guides = (await getGuides()).map(guideMirror);
  const bump = (md: string) => md.replace(/^(#{1,5}) /gm, '#$1 ');
  const section = (m: Mirror) => `<!-- source: ${m.url} -->\n\n${bump(m.md).trim()}`;
  return `${llmsHeader}
${[...pages, ...guides].map(section).join('\n\n---\n\n')}
`;
}

// Every markdown twin path on the site, for <link rel="alternate"> and the twin test.
export async function twinPaths() {
  const all = [...(await getPages()), ...(await getGuides()).map(guideMirror)];
  return new Set(all.map((m) => mdPath(m.path)));
}

export { mdUrl, mdPath };
