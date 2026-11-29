# RideShare Pro administrator web application

The separate `admin` workspace uses React 19.3, Vite 8.4, JavaScript and Supabase SDK 2.119.2. It provides administrator login, Dashboard, Customers, Bikers, Rides and Complaints with a plain sidebar, compact count cards, tables, search/status filters and confirmation dialogs. No unrelated mobile files or features were changed. Root workspace/check scripts now include admin unit tests and builds.

## Install and run

From the repository root, run `npm install`, configure `admin/.env` from `.env.example`, then `npm run admin:dev`. Open Vite's localhost URL, normally http://127.0.0.1:5173. Set only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`, using the existing project. The phase configured these public values locally. Never put service-role/secret credentials in Vite variables: [Vite exposes these variables to browsers](https://vite.dev/guide/env-and-mode). Configuration rejects unexpected `VITE_` names and non-public key roles. If a dev server is already running, use its printed URL or stop it before starting another.

Build: `npm run admin:build`. Preview: `npm run preview --workspace=@rideshare/admin`. Deploy `admin/dist` as a static site over HTTPS. Sidebar page state is local; no custom server or route rewrites are needed. Configure only the deployed admin origin in the Supabase Auth allowlist. Sessions persist under a dedicated browser storage key and refresh through the SDK; passwords are not saved by application code. There is no public registration or role-promotion UI.

## Database deployment and trust

After approval, run `npx supabase db push --remote --dry-run`, then `npx supabase db push --remote --yes`.

Migration `20261129000300_admin_web.sql` adds an active-admin gate, one-call dashboard counts and explicit account/ride/complaint projections. Every RPC checks the active database administrator role. Queries cap pages at 25 using `(created_at,id)` cursors, validate filters and use literal case-insensitive substring search (`%` is not a wildcard). Emails are returned only by the admin account query. Dashboard totals include suspended accounts; Pending complaints counts exactly the Pending status.

