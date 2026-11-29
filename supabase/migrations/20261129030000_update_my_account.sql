-- Account menu (venn-site #354): the signed-in student corrects their own birthday or phone. A null argument leaves that field alone.
create function public.update_my_account(p_birthday date default null, p_phone text default null) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_birthday is not null and (p_birthday > public.onboarding_today() or p_birthday < date '1900-01-01') then
    raise exception 'invalid birthday' using errcode = '22023';
  end if;
  if p_phone is not null and p_phone !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'invalid phone' using errcode = '22023';
  end if;
  update public.applications set birthday = coalesce(p_birthday, birthday), phone = coalesce(p_phone, phone)
  where id in (select public.portal_my_application_ids());
end $$;
revoke execute on function public.update_my_account(date, text) from public, anon;
grant execute on function public.update_my_account(date, text) to authenticated;
