# RideShare Pro

A JavaScript React Native application using Expo SDK 58, Supabase Auth, and a versioned PostgreSQL backend. Customer and biker authentication is connected. Customers can preview Google Maps routes using authenticated Places (New) and Routes requests through Supabase Edge Functions.

## Install and run

Use Node.js 22.22.2+ within 22.x, 24.15+ within 24.x, or 26+, and npm. From the repository root:

```sh
npm ci
npm run android
```

Configure the environment and [Google Maps prerequisites](docs/google-maps.md), then start a virtual device in Android Studio **Tools > Device Manager**. `npm run android` builds and installs the custom development client and starts Metro. For subsequent JavaScript sessions, use `npm start`. A development build is required to verify your own restricted Maps SDK key; Expo Go does not establish that the key works.

Dependencies and the installation lockfile are managed from the root npm workspace. Do not create a second lockfile in `mobile/`.

## Structure

```text
mobile/
  App.js
  app.config.js
  index.js
  src/
    screens/auth/
    screens/account/
    components/
    navigation/
    hooks/
    services/
    context/
    theme/
    utils/
admin/                  # Separate React/Vite administrator application
supabase/migrations/    # Schema, RLS, and restricted business RPCs
supabase/functions/     # Reserved
supabase/tests/         # SQL authorization/constraint tests
scripts/                # Database tests and connectivity probe
docs/
```

`mobile/src/theme/index.js` defines colors, system typography, spacing, borders, and dimensions. `AuthProvider` restores sessions and verifies the server profile before `RootNavigator` opens a role-specific account screen. Login/Registration retain the simple UI foundation. Details: [authentication](docs/authentication.md) and [UI components](docs/ui-foundation.md).

## Checks

```sh
npm run lint
npm test
npm run check:dependencies
npm run export:android
npm run db:test
npm run db:connectivity
npm run auth:settings
```

`npm test` runs mobile tests, isolated PostgreSQL tests, and Google proxy unit tests. `npm run check` runs lint, those tests, Expo compatibility, and Android export. Live connectivity and `maps:test:live` are separate because they require hosted credentials/configuration and may incur Google charges. Android export validates bundling rather than an APK build.

Start with [authentication and Dashboard configuration](docs/authentication.md) and [authentication verification](docs/authentication-verification.md). [Supabase setup](docs/supabase-setup.md) and [database relationships/RLS](docs/database.md) describe prerequisites. Earlier UI/backend verification reports are historical milestone records.

## Environment and Git

`mobile/.env.example` and `admin/.env.example` contain public placeholders. Mobile account access requires the Project URL and publishable key in ignored `mobile/.env`. Missing configuration shows a controlled access error. Never put secret/service-role keys or passwords in public Expo environment variables. Mobile test credentials belong in ignored `mobile/.env.auth-test`; administrator test credentials use ignored `admin/.env.admin-test`. Dependencies, build output, logs, and signing keys are ignored; no commit is created automatically.

## Scope

The administrator web app provides secure login, dashboard counts, customer/biker suspension, ride search/details and private complaint review/resolution. Run `npm run admin:dev`; see [setup, trusted provisioning and verification](docs/admin-web.md).

Customers and bikers can edit their name/mobile, submit private categorized complaints related to their own rides, and view complaint status. Role, UID, account status and administrator-managed complaint statuses stay protected. See [profiles and complaints](docs/profiles-complaints.md).

Customer and biker history includes date/time, final fare, status and details with cursor pagination. Customers can rate their own completed rides once using a five-star selector and optional comment. See [history and ratings](docs/history-ratings.md) for verification and Android test steps.

Registration sends email/password to Supabase Auth, with mobile/name/gender/Customer-or-Biker metadata initialized by trusted database logic. Profile role and account status—not editable metadata—control navigation. Session tokens persist in app-private, unencrypted AsyncStorage; passwords are not saved by application code. Mobile numbers do not enable SMS authentication.

Customers can book rides, compare incoming bids and confirm an atomic biker assignment at the displayed fare. Both participants can view ride details, agreed fare, status and timestamps. Customers may cancel before start; assigned bikers can start and complete rides. Bikers can manage availability, browse authorized requests, preview routes, submit fares and view their bid status. See [customer posting](docs/customer-posting.md), [biker dashboard](docs/biker-dashboard.md), [fare bidding](docs/fare-bidding.md), [assignment](docs/ride-assignment.md), [ride lifecycle](docs/ride-lifecycle.md), and [Google Maps setup](docs/google-maps.md). Administrator management is available in the separate React/Vite admin app.

## Standalone Android APK

The Android release identity is **RideShare Pro**, package **`com.ridesharepro.app`**, version **1.0.1**, version code **2**. The preview APK includes ARM64 and x86_64 libraries, supports Android 7/API 24 and newer, and targets API 36. It embeds its JavaScript bundle and runs without Expo Go or Metro. Internet access is still required for Supabase and Google APIs. No Google Play submission is configured or performed.

