# Bheja Fry 🔥🧠

![Bheja Fry: Thoda bheja lagao.](docs/brand/banner.png)

*Fry your bheja, the healthy way.* Short daily brain games for focus, memory, math, English and executive skills, plus **Mind Kitchen**, a set of calm CBT-style wellbeing tools, and **Brain Exercises**, 30-second hand-coordination drills done away from the screen. Web app + Android app.

> Bheja Fry is for practice and wellbeing, not a medical treatment. Brain-training research mostly shows gains on the trained tasks, so don't market it as treating ADHD or any condition.

## Features

| | Free | Premium |
|---|---|---|
| Daily games | 3 picks a day ("today's thali"), each from a different category, weighted to your goals | All 30 games, unlimited |
| Mind Kitchen (thought record, breathing, grounding, focus sprint, thinking traps) | ✅ always | ✅ |
| Brain Exercises (finger taps, fist and point, thumb and point, index and pinky, nose and ear) | ✅ always | ✅ |
| Bheja Map (6-skill radar), tiers, coach insights | ✅ | ✅ |
| Android offline play (after one login) | ✅ | ✅ |

- **30 games in 6 categories:** Focus · Memory · Math · Language · Executive · Mind Kitchen
- **Brain Exercises tab:** 5 guided hand-coordination drills (30 seconds, follow the beat). Not a competition: no score, no levels, not in the daily picks or the Bheja Score.
- **6 skills (radar):** Attention · Working Memory · Processing Speed · Mental Flexibility · Planning & Problem Solving · Verbal
- **Adaptive difficulty:** each game has a level from 1 to 10. Accuracy of 85% or more moves you up a level; below 60% moves you down.
- **ADHD-friendly Focus mode:** picks weighted toward attention, working memory and executive games, with short sprints and instant feedback.
- **Streak freeze:** one missed day per Monday–Sunday week never breaks your streak. Frozen days show as ❄️ and don't add to the count.
- **Reminders (Android):** "Today's thali is ready" at your chosen time, an evening streak nudge, and a Sunday-evening weekly report, all with quiet hours. They are local notifications, so no Firebase is needed and they work offline. Settings sync with the web app's Profile page. The web app has no background push, since that needs HTTPS hosting.
- **Weekly report:** a Monday–Sunday summary of minutes trained, days trained, skill changes, best game, personal bests and streak, plus a shareable 1080×1350 card (web: share or download; Android: share sheet). It is ready every Sunday.
- **Daily puzzle:** one game a day that's the same for everyone (same content, level 5), free for all, with a leaderboard (top 10, your rank and "you beat X%") and a share button. Only the first try is ranked; replays are practice.
- **Spaced repetition (English games):** proverbs, sentences and synonyms you miss come back the next day, then after 3, 7 and 16 days until mastered. Home shows what's due to revise; works offline on Android.
- **Bheja Score (0–1000):** the mean of your best 3 of the last 10 plays per game, averaged per category. Tiers: Kaccha → Tadka → Crispy → Masaledar → Bheja Master.

## Admin panel

Open **Admin** in the top bar (or Profile → Admin panel on phones) at `#/admin`. Visible only to admins: anyone whose email is in `ADMIN_EMAILS`, or users with `role = 'ADMIN'`. The API (`/api/admin/**`) enforces it too (403 `ADMIN_ONLY`).

