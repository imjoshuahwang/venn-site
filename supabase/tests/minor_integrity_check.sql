-- Minor integrity (#387): one is_minor(), a guarded update_my_account, parent signature only via the emailed link. LOCAL db only; rolls back.
begin;
do $$
declare
  hs uuid := gen_random_uuid(); kid uuid := gen_random_uuid(); ad uuid := gen_random_uuid(); un uuid := gen_random_uuid();
  coh bigint; rid bigint; ok boolean; b date; today date := public.onboarding_today();
  png text := encode('\x89504e470d0a1a0a'::bytea || decode(repeat('00', 200), 'hex'), 'base64');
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

  set local role service_role;
  perform public.request_parent_consent(kid, 'dad@example.com');
  reset role;
  delete from public.parent_consents where user_id = kid;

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

  -- the minor cannot sign the parent role on this page, and a minor signature alone does not confirm
  perform set_config('request.jwt.claims', json_build_object('sub', hs, 'email', 'hs@example.com')::text, true);
  set local role authenticated;
  perform public.minor_mou_sign('minor', png);
  begin perform public.minor_mou_sign('parent', png, 'Mom Lee'); ok := false; exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'minor signed as parent'; end if;
  begin perform public.minor_mou_confirm(); ok := false; exception when others then ok := true; end;
  if not ok then raise exception 'confirmed without the parent link'; end if;
  reset role;
  if (select parent_sig from public.minor_mou where user_id = hs) is not null then raise exception 'parent_sig stored'; end if;

  -- parent_consents-only lock path
  insert into public.parent_consents (user_id, parent_email, token_hash, expires_at, signed_at)
    values (hs, 'mom@example.com', 'h', now() + interval '1 day', now());
  if not public.birthday_locked(hs) then raise exception 'parent_consents does not lock'; end if;
  delete from public.parent_consents where user_id = hs;
  -- sign_mou: an unconfirmed minor cannot sign the typed-name MOU, even as lead of an approved cohort result
  insert into public.cohorts (slug, name, seat_cap) values ('mi-c', 'MI', 10) returning id into coh;
  insert into public.results (application_id, outcome, cohort_id, status)
    values ((select id from public.applications where email = 'hs@example.com'), 'cohort', coh, 'approved') returning id into rid;
  perform set_config('request.jwt.claims', json_build_object('sub', hs, 'email', 'hs@example.com')::text, true);
  set local role authenticated;
  begin perform public.sign_mou(rid, 'Hal Student', true); ok := false; exception when insufficient_privilege then ok := true; end;
  reset role;
  if not ok then raise exception 'unconfirmed minor signed the typed-name MOU'; end if;
  if exists (select 1 from public.mou_signatures where result_id = rid) then raise exception 'signature stored for a minor'; end if;

  -- parent signed through the emailed link: confirm works
  insert into public.parent_consents (user_id, parent_email, token_hash, expires_at, signed_at)
    values (hs, 'mom@example.com', 'h2', now() + interval '1 day', now());
  perform set_config('request.jwt.claims', json_build_object('sub', hs, 'email', 'hs@example.com')::text, true);
  set local role authenticated;
  perform public.minor_mou_confirm();
  perform public.sign_mou(rid, 'Hal Student', true);
  reset role;
  if not exists (select 1 from public.mou_signatures where result_id = rid and user_id = hs) then raise exception 'confirmed minor could not sign'; end if;
end $$;
rollback;
