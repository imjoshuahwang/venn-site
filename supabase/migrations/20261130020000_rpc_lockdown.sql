-- #388: server-only RPCs and empty search_paths. The "anon can apply" policy was already dropped in 20261018040000.
-- portal_rate_hit and portal_consume_link are now service_role only; the site calls them with the server client.
-- portal_consume_link returns false for a hash it has never seen (the callback verifies with GoTrue before consuming and ignores the value).
create or replace function public.portal_rate_hit(p_key text, p_window_seconds int) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if p_key is null or length(p_key) = 0 or length(p_key) > 128 or p_window_seconds not between 1 and 86400 then
    raise exception 'bad rate key';
  end if;
  delete from public.portal_rate_hits where hit_at < now() - interval '1 day';
  insert into public.portal_rate_hits (key) values (p_key);
  select count(*)::int into n from public.portal_rate_hits
    where key = p_key and hit_at > now() - make_interval(secs => p_window_seconds);
  return n;
end $$;

create or replace function public.portal_consume_link(p_token_hash text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare ok boolean;
begin
  update public.portal_links set used_at = now()
    where token_hash = p_token_hash and used_at is null and expires_at > now()
    returning true into ok;
  return coalesce(ok, false);
end $$;

revoke all on function public.portal_rate_hit(text, int), public.portal_consume_link(text) from public, anon, authenticated;
grant execute on function public.portal_rate_hit(text, int), public.portal_consume_link(text) to service_role;

create or replace function public.portal_link_live(p_token_hash text) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.portal_links where token_hash = p_token_hash)
    or exists (select 1 from public.portal_links where token_hash = p_token_hash and used_at is null and expires_at > now())
$$;

-- Unsigned: until the token expires. Signed: one day after signing, long enough for the thank-you page, then empty.
create or replace function public.parent_consent_context(p_token text) returns table (first_name text, cohort_name text)
language sql stable security definer set search_path = '' as $$
  select split_part(btrim(a.name), ' ', 1), c.name
  from public.parent_consents pc
  join auth.users u on u.id = pc.user_id
  join public.applications a on a.email_key = public.email_key(u.email)
  join public.results r on r.application_id = a.id
  join public.cohorts c on c.id = r.cohort_id
  where pc.token_hash = encode(sha256(convert_to(p_token, 'utf8')), 'hex')
    and case when pc.signed_at is not null then pc.signed_at > now() - interval '1 day' else pc.expires_at > now() end
  order by r.created_at desc
  limit 1
$$;
