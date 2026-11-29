# Ride lifecycle

`20261128000100_ride_lifecycle.sql` adds a participant-only ride-details projection and replaces `transition_ride` with role-checked, row-locked transitions and safe retries. The existing assignment RPC remains the only customer path from open to assigned. No dependencies, payments or live tracking were added.

| Current status | Action | Authorized actor | Result |
| --- | --- | --- | --- |
| open | Select a valid bid | Owning customer | assigned |
| open | Cancel ride | Owning customer | cancelled |
| assigned | Cancel ride | Owning customer | cancelled |
| assigned | Start ride | Assigned biker | in_progress |
| in_progress | Complete ride | Assigned biker | completed |

Completed and cancelled rides are terminal. Customers cannot cancel after a ride starts; bikers cannot cancel, select bids, or skip directly from assigned to completed. The existing administrator cancellation override remains available through the restricted RPC for open, assigned and in-progress rides, with an audit entry. It is not exposed in customer/biker UI. No new administrator UI is included.

A repeated authorized action returns the same ride when it already has the requested status, preserving timestamps and producing no duplicate event or audit entry. A stale Start request after completion fails safely. The ride row lock serializes start/cancel and duplicate actions; concurrent start/cancel has one winner. Replays still require the active authorized participant. Direct table writes remain denied and RLS remains enabled. SECURITY DEFINER functions pin an empty search path and anonymous execution is revoked.

Database-generated `created_at`, `assigned_at`, `started_at`, `completed_at` and `cancelled_at` are displayed in device-local time. Only participant names, motorcycle model, location labels, fares and status timestamps are exposed by `get_ride_details`; phone, email, plate number and account metadata remain private. Bikers stay offline after completion/cancellation and choose when to return online.

The existing Assignment screen is now titled Ride details. It shows the customer and assigned biker, pickup, destination, agreed fare and status. Open requests show expected fare until a bid is selected. Customer Home → View bids → Ride details exposes pre-assignment cancellation; assigned rides open details directly. Both histories link to persisted ride details. Start, complete and cancel all require confirmation and block repeated button presses while processing. Errors permit retry of the same action; status is rechecked by the database. Success is shown before the screen refreshes.

Existing filtered bid/availability subscriptions refresh authoritative details on events, subscription/reconnect and foreground return; focus cleanup removes channels/listeners. The minimal ride event is updated on every status change, including in_progress/completed, without publishing private ride rows.

## Deployment and tests

From the repository root, after hosted deployment approval:

```powershell
npx supabase db push --remote --dry-run
npx supabase db push --remote --yes
npm test
npm run lint
npm run export:android
npm run lifecycle:test:live
```

The live script uses ignored `mobile/.env` and `mobile/.env.auth-test`, never logs credentials, refuses to change pre-existing active rides and restores the biker snapshot. Only created test rides are cancelled/completed for cleanup. Completed test records remain in history.

## Android Studio Emulator instructions

1. Start an Android Google Play emulator in Android Studio Device Manager. Install the development build using `npm run android` if needed, then in `mobile` run `npx expo start --dev-client`. Connect the emulator to Metro. For two-device observation, use separate customer/biker emulators.
2. Customer: post an open request. Open Home → View bids → Ride details. Verify pickup, destination, expected fare, Open status and creation time. Tap Cancel ride → Cancel; verify no change. Tap Cancel ride → Confirm; verify Cancelled, a cancellation timestamp, a success message and no further actions. History → Ride details must retain it after restarting.
3. Post a fresh request. Biker: go online, open it and submit a bid. Customer: select and confirm the bid. Both participants: open View assignment; verify names, pickup/destination, agreed fare, Assigned status and assignment timestamp. The biker must have Start ride; the customer must have Cancel ride. No customer Start or Complete controls should exist.
4. Biker: Start ride → Cancel must leave Assigned unchanged. Start ride → Confirm must show Ride started, In progress, a start timestamp and Complete ride. Customer must receive In progress automatically and lose the cancellation action.
5. Biker: Complete ride → Confirm must show Ride completed, Completed, a completion timestamp and no lifecycle actions. Customer must receive Completed. Navigate back; both histories must contain the ride, with matching fare and timestamps in Ride details. Restart and reopen to verify persistence. Availability remains offline until the biker explicitly returns online.
6. On another assigned verification ride, customer cancellation before start must succeed and reach the biker. On a separate ride, press customer Confirm cancellation and biker Confirm start simultaneously. Exactly one wins; the other shows an error and refreshes to the same authoritative status.
7. Disable networking before an action; verify a clear error and safe retry when connectivity returns. Rapidly press Confirm; verify one change and stable timestamp. Background/foreground and reconnect both devices; verify authoritative status returns. Check scrolling on a narrow emulator, Android Back and logout.

