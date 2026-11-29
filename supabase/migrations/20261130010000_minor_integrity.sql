-- Minor integrity (#387). One definition of "minor": an application with level high_school or a birthday under 18 (LA day).
-- Fails closed: an application with neither a level nor a birthday is treated as a minor until we know better.
-- No data backfill: rows that already hold an on-page parent_sig and no signed parent_consents row can no longer confirm;
-- those students re-sign via the emailed parent link (see the read-only count query in the PR body).
create function public.is_minor_application(p_application_id bigint) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select a.level = 'high_school' or (a.birthday is not null and a.birthday > (public.onboarding_today() - interval '18 years')::date)
                          or (a.level is null and a.birthday is null)
                   from public.applications a where a.id = p_application_id), false)
$$;

-- Same, for a signed-in user: the application is found through the confirmed auth email.
create function public.is_minor(uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.applications a join auth.users u on a.email_key = public.email_key(u.email)
                 where u.id = uid and u.email_confirmed_at is not null and public.is_minor_application(a.id))
$$;
-- Birthday may not change once any MOU or parent signature exists.
create function public.birthday_locked(uid uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.mou_signatures m where m.user_id = uid)
      or exists (select 1 from public.minor_mou m where m.user_id = uid)
      or exists (select 1 from public.parent_consents p where p.user_id = uid and p.signed_at is not null)
$$;
revoke all on function public.birthday_locked(uuid) from public, anon, authenticated;
revoke all on function public.is_minor_application(bigint), public.is_minor(uuid) from public, anon, authenticated;

create or replace function public.minor_mou_is_minor(uid uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$ select public.is_minor(uid) $$;

-- request_parent_consent: same as 20261129000000 but the minor check is is_minor().
create or replace function public.request_parent_consent(p_user_id uuid, p_parent_email text) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := p_user_id;
  tok text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if not public.is_minor(uid) then raise exception 'not a minor' using errcode = '42501'; end if;
  if p_parent_email is null or p_parent_email !~ '^[^@\s]+@[^@\s]+$' then raise exception 'invalid email' using errcode = '22023'; end if;
  if public.email_key(p_parent_email) = (select public.email_key(email) from auth.users where id = uid) then
    raise exception 'parent email is the student''s own' using errcode = '22023';
  end if;
  if exists (select 1 from public.parent_consents where user_id = uid and signed_at is not null) then
    raise exception 'already signed' using errcode = '23505';
  end if;
  update public.parent_consents set expires_at = now() where user_id = uid and signed_at is null and expires_at > now();
  insert into public.parent_consents (user_id, parent_email, token_hash, expires_at)
  values (uid, lower(btrim(p_parent_email)), encode(sha256(convert_to(tok, 'utf8')), 'hex'), now() + interval '72 hours');
  return tok;
end $$;

create or replace function public.matches_guard() returns trigger language plpgsql security definer set search_path = '' as $$
declare rq public.results%rowtype; pr public.results%rowtype; pool public.match_pool%rowtype; rq_minor boolean; pr_minor boolean; why text;
begin
  select * into rq from public.results where id = new.requester_result_id;
  if rq.id is null or rq.status <> 'approved' or rq.cohort_id is not null or rq.outcome = 'cohort' or rq.season <> new.season then
    raise exception 'only an approved student without a cohort partner can be matched' using errcode = '22023';
  end if;
  if new.peer_result_id is not null and (tg_op = 'INSERT' or new.peer_result_id is distinct from old.peer_result_id) then
    select * into pr from public.results where id = new.peer_result_id;
    select * into pool from public.match_pool where result_id = new.peer_result_id;
    if pr.id is null or pr.status <> 'approved' or pr.season <> new.season or pool.result_id is null
       or pool.opted_in_at is null or pool.opted_out_at is not null or pr.application_id = rq.application_id then
      raise exception 'that peer is not in the pool' using errcode = '22023';
    end if;
    rq_minor := public.is_minor_application(rq.application_id);
    pr_minor := public.is_minor_application(pr.application_id);
    if rq_minor <> pr_minor then
      raise exception 'minors are matched only with minors' using errcode = '22023';
    end if;
    if exists (select 1 from public.match_blocks b where b.peer_result_id = new.peer_result_id and b.application_id = rq.application_id) then
      raise exception 'that pair is blocked' using errcode = '22023';
    end if;
  end if;
  -- One role per student. The two ids are locked in order, so A->B and B->C in parallel serialize on B.
  if new.status in ('draft', 'approved', 'revealed', 'requested', 'unmatched') and (new.peer_result_id is not null or tg_op = 'INSERT')
     and (tg_op = 'INSERT' or new.peer_result_id is distinct from old.peer_result_id or new.requester_result_id is distinct from old.requester_result_id) then
    perform pg_advisory_xact_lock(hashtext('match_role:' || k)) from unnest(array(
      select distinct u from unnest(array[new.requester_result_id, new.peer_result_id]) u where u is not null order by 1)) k;
    why := public.match_role_conflict(new.requester_result_id, new.peer_result_id, new.id);
    if why is not null then
      raise exception 'one match role per student (%)', why using errcode = '22023';
    end if;
  end if;
  return new;
end $$;

-- The student may not sign the parent role. The parent signs only through the emailed link, and confirm needs that.
create or replace function public.minor_mou_sign(p_role text, p_png text, p_parent_name text default null) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); raw bytea; m public.minor_mou;
begin
  if uid is null or not public.is_minor(uid) then raise exception 'not a minor' using errcode = '42501'; end if;
  if p_role = 'parent' then raise exception 'the parent signs through the emailed link' using errcode = '42501'; end if;
  if p_role <> 'minor' then raise exception 'bad role' using errcode = '22023'; end if;
  begin raw := decode(p_png, 'base64'); exception when others then raise exception 'bad signature' using errcode = '22023'; end;
  if raw is null or length(raw) > 200000 or length(raw) < 100 or substring(raw from 1 for 8) <> '\x89504e470d0a1a0a'::bytea then
    raise exception 'bad signature' using errcode = '22023';
  end if;
  select * into m from public.minor_mou where user_id = uid;
  if m.confirmed_at is not null then raise exception 'already confirmed' using errcode = '23505'; end if;
  insert into public.minor_mou (user_id, minor_sig, minor_signed_at) values (uid, raw, now())
  on conflict (user_id) do update set minor_sig = excluded.minor_sig, minor_signed_at = excluded.minor_signed_at;