- **Actions (in a user's details):** give Premium for 7/30/90/365 days (stored as an `ADMIN` subscription, so it stacks with paid Premium), revoke granted Premium (paid plans are untouched), and disable or enable an account. Disabling signs the user out everywhere at once and blocks sign-in; their data is kept. Admins can't be disabled from here.
- **Export CSV:** all users (or the current search) with sign-in methods, dates, games, plan and status. Cells that look like formulas are escaped.
- **Log:** every Premium grant or revoke, disable or enable, and export, with who did it and when.
- **Users:** search by name, email or phone; sort by newest, last login, last active, most games or name. Shows sign-in methods, joined, last login, last active, games and plan. Click a user for details: score, streak, game progress, recent plays, subscriptions.
- **Stats:** registered and new users, daily/weekly/monthly active, players, premium and conversion, games played, plays per player, sign-in methods, goals, ADHD mode.
- **Analysis (7/30/90 days):** sign-ups, daily players and games per day; funnel (registered → goals → first game → came back → premium); day-1 and day-7 retention; plays by hour; per-game popularity, score, accuracy, level and time.

Last login is recorded on every sign-in (email, Google, phone), and last active at most every 5 minutes on any signed-in request. Both were added on 28 Nov 2026, so older accounts show "never" until they sign in again.

## Tech stack

| Layer | Tech |
|---|---|
| Backend | Groovy 4, Spring Boot 3.3 (Web, Security, Data JPA, Validation, Actuator), Java 17, Gradle 8.13 |
| Database | MariaDB 11.4, Flyway migrations (H2 in MariaDB mode for tests) |
| Auth | Stateless JWT (jjwt 0.12), BCrypt passwords, login throttling |
| Payments | Stripe Checkout (web), Google Play Billing verification via the Android Publisher API (Android), dev "fake purchase" mode |
| Web UI | Plain HTML/CSS/ES modules, no build step; SVG charts; Baloo 2 + Inter fonts |
| Games | 30 ES-module games run by one shared host page (`play.html`) and a small game kit (keypad, keyboard, sounds, seeded RNG) |
| Android | Kotlin 1.9, Jetpack Compose (Material 3), Navigation, Retrofit + OkHttp + kotlinx.serialization, EncryptedSharedPreferences, Play Billing 6, WebView + WebViewAssetLoader (bundled games, offline) |
| Ops | Docker + Docker Compose (multi-stage build, non-root runtime user) |
| QA | JUnit/Spring MockMvc tests, a 126-check API suite (`qa/api_qa.py`), a browser smoke test of every game |

## Ports

| Port (host → container) | Service | Notes |
|---|---|---|
| **9087 → 8096** | Bheja Fry app (`bhejafry-app-1`) | Web UI, game pages, REST API (`/api`), health (`/actuator/health`) |
| **3310 → 3306** | MariaDB (`bhejafry-mariadb-1`) | DB `bhejafry`, user `bhejafry` |
| 10.0.2.2:9087 | Android emulator → host | Default debug `BASE_URL` |
| `<your-mac-ip>`:9087 | Phone on the same Wi-Fi → host | Build with `-PbhejaBaseUrl=http://<ip>:9087` |
| 8096 | `./gradlew bootRun` (dev, no Docker) | Same app, run straight from Gradle |

## Architecture

```mermaid
flowchart LR
    subgraph Clients
        W["Web browser<br/>index.html (SPA)<br/>play.html + games/*.js"]
        A["Android app<br/>Kotlin + Compose"]
        AW["WebView<br/>bundled play.html + games<br/>(offline)"]
        AC[("Local cache + outbox<br/>levels, picks, stats, journal")]
        A --> AW
        AW <-- "JS bridge<br/>startGame / finishGame<br/>journalSave / journalList" --> A
        A <--> AC
    end

    subgraph Docker["Docker Compose"]
        subgraph App["bhejafry-app :9087 (Spring Boot)"]
            SEC["JWT filter<br/>+ login throttle"]
            API["REST controllers<br/>auth · me · games · daily · play<br/>sync · stats · journal · billing"]
            SVC["Services<br/>DailyService (picks) · PlayService (levels, sync)<br/>StatsService (Bheja Map) · BillingService · JournalService"]
            CAT["GameCatalog<br/>30 games, skills, score scales"]
            STATIC["Static files<br/>web app + games"]
            SEC --> API --> SVC --> CAT
        end
        DB[("MariaDB :3310<br/>users · game_progress · play_sessions<br/>daily_picks · subscriptions · journal_entries")]
        SVC <--> DB
    end

    W -- "HTTPS JSON + JWT" --> SEC
    W -- "GET pages, games" --> STATIC
    A -- "REST + JWT (when online)<br/>sync/plays, daily/upcoming" --> SEC
    SVC -- "Checkout + webhooks" --> STRIPE["Stripe"]
    SVC -- "verify + acknowledge purchases" --> GP["Google Play<br/>Android Publisher API"]
```

**Request flow, one game:** the client asks to start (`POST /api/play/{id}/start`). The server checks the game is unlocked (today's pick, premium or Mind Kitchen) and returns a session with your level and a random seed. The game runs entirely in the browser or WebView. On finish (`POST /api/play/sessions/{id}/finish`) the server clamps the score, moves your level up or down, and updates your best, streak and Bheja Score.

**Offline (Android):** games are bundled in the APK. The app starts and finishes games against its local cache, queues finished plays in an outbox, and uploads them to `POST /api/sync/plays` when online (idempotent, oldest first). Details: [docs/OFFLINE.md](docs/OFFLINE.md).

## Run locally

```bash
cp .env.example .env                       # then set JWT_SECRET (openssl rand -base64 48)
docker compose --profile app up -d --build # app on http://localhost:9087, MariaDB on 3310
```

Development with live reload of HTML/CSS/JS:

```bash
docker compose up -d mariadb
./gradlew bootRun                          # http://localhost:8096
```

Tests: `./gradlew test` · API QA: `python3 qa/api_qa.py` · Try a game without logging in: http://localhost:9087/play.html?game=number-rush&dev=1&level=5

Android: see [android/README.md](android/README.md).

## Configuration (env vars)

| Var | Default | Notes |
|---|---|---|
| `DB_URL` / `DB_USER` / `DB_PASSWORD` | local compose DB | |
| `JWT_SECRET` | random per start | **Set it (32+ chars)** or every restart logs everyone out |
| `APP_ZONE` | `Asia/Kolkata` | day boundary for picks and streaks |
| `APP_BASE_URL` | `http://localhost:9087` | used for Stripe redirect URLs |
| `BILLING_DEV_MODE` | `true` | fake-purchase buttons and unverified Play tokens. **Set `false` in production.** |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_MONTHLY`, `STRIPE_PRICE_YEARLY` | empty | web card payments |
| `GOOGLE_PACKAGE_NAME`, `GOOGLE_SERVICE_ACCOUNT_JSON` | `com.bhejafry.app`, empty | Play purchase verification |
| `SENTRY_DSN` | empty | backend error tracking (off when empty). See [docs/MONITORING.md](docs/MONITORING.md) |
| `SENTRY_WEB_DSN` | empty | browser error tracking (public DSN of a Sentry browser project) |
| `SENTRY_ENVIRONMENT` | `local` | e.g. `production` |

Prices (₹149/month, ₹999/year) live in `application.yml` under `bhejafry.billing.plans`.

### Going live with payments
1. **Stripe:** create a Product with two recurring Prices and set the `STRIPE_*` vars. Add a webhook endpoint `https://<host>/api/billing/stripe/webhook` for `checkout.session.completed` and `customer.subscription.created|updated|deleted`.
2. **Google Play:** create subscriptions `bheja_premium_monthly` and `bheja_premium_yearly`, plus a service account with order permissions, and set `GOOGLE_SERVICE_ACCOUNT_JSON`.
3. Set `BILLING_DEV_MODE=false`.

## Project layout

```
src/main/groovy/com/bhejafry/
  catalog/    game catalogue (ids, categories, skills, score scales)
  domain/     JPA entities + repositories
  security/   JWT auth (stateless; shared by web + Android)
  service/    daily picks, play sessions + offline sync, stats/Bheja Map, billing, journal
  web/        REST controllers
src/main/resources/
  db/migration/   Flyway SQL
  static/         web app (index.html), game host (play.html), games/<id>.js
android/               Android app (Kotlin + Compose)
docs/API.md            REST contract
docs/GAME_CONTRACT.md  how to write a game module
docs/OFFLINE.md        offline play design
docs/QA_REPORT.md      latest QA results
qa/api_qa.py           API QA suite
docs/MONITORING.md     Sentry and uptime alerts
.github/workflows/     CI (tests, API QA, APK) and uptime checks
```

## CI

GitHub Actions ([.github/workflows/ci.yml](.github/workflows/ci.yml)) runs on every push and pull request:
1. **Backend tests:** `./gradlew test` (H2).
2. **API QA:** starts MariaDB + the app with Docker Compose and runs `qa/api_qa.py` against it.
3. **Android APK:** builds the debug APK (with the bundled web games) and attaches it to the run as an artifact.
   Set the repository variable `ANDROID_BASE_URL` to point the CI APK at a server, and the secret `SENTRY_DSN_ANDROID` for crash reports.

Adding a game: write `static/games/<id>.js` following [docs/GAME_CONTRACT.md](docs/GAME_CONTRACT.md), then add one line to `GameCatalog.groovy` and a glyph in `static/js/app.js`.

## Future improvements

**Product**
- Web push reminders once hosted on HTTPS, and a weekly email version of the report
- Friends, leagues and a weekly leaderboard
- Hindi, Telugu, Tamil and other Indian languages for the UI and Language games
- More games per category, plus seasonal or festival-themed game events
- A "Focus Coach" plan for ADHD mode: scheduled sprints, body-doubling timer, streak shields
- Parent/child and school modes (age-appropriate content, class dashboards)
- Personal goals ("10 minutes a day") and achievements/badges

**Platform**
- Host it online (managed MariaDB, HTTPS, CDN for static files) and build a signed Android release
- Google Play Real-time Developer Notifications (Pub/Sub) for instant renewals and cancellations
- Web offline support (PWA / service worker), like the Android app has
- Sign in with Google; password reset by email; account deletion and data export (privacy compliance)
- iOS app (reuse the bundled game host in a WKWebView)
- Server-side anti-cheat (plausibility checks per game) and rate limiting at the edge
- Analytics on game difficulty to tune `scoreScale` and levels from real players
- Admin panel: edit content (proverbs, words, scenarios) without code changes; admin roles managed in the UI
- CI extras: a browser smoke test of every game, a Docker image push and a signed release APK
- Bundle the Baloo 2 / Inter fonts locally so offline play keeps the brand typography
