import type { APIRoute } from 'astro';
import { validateAccount } from '../../lib/portal/account';

export const prerender = false;

// The account menu's edit form (#354). Back to the page the student was on, with a one-word status in the query.
export const POST: APIRoute = async ({ request, locals, redirect }) => {
  const f = Object.fromEntries(await request.formData());
  const back = (s: string) => redirect(`/portal?account=${s}`, 303);
  const r = validateAccount(f);
  if (!r.ok) return back('invalid');
  if (r.birthday || r.phone) {
    const { error } = await locals.supabase.rpc('update_my_account', { p_birthday: r.birthday, p_phone: r.phone });
    if (error) return back('error');
  }
  if (r.email) {
    const { error } = await locals.supabase.auth.updateUser({ email: r.email });
    if (error) return back('error');
  }
  return back('saved');
};