end $$;

create or replace function public.minor_mou_confirm() returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); m public.minor_mou; pc boolean;
begin
  if uid is null or not public.is_minor(uid) then raise exception 'not a minor' using errcode = '42501'; end if;
  select * into m from public.minor_mou where user_id = uid;
  select exists (select 1 from public.parent_consents where user_id = uid and signed_at is not null) into pc;
  if m.minor_sig is null or not pc then raise exception 'signatures missing' using errcode = '55000'; end if;
  update public.minor_mou set confirmed_at = coalesce(confirmed_at, now()) where user_id = uid;
end $$;

-- update_my_account: onboarding's age range (12 to 25), and the birthday is locked once any MOU or parent signature exists.
create or replace function public.update_my_account(p_birthday date default null, p_phone text default null) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_birthday is not null then
    if p_birthday > public.onboarding_today() or p_birthday > (public.onboarding_today() - interval '12 years')::date
       or p_birthday <= (public.onboarding_today() - interval '26 years')::date then
      raise exception 'birthday must be a past date for an age of 12 to 25' using errcode = '22023';
    end if;
    if public.birthday_locked(auth.uid()) then
      if exists (select 1 from public.applications where id in (select public.portal_my_application_ids()) and birthday is distinct from p_birthday) then
        raise exception 'birthday is locked once the MOU is signed' using errcode = '42501';
      end if;
    end if;
  end if;
  if p_phone is not null and p_phone !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'invalid phone' using errcode = '22023';
  end if;
  update public.applications set birthday = coalesce(p_birthday, birthday), phone = coalesce(p_phone, phone)
  where id in (select public.portal_my_application_ids());
end $$;

-- Onboarding and consent_state read the same definition.
create or replace function public.get_onboarding() returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((
    select jsonb_build_object(
      'required', a.onboarding_started_at is not null and (a.onboarding_consent_at is null
        or (public.is_minor_application(a.id) and not exists (select 1 from public.mou_signatures m where m.user_id = auth.uid()))),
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

create or replace function public.save_onboarding_profile(p_name text, p_location text, p_birthday date) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if btrim(coalesce(p_name, '')) = '' or btrim(coalesce(p_location, '')) = '' or p_birthday is null then
    raise exception 'name, location and a valid birthday are required' using errcode = '22023';
  end if;
  -- Real past date with an age of 12 to 25 on the day of saving.
  if p_birthday > public.onboarding_today() or p_birthday > (public.onboarding_today() - interval '12 years')::date
     or p_birthday <= (public.onboarding_today() - interval '26 years')::date then
    raise exception 'birthday must be a past date for an age of 12 to 25' using errcode = '22023';
  end if;
  -- Editable until any MOU or parent signature exists; the saved route does not change afterwards.
  if public.birthday_locked(auth.uid()) then
    raise exception 'profile is locked once the MOU is signed' using errcode = '42501';
  end if;
  update public.applications set full_name = btrim(p_name), location = btrim(p_location), birthday = p_birthday,
    onboarding_profile_at = coalesce(onboarding_profile_at, now()), onboarding_started_at = coalesce(onboarding_started_at, now())
  where id in (select public.portal_my_application_ids());
  if not found then raise exception 'application not found' using errcode = '42501'; end if;
  return case when p_birthday <= (public.onboarding_today() - interval '18 years')::date then 'adult' else 'minor' end;
end $$;

create or replace function public.consent_state(p_version text) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'done', (select count(*) = 5 from public.consents where user_id = auth.uid() and version = p_version),
    'application', exists (select 1 from public.applications a where a.id in (select public.portal_my_application_ids())),
    'minor', exists (select 1 from public.applications a where a.id in (select public.portal_my_application_ids()) and public.is_minor_application(a.id)),
    'answers', coalesce((select jsonb_object_agg(clause, accepted) from public.consents where user_id = auth.uid() and version = p_version), '{}'::jsonb)
  )
$$;

-- sign_mou (typed name, no parent) is closed to minors until their minor_mou is confirmed (both signatures). Body is otherwise unchanged;
-- create or replace keeps the existing grants (authenticated only) and search_path.
create or replace function public.sign_mou(p_result_id bigint, p_typed_name text, p_agreed boolean)
returns public.mou_signatures
language plpgsql security definer set search_path = '' as $$
declare r public.results%rowtype; c public.cohorts%rowtype; v_name text := btrim(coalesce(p_typed_name, ''));
        need int; used int; sig public.mou_signatures;
begin
  if not public.portal_is_lead(p_result_id) then
    raise exception 'result not found' using errcode = '42501';
  end if;
  if public.is_minor(auth.uid())
     and not exists (select 1 from public.minor_mou m where m.user_id = auth.uid() and m.confirmed_at is not null) then
    raise exception 'a minor needs the parent-confirmed MOU' using errcode = '42501';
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
