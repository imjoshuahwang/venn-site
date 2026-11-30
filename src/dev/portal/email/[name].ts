import type { APIRoute } from 'astro';
import { render as renderResults, renderNts, linkFor, nextLink } from '../../../../scripts/portal/send-results.mjs';
import { render as renderStatus } from '../../../../scripts/portal/status-update.mjs';
import confirmation from '../../../../supabase/functions/send-confirmation/template.json';
import resultsReady from '../../../../supabase/templates/results-ready.html?raw';
import resultsNts from '../../../../supabase/templates/results-not-this-season.html?raw';
import statusUpdate from '../../../../supabase/templates/status-update.html?raw';
import invite from '../../../../supabase/templates/invite.html?raw';
import magicLink from '../../../../supabase/templates/magic-link.html?raw';
import recovery from '../../../../supabase/templates/recovery.html?raw';

export const prerender = false;
const auth = (tpl: string) => tpl.replaceAll('{{ .TokenHash }}', 'fixturetoken1234');
// send-confirmation's fill() is not exported (Deno edge function): its three placeholders are filled here.
const confirm = () => confirmation.html.replaceAll('{{headline}}', 'You are on the list').replaceAll('{{refer_link}}', 'https://joinvenn.org/refer?r=fixture').replaceAll('{{deadline}}', 'Sunday');
const EMAIL: Record<string, () => string | Promise<string>> = {
  'results-ready': () => renderResults(resultsReady, { name: 'Maya Okafor', link: linkFor('fixturetoken1234', 'invite') }).html,
  'results-not-this-season': () => renderNts(resultsNts, { name: 'Maya Okafor', link: nextLink('fixture-open') }).html,
  invite: () => auth(invite), 'magic-link': () => auth(magicLink), recovery: () => auth(recovery),
  'status-update': () => renderStatus(statusUpdate, { name: 'Maya' }),
  confirmation: confirm,
};

export const GET: APIRoute = async ({ params }) => {
  if (!import.meta.env.DEV) return new Response(null, { status: 404 });
  const r = EMAIL[params.name ?? ''];
  if (!r) return new Response(null, { status: 404 });
  return new Response(await r(), { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
};
