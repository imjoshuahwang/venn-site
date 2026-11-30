-- Minor integrity (#387, #413): one is_minor(), a guarded update_my_account, birthday locks, and a minor signs the MOU alone. LOCAL db only; rolls back.
begin;
do $$
declare
  hs uuid := gen_random_uuid(); kid uuid := gen_random_uuid(); ad uuid := gen_random_uuid(); un uuid := gen_random_uuid();
  coh bigint; rid bigint; ok boolean; ob jsonb; b date; today date := public.onboarding_today();
begin
  insert into auth.users (id, email, email_confirmed_at) values (hs, 'hs@example.com', now()), (kid, 'kid@example.com', now()),
    (ad, 'adult@example.com', now()), (un, 'unconfirmed@example.com', null);
  insert into public.applications (role, level, name, email, working_on, source, birthday) values
    ('student', 'high_school', 'Hal', 'hs@example.com', 'x', '/apply', null),
    ('student', 'college', 'Kid', 'kid@example.com', 'x', '/apply', (today - interval '15 years')::date),
    ('student', 'college', 'Ann', 'adult@example.com', 'x', '/apply', (today - interval '20 years')::date),
    ('student', 'high_school', 'Una', 'unconfirmed@example.com', 'x', '/apply', null);

  -- fail closed: no level and no birthday is a minor
  insert into auth.users (id, email, email_confirmed_at) values (gen_random_uuid(), 'blank@example.com', now());
  insert into public.applications (role, name, email, working_on, source) values ('student', 'Blank', 'blank@example.com', 'x', '/apply');
  if not public.is_minor((select id from auth.users where email = 'blank@example.com')) then raise exception 'unknown not treated as minor'; end if;
  -- is_minor is not callable by students
  set local role authenticated;
  begin perform public.is_minor(hs); ok := false; exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'authenticated can call is_minor'; end if;
  reset role;

  -- one definition of minor: level or birthday, confirmed email only
  if not (public.is_minor(hs) and public.is_minor(kid)) then raise exception 'minor not detected'; end if;
  if public.is_minor(ad) or public.is_minor(un) or public.is_minor(gen_random_uuid()) then raise exception 'adult or unknown flagged minor'; end if;

  -- update_my_account: same range as onboarding (12 to 25)
  perform set_config('request.jwt.claims', json_build_object('sub', ad, 'email', 'adult@example.com')::text, true);
  set local role authenticated;
  begin perform public.update_my_account((today - interval '8 years')::date, null); ok := false; exception when invalid_parameter_value then ok := true; end;
  if not ok then raise exception 'birthday of an 8-year-old accepted'; end if;
  begin perform public.update_my_account((today - interval '40 years')::date, null); ok := false; exception when invalid_parameter_value then ok := true; end;
  if not ok then raise exception 'birthday of a 40-year-old accepted'; end if;
  perform public.update_my_account((today - interval '21 years')::date, '+14155550123');
  reset role;
  select birthday into b from public.applications where email = 'adult@example.com';
  if b <> (today - interval '21 years')::date then raise exception 'valid change not saved'; end if;

  -- a minor who signed the MOU cannot flip to adult, but phone still updates
  insert into public.minor_mou (user_id, minor_sig, minor_signed_at) values (kid, '\x89504e470d0a1a0a'::bytea, now());
  perform set_config('request.jwt.claims', json_build_object('sub', kid, 'email', 'kid@example.com')::text, true);
  set local role authenticated;
  begin perform public.update_my_account((today - interval '25 years')::date, null); ok := false; exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'birthday changed after MOU'; end if;
  perform public.update_my_account(null, '+14155550124');
  reset role;
  if (select birthday from public.applications where email = 'kid@example.com') <> (today - interval '15 years')::date then raise exception 'birthday moved'; end if;

  -- save_onboarding_profile is locked by the same predicate (minor_mou row)
  perform set_config('request.jwt.claims', json_build_object('sub', kid, 'email', 'kid@example.com')::text, true);
  set local role authenticated;
  begin perform public.save_onboarding_profile('Kid', 'LA', (today - interval '25 years')::date); ok := false; exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'onboarding flipped a signed minor to adult'; end if;
  reset role;

  -- parent_consents-only lock path
  insert into public.parent_consents (user_id, parent_email, token_hash, expires_at, signed_at)
    values (hs, 'mom@example.com', 'h', now() + interval '1 day', now());
  if not public.birthday_locked(hs) then raise exception 'parent_consents does not lock'; end if;
  delete from public.parent_consents where user_id = hs;
  -- #413: a minor with a cohort result signs the MOU alone, no parent step, and onboarding then asks for nothing more
  insert into public.cohorts (slug, name, seat_cap) values ('mi-c', 'MI', 10) returning id into coh;
  insert into public.results (application_id, outcome, cohort_id, status)
    values ((select id from public.applications where email = 'hs@example.com'), 'cohort', coh, 'approved') returning id into rid;
  update public.applications set onboarding_started_at = now(), onboarding_profile_at = now(), onboarding_consent_at = now()
    where email = 'hs@example.com';
  perform set_config('request.jwt.claims', json_build_object('sub', hs, 'email', 'hs@example.com')::text, true);
  set local role authenticated;
  ob := public.get_onboarding();
  if (ob->>'minor')::boolean is not true or (ob->>'required')::boolean is not false or (ob->>'mou_done')::boolean is not false then
    raise exception 'minor onboarding differs from an adult before signing: %', ob;
  end if;
  perform public.sign_mou(rid, 'Hal Student', true);
  ob := public.get_onboarding();
  reset role;
  if not exists (select 1 from public.mou_signatures where result_id = rid and user_id = hs) then raise exception 'minor could not sign alone'; end if;
  if (ob->>'required')::boolean is not false or (ob->>'mou_done')::boolean is not true then raise exception 'onboarding still requires something after signing: %', ob; end if;
end $$;
rollback;
