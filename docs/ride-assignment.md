# Biker selection and assignment

The customer opens Incoming bids on an owned open ride, chooses Select biker, and confirms the displayed name and exact fare. Cancellation makes no request. While a request is pending the dialog cannot submit again or close. A failed network response can be retried using the same bid and fare. A changed fare requires cancelling and refreshing before confirmation.

Migration `20261127000100_ride_assignment.sql` adds `assign_ride(ride UUID, bid UUID, expected amount NUMERIC)`. It derives the customer identity from Auth, locks the owned ride then the bid and biker account, verifies availability and the confirmed amount, and updates all assignment fields, bid decisions and availability in one transaction. The ride lock serializes competing selections; the biker account lock and existing unique active-biker constraint protect against assignment to two rides. A retry of the same assigned bid returns the same ride. A different selection cannot replace an assignment. Legacy `accept_bid` delegates to the same transaction implementation.

Only authenticated callers may execute the public RPC; active customer checks run inside the transaction. Private implementation execution is revoked from client roles. All SECURITY DEFINER functions pin an empty search path. Existing direct table-write restrictions and RLS remain enabled. Assignment summaries are available only to the owning customer and assigned biker, excluding phone, email, plate and customer identity. The new Realtime event policy lets the assigned biker receive its own ride updates after being taken offline. Bid, availability and account subscriptions refresh authoritative RPC data, including after reconnecting; focus cleanup removes subscriptions.

No dependencies, payments, GPS tracking, or ride start/completion UI were added.

## Deployment and execution

After approval, from the repository root:

```powershell
npx supabase db push --remote --dry-run
npx supabase db push --remote --yes
npm run assignment:test:live
```

The live script reads ignored `mobile/.env` and `.env.auth-test` files, never logs credentials, requires no pre-existing active customer ride, cancels only its created ride and restores the biker settings. It checks concurrent identical selections and actual Realtime events. Two distinct competing bids, unauthorized customers and forced rollback are additionally covered by isolated seeded PostgreSQL tests; a true two-bid hosted race requires two available test bikers.

## Android Studio Emulator manual verification

1. Start a Google Play Android emulator from Android Studio Device Manager. Install the existing development build, or run `npm run android` from the root with Android SDK/JDK configured. In `mobile`, run `npx expo start --dev-client`; connect the emulator to Metro. Use two emulators for customer/biker observations.
2. Sign in as a customer, post an open ride, then sign in as an active biker on the other emulator. Add motorcycle details and go online. Open that request and submit a positive fare, for example BDT 150.
3. Customer: Home → View bids → Select biker. Verify name and BDT 150.00 in the confirmation dialog. Press Cancel; verify the ride remains open and the bid pending.
4. Open the dialog again and Confirm assignment. Quickly press twice; verify one assignment, one accepted bid, agreed fare BDT 150.00, assigned status and the selected biker name. Restart the app; Home → View assignment must show the persisted assignment.
5. Biker: verify the ride disappears from open requests, availability becomes offline, and Home displays the assignment with the same fare. My bids shows Accepted and View assignment. Availability cannot be turned on while assigned.
6. With a second available biker's competing bid, verify it becomes Rejected. In two customer sessions, confirm different bids simultaneously; only one wins, and the other session must refresh to the same assigned biker.
7. Disable networking before confirming; verify a clear retry error, restore networking and retry the same selection. Disconnect/reconnect a second session and verify authoritative assignment state returns. Check Android Back during submission, narrow layout and scrolling.
8. On a separate verification ride, change the biker's bid after the customer opens confirmation. Confirming the old amount must fail; cancel and refresh to see the new fare.

## Verification results

Executed on 2026-11-27. The migration was deployed to the linked RideShare Pro project after approval. No privileged client credentials or new dependencies were added; both local environment files remain Git-ignored.

| Test | Expected | Actual | Result |
| --- | --- | --- | --- |
| Mobile automated suite | UI, navigation and service regressions pass | 72 tests, 24 suites passed | PASS |
| PostgreSQL migration and authorization suite | All migrations and role/constraint checks pass | Eight migrations applied in isolated PostgreSQL 18.7; 182 SQL assertions passed | PASS |
| Google proxy regression | Existing request validation and routing behavior preserved | Six tests passed | PASS |
| Lint and whitespace | No lint errors or invalid diff whitespace | `npm run lint` and `git diff --check` passed | PASS |
| Android production JavaScript export | Bundle all application screens | `npm run export:android` completed | PASS |
| Successful assignment | One selected biker, accepted bid, agreed fare, assigned timestamp; competitors rejected | SQL checks passed; hosted assignment stored BDT 150 and selected bidder | PASS |
| Duplicate and simultaneous requests | Retrying the same selection returns the same assignment | Two simultaneous hosted RPCs returned the same ride; one persisted assignment | PASS |
| Invalid, unrelated and ineligible bids | No assignment or partial changes | SQL denied missing/wrong-ride/withdrawn bids, offline/suspended bikers; hosted rejected missing bid and stale fare | PASS |
| Unauthorized operations | Owner/customer role enforced; direct fields protected | SQL denied another customer, biker and anonymous callers; hosted denied biker/anonymous RPC and direct agreed-fare write | PASS |
| Transaction rollback | Forced late failure restores ride and bids | SQL trigger failure left ride open, bids pending, biker online and open event projection unchanged | PASS |
| Competing selection after assignment | Different bid cannot replace winner | Two-bid SQL fixture rejected the competing selection | PASS |
| Realtime assignment notifications | Customer sees acceptance and assigned offline biker receives its ride event | Actual customer accepted-bid event and biker closed-availability event received | PASS |
| Live bidding regression | Existing bid creation, revisions, reconnect and closure remain safe | Existing `npm run bids:test:live` passed, including bid/closure races | PASS |
| Android customer flow | Confirm exact fare; cancellation leaves bid pending; successful assignment renders | Emulator confirmed cancel and confirm, assigned biker/status/BDT 150.00, Back and logout | PASS |
| Android biker flow | Assignment survives a new login; availability disabled; own offer accepted | Emulator rendered assignment and agreed fare after biker login; availability disabled; Accepted bid visible | PASS |
| True concurrent selections of two different eligible bikers on hosted database | Exactly one distinct bid wins | Only one controlled biker test account available; sequential two-bid rejection checked in SQL | NOT RUN |
| Physical device, iOS and Android release APK | Platform-specific behavior verified | Outside this Android emulator verification | NOT RUN |

The first live test attempt missed the customer event when assignment immediately followed channel join. The final test synchronizes on a real pending-bid update before assignment and passed both participant event checks. Application subscriptions also refresh authoritative data on subscription/reconnect and expose manual refresh. The Android harness required refreshing Home after externally preparing the fixture and correcting its expected profile label; the final feature checks used the actual screens. Verification-created rides were cancelled and the original biker settings restored after testing.