The browser verifies identity with Auth `getUser`, then the checked database gate; editable user metadata cannot grant access, following [Supabase's authorization guidance](https://supabase.com/docs/guides/auth/managing-user-data). Foreground return, token refresh and the administrator's own profile updates revalidate access. Suspended/revoked administrators are denied by every RPC; the UI clears protected views on access denial. Existing RLS remains enabled and direct client writes remain denied. Definer search paths are pinned and anonymous execution is revoked. Account suspension takes bikers offline and blocks protected operations without automatically changing ride status; reactivation does not automatically make bikers online. Account changes and complaint reviews/resolutions create audit records; identical retries do not duplicate them. No administrator-account management or ride lifecycle action is exposed in this UI.

## Trusted administrator provisioning

1. Register a dedicated new Customer account using the existing mobile flow with a controlled email and valid name/mobile. Confirm the email. Do not post rides or submit complaints. Public admin metadata does not grant administrator access.
2. In Supabase Dashboard → Auth → Users, verify the dedicated account and copy its exact UUID.
3. As the trusted SQL owner, review the target and run:

```sql
begin;
select private.provision_admin('REPLACE_WITH_REVIEWED_USER_UUID'::uuid);
select id, full_name, role, account_status from public.profiles
where id='REPLACE_WITH_REVIEWED_USER_UUID'::uuid;
commit;
```

This invoker function is owner-only, not executable by public/anonymous/authenticated/service-role clients. It requires a confirmed active Customer account without ride/complaint activity; bikers and reused customer accounts cannot be promoted. Record this SQL-owner operation in the team's trusted change process. The SQL owner may revoke an administrator by setting its profile account status to suspended; ordinary management RPCs deliberately exclude administrator targets.

For live verification only, put `AUTH_TEST_ADMIN_EMAIL` and `AUTH_TEST_ADMIN_PASSWORD` in ignored `admin/.env.admin-test`. The browser does not import this file. Never send passwords in chat or command arguments. A dedicated test account and explicit approval are required for hosted promotion.

## Tests and manual verification

```powershell
npm run test:admin
npm run db:test
npm run lint
npm run admin:build
npx playwright install chromium
npm run test:browser --workspace=@rideshare/admin
npm run test:mobile
```

Browser fixture tests mock Auth/RPC transport to exercise real rendered UI. PostgreSQL tests independently verify actual authorization, dashboard counts, search/filter/cursor behavior, suspension, complaint workflow/audits and provisioning. Hosted live results are distinguished below. Root workspace scripts and the test-only Auth schema shim were updated; unrelated mobile source was not edited.

Manual browser steps:

1. Start the app. Try invalid credentials, then a customer/biker account. Expect an error and no management navigation. Forged admin metadata must not grant access.
2. Sign in as a verified provisioned administrator. Compare all six dashboard counts with authorized SQL counts. Refresh after resolving a Pending complaint; Pending should decrease.
3. Customers/Bikers: search by name/email/mobile/ID; filter Active/Suspended; use Next/Previous on more than 25 records. Open Suspend and Close/Escape; nothing changes. Confirm suspension of a controlled test account; verify Suspended, offline biker and denied protected operations. Reactivate it and restore original availability afterward.
4. Rides: search route/participant/UUID, filter each status and inspect details, fare and timestamps. Close while loading; late data must not reopen the dialog.
5. Complaints: search reporter/category/description/ID; filter Pending/Reviewing/Resolved. Review/resolve only verification complaints. Short/empty notes must fail. Confirm valid notes and verify state, response and audit entries. Resolved rows have no further action controls.
6. Test disconnected network, empty results, refresh, narrow layouts, keyboard focus trapping and Escape. On uncertain action responses, refresh authoritative data before retrying.
7. Revoke/suspend the dedicated administrator through a separate trusted SQL-owner session. Its RPCs must deny access and the UI must clear protected views on revalidation. Restore only that test administrator afterward.
8. Logout, reload and browser Back: Login must remain visible, with no management data.

## Executed results

Verified on 2026-11-29. The administrator migration is applied to the existing project and the dedicated administrator is provisioned.

| Test | Expected | Actual | Status |
| --- | --- | --- | --- |
| Admin unit/component suite | Secure gate, data services, counts, tables, confirmation and pagination work | 11 tests in four files passed, including stale-dialog cleanup | PASS |
| Real Chromium fixture flow | Rendered login, sidebar, search/filter/detail, management confirmations, logout/reload work | Four Playwright scenarios passed with mocked Auth/RPC transport | PASS |
| Unauthorized browser access | Forged metadata, invalid credentials and revoked access cannot show management data | Browser scenarios passed; overlapping-verification race was fixed and retested | PASS |
| Actual PostgreSQL authorization/business logic | All existing/new migrations and constraints remain valid | 322 assertions passed in isolated PostgreSQL 18.7 with twelve migrations | PASS |
| Administrator SQL functions | Exact dashboard counts, role-gated queries, literal search, filters/cursors, suspended denial, audited changes, complaint workflow and trusted promotion | 31 new administrator assertions passed | PASS |
| Hosted non-admin access | Customer/biker/anonymous users denied, including forged metadata | Actual existing project denied every tested admin RPC, including refreshed tokens with forged metadata; original metadata restored | PASS |
| Hosted administrator provisioning/login | Dedicated account has trusted administrator access | Dedicated account registered, explicitly owner-confirmed and promoted through the owner-only function; actual login/gate passed | PASS |
| Hosted dashboard accuracy | Six counts match actual authorized records | RPC counts matched six independent RLS-authorized count queries; actual browser cards matched the API | PASS |
| Hosted account management | Controlled customer/biker suspension and reactivation work, with denied protected operations | Both account types tested; original statuses and biker availability restored | PASS |
| Hosted complaints/audit | Pending → Reviewing → Resolved with audit records | Only a new verification complaint changed; owner saw Resolved and two review audit entries were verified | PASS |
| Hosted search/details | Correct account/status searches and ride details | API filters and actual browser account/complaint searches and ride details passed | PASS |
| Hosted logout | Administrator access ends and browser logout persists | API denied access after sign-out; actual browser logout/reload showed Login with no management navigation | PASS |
| Mobile regression | Existing mobile behavior stays intact | Existing 106 tests passed; no mobile source files edited in this phase | PASS |
| Build and lint | Admin production bundle and lint succeed | Vite build and admin lint passed | PASS |
| Key protection | Reject service-role/secret browser configuration | Deliberately invalid secret-key configuration rejected; real bundle scan found no privileged key/test-password variable | PASS |
| Production dependency audit | No reported production vulnerabilities | `npm audit --workspace=@rideshare/admin --omit=dev --json` reported zero | PASS |
| Confirmation delivery to the new dedicated address | Confirmation email delivered and flag verified normally | Resend returned `email_address_invalid`; only this account was manually owner-confirmed with explicit approval, without changing global Auth settings | FAIL (provider/address limitation) |
| Other browsers and production web hosting | Cross-browser/hosted static deployment verified | Chromium and local Vite were tested; Firefox/Safari and external site deployment were not performed | NOT RUN |

Root install still reports 22 existing moderate development-tool findings; no force-fix or Expo downgrade was applied. The admin production audit is clean. The confirmation delivery issue remains an Auth provider/address configuration concern; the dedicated account now signs in successfully after the explicitly approved owner-confirmation step. No existing customer was deleted or promoted, and its rides, bids, ratings and complaints were preserved. Temporary test metadata/status/availability changes were restored. A resolved verification complaint remains in history as approved.

The real browser test uses `npm run admin:test:browser:live` against a running server (`npm run admin:dev -- --port 5175 --strictPort`). It reads ignored test credentials on the Node side, never through Vite, and performs login, count comparison, readonly searches/details and logout. API management tests use `npm run admin:test:live`. The fixture browser server uses a separate port and Vite's explicit test-only command-lock bypass. Under the restricted Windows sandbox, one teardown required stopping the verified test server; rerunning with normal process permissions passed and cleaned up automatically.

Suggested commit: `feat(admin): add secure management dashboard and trusted provisioning`.