### Local Windows build

Install the Android SDK/NDK and Android Studio's bundled JDK. This workspace uses the SDK at `%LOCALAPPDATA%/Android/Sdk` and the JDK at `C:/Program Files/Android/Android Studio/jbr`; set `ANDROID_HOME` and `JAVA_HOME` if installed elsewhere. Configure only these client values in ignored `mobile/.env` (or override them in ignored `mobile/.env.production`):

- `EXPO_PUBLIC_SUPABASE_URL`: the existing hosted project's HTTPS origin.
- `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: publishable client key, never a service-role or secret key.
- `GOOGLE_MAPS_ANDROID_API_KEY`: Android-restricted Maps SDK key. Places/Routes server credentials remain in Supabase Edge Function secrets.

From the repository root:

```powershell
npm.cmd ci
npm.cmd run release:signing
npm.cmd run release:test
npm.cmd run release:apk
npm.cmd run release:verify
```

`release:signing` creates a signing identity only when none exists; subsequent builds reuse it. The build script generates Android configuration without deleting the native build cache, applies local release signing through environment variables, and runs Gradle `:app:assembleRelease` for `arm64-v8a,x86_64`. No passwords appear in command arguments. Windows uses this Gradle path rather than `eas build --local`, which Expo does not support on Windows.

Output: **`artifacts/android/RideSharePro-1.0.1-preview.apk`**, plus public certificate/hash metadata in `release.json` and APK verification results in `verification.json`. These generated files are ignored by Git. `release:verify` uses Android build tools and the installed Hermes compiler to inspect the actual APK, including decoded string constants, the embedded bundle, certificate, application identity, permissions, HTTPS/backup configuration, and private credential patterns. A generic SDK key-prefix string is not treated as an actual credential.

Keep **`mobile/credentials.json`** and **`mobile/.release/rideshare-release.jks`** together in a secure private backup. Never commit, distribute, or paste them into chat. Restore both before building on another computer so APK updates retain the same certificate. The app icon and splash PNGs are committed; the Windows-only source generator is `scripts/release/generate-brand-assets.ps1` and the vector mark is `mobile/assets/brand-mark.svg`.

### Google Maps release certificate

The Android key must allow package `com.ridesharepro.app` with this release SHA-1:

```text
96:3C:68:A0:FB:67:93:04:DA:80:CF:28:00:C3:58:FF:E6:B5:2F:B4
```

In Google Cloud Console → APIs & Services → Credentials, use **Android applications** restrictions with that package/SHA-1 pair and **Maps SDK for Android** as the only API restriction. Keep the separate debug pair if development builds still need maps. `npm.cmd run release:signing` prints the current certificate fingerprints for comparison; after restoring credentials, confirm these still match. The release certificate differs from the development certificate. See [Google's Android key instructions](https://developers.google.com/maps/documentation/android-sdk/get-api-key) and the existing [Maps setup guide](docs/google-maps.md).

### EAS cloud preview alternative

`mobile/eas.json` contains an internally distributed, non-development APK profile with local signing credentials. Its resolved Android profile has been validated using the installed EAS CLI schema. The generated Android directory is ignored; cloud builds regenerate it and use the same local keystore through EAS's credentials handling.

```powershell
Set-Location mobile
npx.cmd eas-cli@latest login
npx.cmd eas-cli@latest init
```

Create/link the Expo project for this repository, not an unrelated previous project. If the CLI cannot edit the dynamic app config automatically, add its returned project UUID as `expo.extra.eas.projectId` in `app.config.js`, retaining the existing extra fields. In the Expo project's environment-variable settings, create the same three client values listed above under the **preview** environment. Publishable values may be plaintext; the Android key can use sensitive visibility, but it is still public inside an APK. Do not add service-role, signing-password or Google server keys to public app configuration.

Then, from `mobile`:

```powershell
npx.cmd eas-cli@latest build --platform android --profile preview
```

Do not use `--auto-submit`. This cloud command requires the owner's Expo login/project configuration; no cloud build was executed during local release preparation. The APK generated and tested here came from Gradle. See [Expo APK profiles](https://docs.expo.dev/build-reference/apk/), [local credentials](https://docs.expo.dev/app-signing/local-credentials/), and [local release builds](https://docs.expo.dev/guides/local-app-production/).

### Install and test on a physical device

Enable Developer options → USB debugging, connect a data-capable USB cable, and accept the computer's authorization prompt. In PowerShell at the repository root:

```powershell
$adb = "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe"
$env:ANDROID_USER_HOME = "$env:USERPROFILE\.android"
& $adb devices
& $adb -s 'DEVICE_SERIAL' install -r '.\artifacts\android\RideSharePro-1.0.1-preview.apk'
& $adb -s 'DEVICE_SERIAL' shell am start -n com.ridesharepro.app/.MainActivity
```

Replace `DEVICE_SERIAL` with the actual authorized phone serial. Alternatively, copy the APK to the phone, open it from Files, and allow installation from that source when Android asks. Expo Go is not required. If an older debug installation has the same package but a different certificate, Android will reject the update; preserve any needed local drafts before uninstalling that debug app and installing this APK. Uninstallation clears local app data, while hosted Supabase ride history remains.

Close Metro terminals and launch the installed app from its icon. With controlled confirmed Customer/Biker accounts, test customer login and restart/session persistence, pickup/destination search, map markers/polyline and route estimate, posting confirmation, biker online availability and bidding, customer selection, biker start/completion, completed history, and logout/restart. Use only owned verification rides. Registration still follows the existing email-confirmation configuration; phone numbers remain profile information, not SMS authentication.

Physical-device verification is **NOT RUN** for this release because no phone was available. It must be completed before claiming physical-device readiness. The Windows build emits upstream CMake/Gradle deprecation warnings; those warnings are not a successful physical test. Existing dependency audit/compatibility maintenance findings remain outside this APK packaging change. The release-only Room startup failure found during verification was addressed with a targeted generated-database keep rule, retained by the config plugin rather than a manual edit to ignored native files.

### Previous release verification results — 1 December 2026 (v1.0.0)

| Test | Expected result | Actual result | Status |
| --- | --- | --- | --- |
| Local signed release build | Standalone APK generated | Gradle build successful; final incremental build took 57 seconds | PASS |
| Configuration tests | Release safeguards and APK profile accepted | 4 tests passed | PASS |
| Mobile regression tests | Existing automated tests remain green | 108 tests across 33 suites passed during release preparation | PASS |
| Mobile and admin lint | No lint errors | Both workspace lint commands completed successfully | PASS |
| APK inspection | Correct identity, release signature, embedded bundle and restricted permissions | Version 1.0.0; non-debuggable; backup and cleartext disabled; only network permissions plus the app's internal receiver permission | PASS |
| Private credential inspection | No privileged credentials or private build files in APK | No private credential findings; signing files remain ignored | PASS |
| Hosted connectivity | Supabase reachable; anonymous application-table access denied | Health check and denial checks for eight tables passed | PASS |
| Standalone authentication | Customer/biker sign-in; persistent sessions and logout | Both roles tested; customer session survived restart; logout survived restart | PASS |
| Google Maps and routes | Release key renders map and route | Live Places search, markers, polyline and motorcycle route estimate rendered on release emulator | PASS |
| Ride flow | Post, bid, assign, start and complete persist correctly | Customer posted BDT 180; biker bid BDT 185; selected fare and completed status verified in hosted records | PASS |
| Completed history | Customer sees completed ride | BDT 185 ride appeared in customer history | PASS |
| Development-server independence | Installed APK works with Metro stopped | Cold launch and standalone flow succeeded; Metro ports 8084 and 8086 stopped | PASS |
| Physical Android installation and full flow | Works on a real phone | No physical device available | NOT RUN |
| EAS cloud build | Owner-linked cloud build completes | Expo account not logged in; local Gradle APK was built instead | NOT RUN |
| Fresh registration and confirmation delivery | New account confirms by email | Existing confirmed accounts used for release testing | NOT RUN |

The previous v1.0.0 APK was 45,513,107 bytes. SHA-256: `1d98c902d40a01f7c0c572665aec43f1ef562eb47737a1fdf11b81fd8461fd34`. Rebuilding after the final build-script adjustment produced the same hash as the installed, tested APK. The completed verification ride remains in the controlled accounts' history; the test biker's original availability and motorcycle details were restored. No pre-existing active ride was found in those accounts, so no earlier ride was changed.

An attempted repeat sign-in check expected the Login screen while the customer session had already restored to Home; inspecting the actual state resolved that test precondition, and the subsequent history/logout/restart check passed. The initial release-only startup defect described above was fixed and the corrected APK passed cold launch and the full ride flow. No unresolved release test failure is being treated as a pass.

### Updated preview APK — 2 December 2026 (v1.0.1)

The updated preview package is `artifacts/android/RideSharePro-1.0.1-preview.apk` (version code 2, ARM64 and x86_64). It was signed with the existing release identity, is non-debuggable, contains the standalone JavaScript bundle, and passed the package/signature/permission/private-credential verification. Size: 45,540,659 bytes. SHA-256: `50f307a60ee1716699134535023d0ddf68a4cc2a48b9ad8a2472da58ea055dd5`. Release safeguards: 4 tests passed. Physical-device installation was not run for this update.
