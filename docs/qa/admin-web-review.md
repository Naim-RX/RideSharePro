# Administrator application QA review

Date: 2026-11-29 (Asia/Dhaka). Scope: the separate administrator application and its shared database integration, with regressions against existing mobile features. No new features were implemented. No mobile source, dependency versions, or production migrations were changed during this review.

## Review and fixes

The working tree includes earlier uncommitted assignment, lifecycle, history, ratings, and profile/complaint work. See [file inventory](admin-web-file-inventory.md) for paths and hashes; these files must not all be attributed to the admin phase. Review covered admin components, authentication, services, configuration, styles, browser/API tests, migration and SQL tests, shared mobile screens/services and database contracts. The lockfile was checked through workspace builds, dependency checks and audits. Environment contents and private screenshots are excluded from this report.

Two defects were reproduced with failing regression tests, then fixed:

1. **Logout race and subscription cleanup:** a profile event could reauthorize the admin UI while SDK sign-out was pending. Logout, access denial, and SIGNED_OUT now stop monitoring; verification is blocked until an explicit login starts. Existing generation checks invalidate requests already in flight. The deferred-sign-out test failed with `ready` before the fix and passes with `signedOut` afterward.
2. **Busy-dialog keyboard focus:** disabled textareas were counted as focusable controls, allowing Tab to escape an otherwise disabled confirmation dialog. The focus query now excludes disabled inputs, textareas and selects. The regression test failed before the selector change and passes afterward.

Only `admin/src/auth/AuthProvider.jsx`, its test, `admin/src/components/Dialog.jsx`, its new test, and `admin/src/pages/Records.test.jsx` changed in application/test code during QA. The additional Records test verifies initial loading, disabled submission/close controls, and recovery from a failed management action. No dependencies were added.

## Test report

PASS means executed in this review. NOT RUN means the stated coverage was not executed; earlier phase results are not substituted for current execution.

