# Bheja Fry: Android app

Native Kotlin + Jetpack Compose (Material 3) shell for Bheja Fry. The games themselves are not reimplemented:
they run in a full-screen WebView that loads the backend's `play.html` and talks back through a
`BhejaAndroid` JavaScript interface (`close()`, `onFinished(json)`, `openPremium()`).

## Build

Requirements: JDK 17, Android SDK with `platforms;android-33` and `build-tools;33.0.2`.

```bash
cd android
./gradlew assembleDebug          # -> app/build/outputs/apk/debug/BhejaFry-v<version>-debug.apk
```

`local.properties` (git-ignored) holds `sdk.dir`; create it if missing:
`echo "sdk.dir=$HOME/Library/Android/sdk" > local.properties`

Toolchain: Gradle 8.2 wrapper, AGP 8.1.4, Kotlin 1.9.0, Compose compiler 1.5.1, Compose BOM 2023.06.01,
compileSdk/targetSdk 33, minSdk 24.

## Run against the local backend (emulator)

1. Start the backend on the host: `docker compose --profile app up -d` (port 9087).
2. Start an emulator and install: `./gradlew installDebug`
3. The debug build talks to `http://10.0.2.2:9087` (the emulator's alias for the host machine).
   Cleartext HTTP is allowed in debug only (`app/src/debug/res/xml/network_security_config.xml`);
   release builds are HTTPS-only.

On a physical device, either use `adb reverse tcp:9087 tcp:9087` and set the debug BASE_URL to
`http://localhost:9087`, or point it at your machine's LAN IP.

## Sign in with Google / phone (docs/AUTH_SSO.md)

- The auth screen reads `GET /api/auth/config`. "Continue with Google" only appears when it returns a
  `googleClientId`; "Continue with phone" when `phoneOtp` is true.
- **Google:** Play services `GoogleSignIn` (`play-services-auth` 20.7.0; Credential Manager needs compileSdk 34)
  with `requestIdToken(<web client id from config>)` → `POST /api/auth/google`. Needs an **Android OAuth client**
  in the same Google Cloud project with package `com.bhejafry.app` and this build's signing SHA-1, otherwise
  Google returns DEVELOPER_ERROR (10) and the app says the Google client isn't set up for this build yet.
  Debug SHA-1: `keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android -keypass android`.
- **Phone:** +91 number → `POST /api/auth/otp/request` → 6-digit code (SMS autofill hint, resend countdown,
  dev-mode code hint) → `POST /api/auth/otp/verify`; new numbers are asked for a name (`NAME_REQUIRED`).
- Profile shows the phone number and sign-in methods, and lets users edit their name (`PATCH /api/me`).

## Offline play (docs/OFFLINE.md)

- **Games ship in the APK.** The `copyWebAssets` Gradle task (runs before every build) syncs
  `../src/main/resources/static` into `app/src/main/assets/web/` (generated, git-ignored).
  The game WebView loads `https://appassets.androidplatform.net/play.html?game=<id>&android=1` through
  `WebViewAssetLoader` + `ui/play/WebAssets.kt` (correct MIME types; `.js` is `text/javascript` for ES modules).
- **The app is the play engine.** `data/PlayEngine.kt` answers the synchronous bridge calls
  (`startGame`, `finishGame`, `journalSave`, `journalList`) from the local cache and queues plays / journal entries.
- **Cache:** `data/CacheStore.kt`, one JSON file (`files/bf_cache.json`) with user, games, picks by date,
  playedByDate, stats, billing config, journal, outbox, journalOutbox. Every successful API read fills it;
  every screen renders from it, so the app works offline after one login.
- **Sync:** `data/SyncManager.kt` (one at a time, Mutex) on app start/resume, after each game and when
  connectivity returns: `POST /api/sync/plays`, `POST /api/journal` (with `clientId`), then refreshes
  `/me`, `/games`, `/daily`, `/daily/upcoming?days=7`, `/stats`, `/journal?kind=…`.
- Offline shows "Offline: showing your last synced data". A 401 from the server logs out; network failures never do.
  Login/register and Premium purchases need internet.
- Debug builds enable WebView remote debugging (`chrome://inspect`).

## Changing BASE_URL

`app/build.gradle.kts`, in `buildTypes`:

```kotlin
debug   { buildConfigField("String", "BASE_URL", "\"http://10.0.2.2:9087\"") }
release { buildConfigField("String", "BASE_URL", "\"https://bhejafry.example.com\"") }  // placeholder: set the real host
```

The REST API is called at `<BASE_URL>/api/...`, games at `<BASE_URL>/play.html?game=<id>&android=1#token=<jwt>`.

## Google Play subscriptions

The app reads plans from `GET /api/billing/config`; each plan's `googleProductId` is the Play product it buys.

1. In Play Console, create the app with package `com.bhejafry.app` and upload a signed build
   (an internal testing track is enough) so billing is enabled.
2. Monetize > Products > Subscriptions: create **`bheja_premium_monthly`** and **`bheja_premium_yearly`**,
   each with one active base plan (monthly / yearly auto-renewing) and prices.
3. Make sure the backend's billing config returns those ids as `plans[].googleProductId` and has
   Google verification enabled (`googleEnabled: true`, service-account credentials on the server).
4. Add your Google account as a license tester (Settings > License testing) and install the app from the
   testing track (or a build signed with the same key) to make test purchases.

Purchase flow: Play billing sheet -> `POST /api/billing/google/verify { productId, purchaseToken }` ->
on success the app acknowledges the purchase (if not already acknowledged) and refreshes the user.
Unverified purchases are left unacknowledged (Google refunds them after 3 days); pending and
previously un-acknowledged purchases are retried when the Premium screen opens.

On an emulator without the Play Store, the Premium screen shows "billing isn't available".
If the server runs with `devMode: true`, a **Dev: fake purchase** / **Dev: cancel** panel appears
that calls `/api/billing/dev/activate` and `/api/billing/dev/cancel`.

## Structure

```
app/src/main/java/com/bhejafry/app/
  BhejaApp.kt, AppContainer.kt      manual DI: OkHttp (auth header, 401 -> logout), Retrofit, repository, billing
  MainActivity.kt
  data/        Models, ApiService (Retrofit), Repository, Session (auth state), TokenStore (EncryptedSharedPreferences), SettingsStore
  billing/     BillingManager (Play Billing 6, subscriptions)
  ui/theme/    colours (tokens.css), typography, shapes, light/dark
  ui/components/  Category (colours/icons), shared widgets, OnResume
  ui/nav/      root NavHost + bottom-nav scaffold
  ui/onboarding/ splash + 3-page intro
  ui/auth/     login/register, goal picker (+ ADHD-friendly Focus mode)
  ui/home/     greeting, streak, Bheja Score, today's thali + progress ring, coach insight, Mind Kitchen
  ui/games/    library with category filter chips, locks -> Premium
  ui/stats/    Bheja Map (6-axis radar), category bars, 30-day line chart, insights, per-game list
  ui/premium/  plans, Play Billing, dev-mode buttons
  ui/profile/  plan, goals, ADHD mode, sound, wellbeing note, log out
  ui/play/     WebView game host + BhejaAndroid bridge
```

The "Game sounds" setting is mirrored into the WebView's `localStorage.bf_muted` before the game page's scripts run.
