// The apply form's choices and role-specific questions. ApplyForm.astro renders them; src/lib/mirrors.ts writes them into /apply.md and llms.txt.
export type Role = 'student' | 'college_club' | 'organization';

export const roles: { value: Role; title: string; sub: string }[] = [
  { value: 'student', title: "I'm a student", sub: 'High school or college, building something' },
  { value: 'college_club', title: "I'm with a college club", sub: 'Want to work with students in your field' },
  { value: 'organization', title: "I'm with a company", sub: 'Want to support student builders' },
];

export const levels = [
  { value: 'high_school', title: 'High school' },
  { value: 'college', title: 'College' },
  { value: 'other', title: 'Other' },
];

// 'Research' shows only to college students.
export const building = ['Just me', 'A club', 'A nonprofit', 'A project', 'A startup', 'Research', 'Other'];
export const collegeOnly = 'Research';

// [org label, working-on label, need label] per role.
export const roleCopy: Record<Role, [string, string, string]> = {
  student: ['What school do you go to?', 'What are you working on?', 'What would help most right now?'],
  college_club: ['Which university and club?', 'What does your club do?', 'Anything else we should know?'],
  organization: ['Which company?', 'How do you want to work with students?', 'Anything else we should know?'],
};