| Test name | Expected result | Actual result | Result | Remaining problems |
| --- | --- | --- | --- | --- |
| Workspace lint | Mobile and admin lint succeed | Both passed in `npm run check`; affected admin lint passed again after fixes | PASS | None observed |
| Admin unit/component suite | Gate, services, counts, validation, pagination, confirmations and error recovery work | Final run: 14 tests across five files passed | PASS | Browser-specific behavior also needs browser tests |
| Logout race | Late profile callback cannot restore access during pending logout; subscription removed | Failed before fix; deferred-sign-out regression now passes | PASS | Database authorization remains the ultimate enforcement boundary |
| Busy-dialog keyboard | Tab stays inside when controls are disabled | Failed before fix; corrected focus selector passes regression | PASS | Screen-reader testing not performed |
| Loading/empty/error states | Loading does not show an empty result; failures are clear and retryable | Component tests passed, including rejected query, empty refresh, pending action and rejected action | PASS | No long-duration network outage soak test |
| Invalid inputs | Invalid login, complaint note and database filters rejected | Browser invalid-credential scenario, component empty-note check and SQL filter checks passed | PASS | Exhaustive input fuzzing not performed |
| Browser regression scenarios | Management flow, confirmations, filters/details, metadata denial, revocation and logout work | Four Chromium Playwright fixture scenarios passed; rerun after dialog fix also passed | PASS | Auth/RPC transport mocked in these four scenarios |
| Admin production build | Vite generates a production bundle | Build passed after application fixes | PASS | External production deployment not tested |
| Mobile regression tests | Existing mobile functionality remains valid | 106 tests in 32 suites passed | PASS | Automated component/service coverage does not replace device interaction |
| Android export | Current JavaScript bundles for Android | Expo export passed: 1,013 modules, Android Hermes bundle generated | PASS | This is not a Gradle APK build or emulator render test |
| Expo dependency compatibility | Installed versions match current Expo recommendations | Check failed: expo 58.0.26 expected ~58.1.0; expo-crypto 58.0.8 expected ~58.0.9; expo-dev-client 58.0.21 expected ~58.0.22; jest-expo 58.0.15 expected ~58.0.16 | FAIL | Coordinate these upgrades with mobile native-build validation; left unchanged to avoid unrelated SDK changes |
| Aggregate `npm run check` | All checks exit successfully | Lint, tests and admin build passed; command stopped at dependency compatibility check | FAIL | Android export was run separately and passed |
| SQL migrations and development seed | Fresh isolated database applies all migrations and validates relationships | Twelve migrations and ten SQL test files passed in PostgreSQL 18.7/PGlite; 322 assertions | PASS | Test Auth schema is a shim, not a complete hosted Auth implementation |
| RLS and restricted RPCs | Nonparticipants/nonadmins denied, suspended accounts denied, direct protected updates rejected | SQL authorization assertions passed; no RLS disabled | PASS | No new hosted RLS policy changes were made |
| Admin SQL authorization | Trusted provisioning, active admin gate, bounded projections, filters, cursor and audited changes work | All 31 administrator SQL assertions passed | PASS | Provisioning was tested locally; existing dedicated admin was not reprovisioned |
| Constraints and transaction safety | UUID/FK/NUMERIC/CHECK/UNIQUE safeguards and atomic operations hold | Existing backend/assignment/lifecycle/rating/complaint suites passed, including forced assignment rollback and duplicate-operation checks | PASS | PGlite suite uses one connection; independent simultaneous transaction/load testing was not rerun |
| Hosted non-admin denial | Customer, biker and anonymous clients cannot use admin RPCs, even with forged metadata | Live script passed, including refreshed JWTs with forged metadata; originals restored | PASS | None observed in tested operations |
| Hosted admin/counts | Active dedicated admin can sign in; six statistics match real authorized counts | Live SDK test passed; browser cards independently matched API counts | PASS | Counts reflect separate statements, not a transactional cross-request snapshot |
| Hosted account management | Controlled suspension blocks protected operations; reactivation restores original state | Customer and biker checks passed; original account statuses and biker availability restored | PASS | Suspension leaves existing ride statuses unchanged by design |
| Hosted complaints and audits | Only verification complaint reviewed/resolved; owner sees result and audit entries exist | Live creation, Pending search, Reviewing/Resolved actions and two review audit entries passed | PASS | One resolved verification complaint remains as authorized |
| Hosted search/details | Authorized account/status searches and ride detail access succeed | API and actual browser searches/details passed | PASS | Large production-scale search performance not benchmarked |
| Hosted logout | SDK access removed; browser reload stays signed out | API denied post-logout access; actual Chromium logout/reload passed | PASS | None observed |
| UI consistency | Blue/white/light-gray, system fonts, compact sidebar/tables/cards, no decorative effects | CSS reviewed and rendered Chromium complaint screenshot inspected | PASS | Narrow-device and assistive-technology manual review not performed |
| Dependencies/duplication | Dependencies have a clear purpose; common page/service logic reused | Three runtime dependencies; shared Records, Dialog and adminService paths reviewed; no unnecessary runtime package identified | PASS | Test tooling intentionally adds development dependencies |
| Secret/environment protection | No privileged credentials or test passwords in source/browser bundle; env files ignored | Pattern scan of 225 repository files found no privileged-key material; browser bundle checked against local test passwords; four private env files confirmed ignored | PASS | Pattern scanning is not a proof that every possible secret format is absent |
| Privileged browser-key guard | Browser build rejects secret/service-role key configuration | Build deliberately rejected a fake secret key with the intended configuration error | PASS | Public publishable/anon key is expected in the browser |
| Admin production dependency audit | No published vulnerability findings | npm audit for admin production reported zero | PASS | Advisory data can change |
| Full workspace dependency audit | No published vulnerability findings | 22 moderate findings; zero high or critical | FAIL | Existing Expo/Jest glob/minimatch dependency chains; no force-fix or SDK downgrade applied |
| Android Emulator interactions | Native layout, keyboard, navigation, session and suspension flows verified | ADB device list was empty; no emulator interaction tests executed | NOT RUN | Follow exact steps below |
| Live Maps and Realtime reconnect delivery | Real map rendering/API billing and live disconnect/reconnect events work | Six Maps proxy unit tests passed; live Google requests and hosted Realtime reconnect were not rerun | NOT RUN | Existing configuration was not reverified for these unrelated flows |
| Email confirmation delivery | Confirmation email delivered through normal provider flow | No new registration/confirmation delivery attempted during QA | NOT RUN | Prior phase recorded provider/address delivery failure; dedicated admin had explicitly approved owner confirmation |
| Other browsers/hosting/native build | Firefox/Safari, external hosting, fresh Android APK build verified | Not executed in this review | NOT RUN | Validate before claiming production/device readiness |

Initial sandbox networking prevented Expo/npm/hosted checks. They were rerun with authorized network/process access; the results above are the final executions. The compatibility failure and audit findings remained after retry and are not sandbox errors.

## Commands executed

From the repository root:

```powershell
npm.cmd run check
npm.cmd run test:admin
npm.cmd run lint --workspace=@rideshare/admin
npm.cmd run admin:build
npm.cmd run test:browser --workspace=@rideshare/admin
npm.cmd run check:dependencies
npm.cmd run export:android
npm.cmd run admin:test:live
npm.cmd run admin:test:browser:live
npm.cmd audit --workspace=@rideshare/admin --omit=dev --json
npm.cmd audit --json
git diff --check
```

The live browser test used the existing local admin server at port 5175 and ignored dedicated credentials. It performed actual login, count comparison, read-only searches/details and logout. The hosted API script performed only the previously authorized controlled test changes and restored account settings. No existing customer was deleted or promoted. No service-role credentials were retrieved or placed in browser configuration.

## Exact Android Studio Emulator manual regression instructions

