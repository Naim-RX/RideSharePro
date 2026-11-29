# Ride history and biker ratings

Both customer and biker History tabs use `RideHistoryScreen` and the checked `list_ride_history` RPC. The database derives identity and active account role from Auth/profile state; callers cannot supply a participant ID. Only their completed/cancelled rides are returned. Pages contain at most 20 records, ordered newest-first by request creation timestamp and UUID, using both values as the cursor. The projection excludes customer IDs, contact details and account metadata.

Cards show pickup, destination, date/time in the device locale, agreed fare (expected fare when unassigned), status, rating state and View Details. The shared query corrects the old biker history's expected-fare display and removes customer offset-pagination drift. Returning from Ride details refreshes history, so a new rating immediately appears as Rated N/5. Loading, empty and error states remain available, with manual refresh and bounded Load more.

Completed customer Ride details contains a five-star selector, biker name, optional comment of at most 300 characters and Submit Rating. Stars use system-font symbols and 48px accessible radio touch targets. The app validates a selected integer score from 1 through 5; the RPC also validates the range/comment, locks the owned ride, verifies completion and derives both participant IDs. `UNIQUE(ride_id)` prevents duplicate/concurrent ratings. Existing foreign keys and relationship triggers ensure each rating matches the completed ride. Ratings cannot be edited or deleted by ordinary clients.

After saving, the form shows the persisted score/comment without another submit button. A duplicate or ambiguous network response instructs the user to refresh the saved rating before retrying. Only the owning active customer can fetch this form's context. Existing checked bid-comparison RPCs derive average/count directly from valid rating rows; no cached or invented rating is stored. RLS remains enabled on all application tables. Public RPC execution is revoked from anonymous callers and all SECURITY DEFINER functions pin an empty search path.

Files added: history/rating migration and SQL tests, `historyService`, shared history screen, `RatingForm`, service/form/history tests, and a live verification script. Existing history wrappers, RideCard and Ride details were updated. No dependencies, tracking, payments or rating-edit feature were added. Earlier uncommitted assignment/lifecycle work was preserved.

## Deployment and commands

After hosted deployment approval, from the repository root:

```powershell
npx supabase db push --remote --dry-run
npx supabase db push --remote --yes
npm test
npm run lint
npm run export:android
npm run history:test:live
```

Live tests read the ignored `mobile/.env` and `.env.auth-test` files, refuse to alter existing active rides, restore the biker snapshot, and retain only closed verification rides. Completed test rides and their ratings remain permanently in test-account history; this was included in deployment/test approval. No privileged credentials are needed in mobile code.

## Android Studio Emulator manual instructions

1. Start a Google Play Android emulator in Android Studio Device Manager. Install the development build with `npm run android` if needed. From `mobile`, run `npx expo start --dev-client` and open the development app.
2. Sign in as a customer with completed/cancelled rides. Open History. Verify newest-first ordering, local date/time, pickup/destination, status and fare. A completed ride with expected BDT 180 and agreed BDT 150 must show BDT 150.00. Tap View Details and verify the same ride. With more than 20 records, use Load more and verify no repeated/skipped rides. Test a new account's empty history and networking disabled during refresh.
3. For a fresh completed ride: post as customer, submit a bid as biker, select it as customer, then start/complete as the assigned biker. Customer: History → View Details. Cancelled/open/in-progress rides must have no rating form.
4. Scroll to Biker rating. Verify biker name and five stars. Submit without selecting a star; verify validation and no saved rating. Select four stars; verify four filled stars and the selected accessible radio state. Enter an optional short comment, dismiss the keyboard and press Submit Rating. Verify a success message and Your rating: 4/5 with the saved comment. Submit Rating must disappear.
5. Return to History; the ride must show Rated 4/5. Reopen and Refresh rating; verify the same persisted score and no submit action. Repeat on another fresh ride without a comment. In two customer sessions, submit concurrently on one unrated completed ride; only one rating may be stored, and the loser must refresh to the saved result.
6. Disable networking before submission. Restore it and Refresh rating before retrying, to check whether the first request saved. Confirm the form never creates duplicates. Comments are limited to 300 characters; scores outside 1–5 are rejected by the database (automated/RPC tests).
7. Sign in as the assigned biker. History must contain the completed ride, agreed fare and received score. View Details must show no customer-only rating submission controls. Another customer/biker must not see this ride in history or rate it via RPC.
8. For an average-rating check, use controlled completed rides rated 5 and 3 for the same biker. On that biker's bid on a subsequent customer ride, the derived average must be 4.00 with count 2 when there are no other ratings. Existing ratings contribute to the actual average.

## Verification report

Executed on 2026-11-29. The migration was applied to the linked RideShare Pro project after approval.

| Test | Expected result | Actual result | Status |
| --- | --- | --- | --- |
| Mobile automated suite | UI, services, navigation and earlier phases remain correct | 96 tests in 29 suites passed | PASS |
| PostgreSQL suite | Migrations, RLS, constraints and business rules pass | Ten migrations applied in isolated PostgreSQL 18.7; 260 assertions passed | PASS |
| Customer/biker history | Only participant terminal rides, chronological order, final fare and score | Restricted-role SQL tests and live reads for both accounts passed | PASS |
| Pagination | Pages limited to 20; deterministic next page including tied timestamps | SQL tested 25 terminal rides and tied timestamps; live cursor check and UI-service tests passed | PASS |
| Completed-ride rating | Owning customer can submit score/comment once | SQL and hosted completed-ride submission passed | PASS |
| Invalid ratings | Reject open rides, out-of-range/missing/fractional scores and long comment | SQL rejected 0, 6, null and 301-character comments; hosted also rejected fractional input | PASS |
| Duplicate/concurrent ratings | One rating per ride | Two simultaneous hosted submissions yielded one insert and one 23505; repeated insert also denied | PASS |
| Unauthorized access | Non-participants, bikers and anonymous callers cannot submit customer ratings; direct writes denied | SQL covered another customer; hosted biker/anonymous submissions and direct rating updates denied | PASS |
| Derived average/count | Only valid stored records contribute | SQL bid comparison returned average 4/count 2 for scores 5 and 3; hosted summary updated after insertion | PASS |
| New saved rating | Refresh and history display persisted score without another submit action | Automated form/history checks and customer Android return-to-history passed | PASS |
| Loading/empty/errors | Clear state and refresh/retry controls; no submission before context loads | Automated history/form tests passed | PASS |
| Android customer | Star validation, selection, keyboard/comment entry, submit and saved history | Emulator passed no-star validation, four-star/comment submission, saved form and Rated 4/5 history | PASS |
| Android biker | Received score visible, customer-only submission hidden | Emulator passed completed history, Rated 4/5 display, View Details, absent rating form and logout | PASS |
| Existing Maps proxy | Earlier request/route behavior preserved | Six automated tests passed | PASS |
| Lint/build/whitespace | Clean lint and Android JavaScript export | `npm run lint`, `npm run export:android` and `git diff --check` passed | PASS |
| Physical devices, iOS, release APK | Platform-specific behavior verified | Android development emulator and production JavaScript export used; these targets not executed | NOT RUN |

Test ratings and completed rides are intentionally retained, as approved; ordinary users have no rating deletion/edit capability. Both Android accounts were logged out and the biker's original availability/motorcycle settings were restored. No new dependencies or native permissions were added. Environment files remain ignored and credentials were not printed or written to source. No unresolved defect was found in the tested paths.

Suggested commit: `feat(rides): add paginated history and completed-ride ratings`.
