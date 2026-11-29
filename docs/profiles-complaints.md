# Profile management and private complaints

Profile shows canonical full name, verified session email, mobile number and database account role, plus Edit Profile, Complaints and Logout. Biker motorcycle management remains available. Edit Profile updates only full name/mobile through the existing checked `update_my_profile` RPC; stored gender is preserved. Email is read-only here; this phase does not add an Auth email-change flow. UID, role and account status have no edit controls or writable table grants. Profile views refetch on focus after editing; authorization continues to use the database role/status, never editable Auth metadata.

Name must contain 2–100 trimmed characters. Mobile accepts 10–15 digits and an optional leading plus, normalizing spaces, parentheses and hyphens. Both local validation and database constraints enforce valid data. Loading/failure blocks saving; success is explicit. No SMS authentication was added.

Complaints supports Ride issue, Fare issue, Behaviour, Safety, Account and Other. The first four require a related ride. Account/Other allow no ride or an owned/participating ride. The picker is limited to 20 records per cursor page and returns only the customer's own rides or the assigned biker's rides, including history. Description must contain 10–2000 trimmed characters. The reporter and Pending status are assigned by database logic, not form fields.

`20261129000200_profiles_complaints.sql` converts legacy Open to Pending and Dismissed to Resolved, preserving descriptions, resolutions and audit history. Table statuses are now exactly pending, reviewing and resolved. Existing complaints are categorized Other. New category/request-key columns have constraints, and `(reporter_id, request_key)` is unique. The checked create RPC verifies participant access and returns the original record for identical retries; changed payloads cannot reuse a key. The form keeps its key for retries of the same unchanged draft, disables repeat actions while submitting and refreshes private history after success. Draft/key state is in memory, so after restarting following an uncertain response, refresh complaints before preparing a new submission.

Complaint listings are owner-only, newest-first, 20 per page, and show category, description, related route, status and administrator response. Users cannot edit/delete complaints or change status. The existing administrator RPC now permits Pending → Reviewing/Resolved and Reviewing → Resolved, locks the record, records handler/time/audit, and rejects reopening a resolved complaint. Only active database administrators may execute its business operation; authenticated users sharing the Supabase role are checked inside the function. An identical administrator retry does not duplicate an audit entry.

All complaint RLS remains enabled. Owners and active authorized administrators may read private complaint rows; the mobile list RPC always returns only the caller's complaints, including for an administrator. Other participants in a related ride cannot read a reporter's complaint. Direct writes remain denied; definer functions pin an empty search path and anonymous execution is revoked. No new dependencies, maps/tracking, payments, administrator UI or external messaging were added.

Created: checked complaint migration, database tests, `accountService`, ProfileDetails, EditProfileScreen, ComplaintsScreen, automated service/form tests and a live verification script. Updated: existing customer/biker profile views, navigation, complaint status badge tones, auth test fixture and documentation. Previous assignment/lifecycle/history changes were preserved.

## Deployment and verification commands

After hosted deployment approval, from the repository root:

```powershell
npx supabase db push --remote --dry-run
npx supabase db push --remote --yes
npm test
npm run lint
npm run export:android
npm run accounts:test:live
```

The live script reads ignored environment/test-account files without printing credentials, temporarily edits only controlled test profiles and restores their original fields. Private verification complaints remain in those accounts, as approved. It does not change pre-existing rides or biker motorcycle/availability settings. No service-role key is needed in mobile code.

## Android Studio Emulator manual instructions

1. Start a Google Play emulator in Android Studio Device Manager. Install the existing development build with `npm run android` if needed. In `mobile`, run `npx expo start --dev-client` and connect the emulator.
2. Sign in as a customer. Profile must show full name, email, mobile and Customer role. Edit Profile: clear name and use mobile `123`, dismiss the keyboard and Save changes. Verify both validation messages and no saved change. Enter a valid new name and 10–15 digit mobile; save. Verify Profile saved, then Back to Profile and confirm the fresh values. Email, UID, role and account status must have no edit inputs.
3. Profile → Complaints. Submit an empty form; verify category and description errors. Choose Fare issue, enter a valid description, and submit with no ride; verify Select a related ride. Open the ride selector; only your rides should appear. Select one; Account/Other may instead use No related ride. With over 20 rides, Load more rides must advance without duplicates.
4. Submit a test complaint. Verify a clear success message, the cleared form and a new Pending entry under Previously submitted. Rapidly tap Submit while processing; only one complaint should be created. Disable networking before a submission, restore it, Refresh complaints and retry the unchanged form; its request key must not create a second complaint. For an uncertain response across app restart, inspect history before starting another form.
5. Reopen Complaints and use Refresh complaints to verify persistence/status. With over 20 entries, Load more complaints must preserve chronological ordering and avoid duplicates. Test a new account's empty state and failed history/ride queries. No status-change controls should be present.
6. Repeat Profile editing and a ride-related complaint as a biker. The picker must contain only rides assigned to that biker, not all open requests. Existing motorcycle editing must remain available. Restore the profile's original name/mobile after verification.
7. In a separate controlled customer/biker account, verify the private complaint is absent, even if that account participated in the same ride. Try direct status/role/UID/account-status updates through an authenticated client; each must be denied. SQL automated tests cover these attempts without weakening RLS.
8. With an authorized administrator session in a separate test setup, call `admin_review_complaint` for the test complaint with reviewing and a note, then resolved and a note. Owner Refresh complaints must show each new status/response. Reopening resolved must fail. Non-admin calls must fail. No administrator management UI is included in this phase.
9. Return to Profile and Logout. Verify Login appears, Android Back cannot restore a protected screen, and restarting preserves logout. Do this for both customer and biker. Login/logout automated regressions also run in the mobile suite.

