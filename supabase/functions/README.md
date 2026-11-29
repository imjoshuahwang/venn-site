# Edge function secrets

Secrets are read by name with `Deno.env.get`. Set values in the Supabase dashboard (Edge Functions, Secrets) or with `supabase secrets set NAME=...` from a shell that holds the value; never commit a value.

| Secret | Used by |
| --- | --- |
| MATCH_SWEEP_SECRET | match-sweep: caller must present it |
| MATCH_TOKEN_SECRET | match-sweep: signs the intro and next-step links |
| RESEND_WEBHOOK_SECRET | resend-webhook: verifies Resend's signature |
| WEBHOOK_SECRET | send-confirmation: verifies the database webhook |
| RS_UNSUB_SECRET | unsubscribe: HMAC key for unsubscribe tokens |
| MATCH_ALERT_TO | resend-webhook: where match bounce alerts go |
| SEND_ALLOWLIST | resend-webhook: addresses alerts may be sent to |
| STUDENT_RESEND_API_KEY | resend-webhook and match mail: Resend key |
| SUPABASE_SERVICE_ROLE_KEY | all functions that write as the service role |

## Rotating

1. Generate the new value (`openssl rand -hex 32` for the HMAC and webhook secrets; a new key from the Resend or Supabase dashboard for the API keys).
2. Where a second party holds the same value (the Resend webhook signing secret, the database webhook header, the sweep scheduler), update it there in the same minute as the next step.
3. `supabase secrets set NAME=<new value>`; functions pick it up on the next cold start.
4. MATCH_TOKEN_SECRET and RS_UNSUB_SECRET sign links already sitting in sent mail, so rotating them invalidates those links; do it only after the old mail no longer matters.
5. Smoke-check the function (a sweep dry run, a test confirmation, a test unsubscribe) and revoke the old key at its source.