These are instructions, **not executed emulator results**. Use the existing confirmed Customer/Biker test accounts privately. The admin application runs in a browser; the native emulator is for checking shared mobile regressions.

1. Open Android Studio → Device Manager. Start `Medium_Phone` (Google Play emulator), or create a Google Play x86_64 device if absent. Wait for the Android home screen. In PowerShell:

   ```powershell
   Set-Location 'D:\RideShare Pro\RideSharePro'
   $env:ANDROID_HOME='C:\Users\USER\AppData\Local\Android\Sdk'
   $env:ANDROID_USER_HOME='C:\Users\USER\.android'
   & "$env:ANDROID_HOME\platform-tools\adb.exe" devices
   ```

   Expect `emulator-5554 device`. Substitute the actual serial below if different.

2. The existing development APK can be reused because this QA changed no mobile/native code. If it is not installed:

   ```powershell
   & "$env:ANDROID_HOME\platform-tools\adb.exe" -s emulator-5554 install -r 'mobile\android\app\build\outputs\apk\debug\app-debug.apk'
   ```

   If that APK is unavailable, set Android Studio's bundled JDK as JAVA_HOME and run `npm.cmd run android` from the root to build/install. A fresh native build has not been verified in this review. Resolve the reported Expo compatibility warnings as a coordinated dependency maintenance change before relying on a new release build.

3. Start Metro in a separate PowerShell terminal, leaving it running:

   ```powershell
   Set-Location 'D:\RideShare Pro\RideSharePro\mobile'
   npx.cmd expo start --dev-client --localhost --port 8084
   ```

   In the first terminal:

   ```powershell
   & "$env:ANDROID_HOME\platform-tools\adb.exe" -s emulator-5554 reverse tcp:8084 tcp:8084
   & "$env:ANDROID_HOME\platform-tools\adb.exe" -s emulator-5554 shell am start -W -a android.intent.action.VIEW -d 'exp+rideshare-pro://expo-development-client/?url=http%3A%2F%2F127.0.0.1%3A8084' com.ridesharepro.app
   ```

4. At Login, submit an empty form, malformed email, and incorrect password. Expect inline validation or a clear credential error, with no protected navigation. Toggle Show/Hide. Open Registration, scroll to every field, focus the bottom field, and check that the Android keyboard does not cover inputs/buttons. Return to Login without creating an additional account.

5. Sign in as the controlled Customer. Expect Home/History/Profile. Open History → View Details for an existing completed/cancelled ride; check chronological order, labels, fare/status/date and persisted rating where present. Open Profile → Edit Profile and back without saving; open Complaints and check private history/status. Force-stop and reopen using the development link; expect session restoration. Do not post rides or ratings merely to test this admin change.

6. In a desktop browser, run `npm.cmd run admin:dev -- --port 5175 --strictPort` if the existing server is stopped, then visit `http://127.0.0.1:5175`. Try Customer and Biker credentials: both must be denied management access. Sign in with the dedicated admin privately. Check six dashboard counts and Customers/Bikers/Rides/Complaints, search and status filters. Search a nonexistent UUID for the empty state. Use Next/Previous when more than 25 matching records exist.

7. Search for the controlled customer's exact UUID under Customers. Open Suspend, then Close/Escape: status must stay Active. Open again and confirm. In the emulator return to foreground and refresh History or Complaints. Protected data/operations must be denied; profile status handling should show the account restriction. Reactivate only that test account in the browser, then sign in/refresh again. Restore its original status before proceeding.

8. Logout from the mobile Profile screen. Sign in as the controlled Biker. Check Home, My bids, History and Profile. Record its original availability. Suspend only that biker through the admin browser and verify it is taken offline and protected browsing/bidding fails. Reactivate it, sign in again if required, and restore its original availability. Never suspend an unrelated account or change an existing ride's status for this check.

9. For an authorized verification complaint only: open Review/Resolve, submit an empty or two-character administrator note (must fail), enter a valid note, and confirm. While saving, buttons must be disabled and keyboard Tab must remain in the dialog. Verify owner-visible status/response and Pending dashboard count after refresh. Resolution is permanent; use a test complaint, never an unrelated user's complaint.

10. In the emulator, briefly disable connectivity through Android Quick Settings. Refresh a list and expect an error/retry state; restore connectivity and retry. Do not submit writes while disconnected. Log out, force-stop/reopen the app and press Back: authenticated screens must not return. In the browser log out, reload and press Back: only Login should remain. Restore all controlled account settings and connectivity afterward.

## Remaining work and commit

The two confirmed admin defects are fixed. Final approval should acknowledge the failed compatibility/audit checks and the NOT RUN device/platform coverage above. No claim of a completely green root check or verified Android interaction is made.

Suggested Git commit: `fix(admin): prevent logout races and retain busy dialog focus`

Stop here until the next phase is approved. No commit was created automatically.