## Executed results

Executed on 2026-11-29. The migration was deployed to the linked RideShare Pro project after approval.

| Test | Expected result | Actual result | Status |
| --- | --- | --- | --- |
| Mobile suite | Profile/complaint UI and earlier features pass | 106 tests in 32 suites passed after the final retry-status regression fix | PASS |
| PostgreSQL suite | Schema, authorization, constraints and earlier business rules remain correct | Eleven migrations applied in isolated PostgreSQL 18.7; 291 SQL assertions passed | PASS |
| Profile updates | Only approved fields change; valid phone normalization | Local SQL and live customer/biker updates passed; UID/role/status unchanged | PASS |
| Invalid/protected profile fields | Reject empty name/bad phone and direct UID/role/status edits | SQL, live API and Android validation checks passed | PASS |
| Complaint creation | Caller owns a valid Pending complaint | SQL and live submissions verified reporter/category/status and input rules | PASS |
| Ride participation | Related ride belongs to customer or assigned biker | SQL denied unrelated rides and unassigned bikers; live participant submissions and Android biker selection passed | PASS |
| Private access | Other users cannot read private complaints, even fellow participants | SQL and live customer/biker RLS reads/listings passed; anonymous access denied | PASS |
| Status management | Only active administrators review/resolve, with timestamps/audit | Local restricted-role SQL passed Pending → Reviewing → Resolved, user denial and closed-state checks; hosted non-admin attempts denied | PASS |
| Query limits/pagination | Twenty rows per page, stable compound cursor | SQL tied-timestamp pagination and live bounded projections passed | PASS |
| Retry safety | Identical submissions share one record and request keys cannot change payload | Concurrent live calls returned one ID; SQL and UI unchanged-form retries passed | PASS |
| Loading/errors/empty forms | Validation and explicit error/retry/success states | Automated form tests and Android empty-form checks passed; failure preserves the draft/key | PASS |
| Current status after retry | A previously reviewed complaint is not falsely reported Pending | Added regression passed: success message is neutral and the persisted Resolved badge is displayed | PASS |
| Logout | Session removal blocks protected operations | Existing mobile navigation/logout tests, live protected-RPC check and customer Android logout passed | PASS |
| Android customer | Edit validation/save, refreshed profile, private complaint and logout | Emulator passed all steps; original profile restored | PASS |
| Android biker profile | Invalid fields blocked; valid edit appears on return | Emulator passed validation, saving and refreshed canonical profile | PASS |
| Android biker complaint/logout | Select a participant ride, submit a private complaint, and remove protected navigation on logout | Emulator passed authorized ride selection, submission/history success and logout with the final message | PASS |
| Lint/export/regressions | No lint/whitespace errors; Android bundles; existing Maps proxy tests pass | Lint, `git diff --check`, final Android JavaScript export and six Maps tests passed | PASS |
| Hosted administrator review/resolution | Administrator transitions verified against hosted project | No controlled hosted administrator credentials supplied; equivalent local database role tests passed | NOT RUN |
| Physical device, iOS, release APK | Platform-specific behavior tested | Android development emulator and production JavaScript export used; these targets not executed | NOT RUN |

Test complaints remain private in the test-account history, as approved. Temporary live/API and Android profile edits were restored, and both Android accounts were logged out. No new dependencies or permissions were added; environment files remain ignored and privileged credentials were not printed or included in source. The test harness's obsolete Expo Go restart target was corrected to the existing custom development build before final biker checks. No unresolved defect was found in the tested paths.

Suggested commit: `feat(accounts): add profile editing and private complaints`.
