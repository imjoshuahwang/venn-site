-- #395: /apply and /refer now submit through server routes (/api/apply, /api/share) that verify Turnstile, rate limit, then call these
-- RPCs with the service-role key. Anon and signed-in users can no longer call them straight from the REST API.
revoke all on function public.submit_application(jsonb), public.submit_share(text, text) from public, anon, authenticated;
grant execute on function public.submit_application(jsonb), public.submit_share(text, text) to service_role;
