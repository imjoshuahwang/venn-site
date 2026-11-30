# 0006: Students under 18 sign the MOU alone

Date: 2026-11-29. Status: accepted. Supersedes the parent co-sign route that ADR 0004 and #128 introduced; ADR 0004's minor detection (`applications.level = 'high_school'`) still stands.

Josh removed the parent co-sign. A student under 18 now signs the MOU on the same click-through page as an adult (`/portal/mou/agree`, `sign_mou`), with no signature pad, no parent email, no emailed link and no wait for a parent. The minor MOU pages and API, the parent link page, the parent-request endpoint, the parent guard and the parent mail are deleted from the portal, and onboarding no longer branches on age. The consent copy and `CONSENT_VERSION` are unchanged.

The database side lives in `20261201000000_minor_signs_alone.sql`. The tables `minor_mou` and `parent_consents` and the `parent_signed` portal event stay in place because applied migrations are never edited, and `scripts/portal/delete.mjs` still erases their rows. The security-definer RPC guard named in ADR 0004 (`20261124010000_portal_parent_rpc.sql`) no longer gates anything for the portal.

Trade-off. A minor's agreement now rests on the minor's own click, with no guardian signature on file; that is Josh's call and the reason this is recorded.
