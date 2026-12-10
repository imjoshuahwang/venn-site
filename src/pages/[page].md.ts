import { getPages, mdPath, type Mirror } from '../lib/mirrors';

// One markdown twin per top-level page: /index.md, /students.md, /apply.md, /guides.md ...
export async function getStaticPaths() {
  return (await getPages()).map((m) => ({ params: { page: mdPath(m.path).slice(1, -3) }, props: { m } }));
}

export const GET = ({ props }: { props: { m: Mirror } }) =>
  new Response(props.m.md, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