## Executed verification

Executed on 2026-11-28. The migration was applied to the linked RideShare Pro project after approval.

| Test | Expected | Actual | Result |
| --- | --- | --- | --- |
| Mobile automated suite | Existing features and lifecycle UI/services pass | 85 tests in 26 suites passed | PASS |
| Database suite | Migrations, relationships, RLS and business checks pass | Nine migrations applied in isolated PostgreSQL 18.7; 237 SQL assertions passed | PASS |
| Transition matrix | Every customer/biker current-state/target-state combination obeys the rules | 50 combinations tested, including valid transitions, terminal states, denied operations and safe replays | PASS |
| Unauthorized access | Other customers and anonymous callers cannot mutate or read rides; direct status writes denied | Restricted-role SQL checks passed; live customer start, biker cancellation, anonymous cancellation and direct writes rejected | PASS |
| Open and assigned cancellation | Owner can cancel before start, pending bids close, cancelled status persists | Live open cancellation, concurrent duplicate cancellation and assigned cancellation passed | PASS |
| Duplicate start/completion | Same authorized action returns the ride without replacing timestamps | Live concurrent duplicate starts/completions passed; repeated reads confirmed original timestamps | PASS |
| Start/cancel race | Exactly one action wins and the other is rejected | Live simultaneous requests produced one successful action and one 23514 rejection | PASS |
| Persistence | New reads and history retain status, participant details, fare and timestamps | Independent customer/biker RPC reads passed; completed ride appeared in Android biker history | PASS |
| Realtime | Both participants observe assigned, in_progress and completed through actual notifications | Live channels refetched all three statuses for both customer and biker | PASS |
| Android biker lifecycle | Confirmation Cancel leaves Assigned unchanged; confirmed Start and Complete show success | Emulator passed confirmation, start, completion, history and logout checks | PASS |
| Android customer cancellation | Dismissal makes no change; confirmation cancels the open request | Emulator passed both dialog paths, Cancelled display, success message and logout | PASS |
| Android customer Realtime | Ride details receives start/completion without manual refresh and removes cancellation after start | Emulator displayed In progress restrictions and Completed with the agreed fare and all status timestamps | PASS |
| Maps regression | Existing protected route service behavior preserved | Six automated proxy tests passed | PASS |
| Lint, whitespace and build export | No lint/diff errors; Android production JavaScript bundles | `npm run lint`, `git diff --check` and `npm run export:android` passed | PASS |
| Physical device, iOS and release APK | Platform-specific lifecycle behavior verified | Android development emulator and production JavaScript export were used; these targets were not run | NOT RUN |

The existing working-tree changes from assignment were preserved. No environment values or privileged credentials were added to source; both environment files remain Git-ignored. No new packages or native permissions were needed. Both emulator test accounts were logged out; verification-created rides were cancelled or completed, and the biker's original availability and motorcycle details were restored. Completed test records remain in history. No unresolved defect was found in the tested lifecycle paths.

Suggested commit: `feat(rides): implement secure ride lifecycle and status updates`.
