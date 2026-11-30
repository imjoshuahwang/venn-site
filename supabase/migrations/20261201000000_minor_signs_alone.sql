-- #413: a student under 18 signs the MOU alone, exactly like an adult. The parent co-sign is gone.
-- Dropped: every RPC that asked for, showed or recorded a parent or minor signature. The tables parent_consents and minor_mou
-- stay with their data (birthday_locked still reads them), and is_minor / is_minor_application stay (onboarding and consent_state use them).
-- Re-created from their latest bodies: sign_mou (20261130010000), get_onboarding (20261130010000), get_my_team (20261123030000).
-- create or replace keeps each function's existing grants and owner.

create or replace function public.sign_mou(p_result_id bigint, p_typed_name text, p_agreed boolean)
returns public.mou_signatures
language plpgsql security definer set search_path = '' as $$
declare r public.results%rowtype; c public.cohorts%rowtype; v_name text := btrim(coalesce(p_typed_name, ''));
        need int; used int; sig public.mou_signatures;
begin
  if not public.portal_is_lead(p_result_id) then
    raise exception 'result not found' using errcode = '42501';
  end if;
  select * into r from public.results where id = p_result_id;
  if r.outcome <> 'cohort' or r.cohort_id is null then
    raise exception 'only a cohort result can sign the MOU' using errcode = '22023';
  end if;
  if v_name = '' then raise exception 'typed name is required' using errcode = '22023'; end if;
  if p_agreed is distinct from true then raise exception 'you must agree to sign' using errcode = '22023'; end if;
  select * into c from public.cohorts where id = r.cohort_id for update;
  if exists (select 1 from public.mou_signatures where result_id = r.id) then
    raise exception 'already signed' using errcode = '23505';
  end if;
  select 1 + count(*) into need from public.team_members t where t.lead_result_id = r.id and t.removed_at is null;
  select coalesce(sum(1 + (select count(*) from public.team_members t where t.lead_result_id = s.result_id and t.removed_at is null)), 0)
    into used from public.mou_signatures s where s.cohort_id = c.id;
  if used + need > c.seat_cap then
    raise exception 'cohort is full' using errcode = '53400';
  end if;
  insert into public.mou_signatures (result_id, cohort_id, typed_name, agreed, user_id)
    values (r.id, c.id, v_name, true, auth.uid()) returning * into sig;
  return sig;
end $$;

-- 'required' is the adult rule for everyone: onboarding is open until the contact consent is in. 'minor' stays as an output key.
create or replace function public.get_onboarding() returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((
    select jsonb_build_object(
      'required', a.onboarding_started_at is not null and a.onboarding_consent_at is null,
      'started', a.onboarding_started_at is not null,
      'profile_done', a.onboarding_profile_at is not null,
      'contact_done', a.onboarding_consent_at is not null,
      'minor', public.is_minor_application(a.id),
      'mou_done', exists (select 1 from public.mou_signatures m where m.user_id = auth.uid()),
      'name', coalesce(a.full_name, a.name),
      'org', coalesce(a.org, '')
    ) from public.applications a where a.id in (select public.portal_my_application_ids()) order by a.id limit 1
  ), jsonb_build_object('required', false));
$$;

-- Team states: invited, signed in, consented (the 'waiting on parent' state is gone).
create or replace function public.get_my_team()
returns table (member_id bigint, email text, state text, is_me boolean, lead_is_me boolean)
language sql stable security definer set search_path = '' as $$
  with mine as (
    select r.id from public.results r where r.status = 'approved' and public.portal_owns_result(r.id) order by r.id limit 1
  ), tm as (
    select t.id, t.email_key, coalesce(t.user_id, (select u.id from auth.users u
             where public.email_key(u.email) = t.email_key and u.email_confirmed_at is not null limit 1)) as uid
    from public.team_members t join mine on t.lead_result_id = mine.id where t.removed_at is null
  )
  select tm.id, tm.email_key,
    case when tm.uid is null then 'invited'
         when exists (select 1 from public.consents c where c.user_id = tm.uid and c.accepted) then 'consented'
         else 'signed in' end,
    tm.email_key = public.email_key(auth.jwt() ->> 'email'),
    public.portal_is_lead(mine.id)
  from mine left join tm on true order by tm.id
$$;

drop function if exists public.request_parent_consent(uuid, text);
drop function if exists public.parent_consent_state(text);
drop function if exists public.sign_parent_consent(text);
drop function if exists public.parent_consent_context(text);
drop function if exists public.minor_mou_state();
drop function if exists public.minor_mou_sign(text, text, text);
drop function if exists public.minor_mou_confirm();
drop function if exists public.minor_mou_is_minor(uuid);
