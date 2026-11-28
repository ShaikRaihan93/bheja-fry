# Bheja Fry QA report: 27 Nov 2026

**Build:** Docker (`bhejafry-app-1` on http://localhost:8096 + `bhejafry-mariadb-1` MariaDB 11.4 on 3310), `BILLING_DEV_MODE=true`.
Android: debug APK on an Android 13 emulator (Pixel 6, `BhejaPixel`), talking to the Docker backend through `10.0.2.2:8096`.

## Results

| Area | How | Result |
|---|---|---|
| Backend unit + integration tests | `./gradlew test` (H2 in MariaDB mode) | **9 / 9 pass** |
| API QA suite | `python3 qa/api_qa.py` against Docker | **109 / 109 pass** |
| All 30 games, levels 1 and 10 | Browser harness on Docker: load, start, render at 375px, watch for JS errors and sideways overflow | **60 / 60 pass** |
| Game builders' own play-throughs | Each game played to its results screen at several levels, 360×640, light + dark | All 30 done (see notes) |
| Web app flows | Landing, register, goals + ADHD mode, home, games, stats, Mind Kitchen, premium (dev purchase), profile, theme, mobile + dark mode | Pass |
| Real logged-in game flow (web) | True or False Blitz: session start, play, save | Pass (score saved, level 1 → 2, new best) |
| Journal (web) | Saved thought record appears in "Your recent records" | Pass |
| Locked game by URL (free user) | `/play.html?game=stroop-rush` | Pass: "Not on today's thali" + Go Premium |
| Android | Install, register, goal picker, home, play a game in the WebView, results, close → home refresh, stats, games, profile, premium (dev purchase unlocks all) | Pass after 2 fixes |
| Docker logs | `docker compose logs app` | 0 errors |

The API suite covers: registration validation, duplicate emails (any case), case-insensitive login, wrong password / unknown email give the same answer, login lockout after 8 failures, 401 on every private endpoint (missing, garbage and tampered tokens), JSON 404s, goal validation, 3 daily picks from 3 different categories (stable, never Mind Kitchen), ADHD-mode picks, 30-game catalogue, locked → 403, unknown game → 404, level up / hold / down, best score, score and accuracy clamping (including huge and non-numeric values), double finish → 409, finishing another user's session → 404, unscored tools, stats shape and ranges, journal validation and privacy, billing config, dev purchase / extend / cancel, Google token verification and reuse protection, Stripe disabled responses, CSP and cache headers.

## Bugs found and fixed during QA

| # | Bug | Fix |
|---|---|---|
| 1 | Logged-in requests were rejected (JWT filter registered twice, and Groovy read `claims.subject` as a map key) | Filter runs only in the security chain; `getSubject()` used explicitly |
| 2 | A huge score (10¹²) overflowed to 0 instead of capping at 1,000,000 | Clamp as double before converting |
| 3 | A non-numeric score in the request could crash the finish call | Non-numbers count as 0 |
| 4 | DB index syntax not portable (broke tests) | Index without prefix length |
| 5 | Keys still reached games while the pause overlay was up | Kit keypad/keyboard ignore keys while paused |
| 6 | A stalled tab could lose a big chunk of game time at once | Host timer step capped at 250 ms |
| 7 | Browser could serve stale game files after an update | Static files sent with `Cache-Control: no-cache` (cheap 304s) |
| 8 | `navigator.vibrate` errors before the first tap | Vibrate only after user activation |
| 9 | ADHD mode ignored the user's other goals | 2 ADHD-category picks + 1 from other goals |
| 10 | Expired login showed an error page instead of the login screen | 401 during routing goes to login |
| 11 | Web: empty progress ring showed a stray dot; chart text stretched on phones; tabs kept old scroll position; cramped mobile header | Fixed |
| 12 | Android: Home Bheja Score stayed 0 after a game (stale cached user) | Home reloads the user on refresh |
| 13 | Android: "25 games across 5 skills" label; "1 days" | Wording fixed |
| 14 | Results screen showed "1 / Level 1" | Label now "Level" / "Level up!" / "Level eased" |

## Not tested / known limits

- **Real payments:** Stripe Checkout and Google Play Billing need your keys and Play Console products. Only the dev purchase path and the server-side checks were tested. The emulator has no Play Store, and the app correctly says billing isn't available there.
- **Real devices:** no physical phone or real Safari tested. Android tested only on the emulator. Real speech output (Dual N-Back letters) and the wake lock (Focus Sprint) are untested.
- **Score scales:** set from scripted runs, not real players. Tune them after launch (`GameCatalog.groovy`).
- **Mini Crossword:** the typed-solve scoring path was only exercised with hints. 7×7 cells are ~38 px on a 360 px screen (under the 44 px guideline).
- **Trail Switch:** desktop keyboard play is easier than touch (typing skips the visual search).
- **Android release build:** not built; the release `BASE_URL` is a placeholder; no custom font bundled.
- **Google Play renewals:** handled by re-verifying on app start; real-time developer notifications are not built.

---

## External QA pass: 28 Nov 2026 (Android 1.0.2, web on :9087)

Findings from `BhejaFry-QA-report-2026-11-28.html` and how they were resolved:

| ID | Finding | Status |
|---|---|---|
| QA-001 (medium) | `POST /api/me/goals` with `goals` as a number/object → 500 | Already fixed before this report reached us (goals must be a list of strings, else 400). Regression checks added. |
| QA-002 (medium) | `POST /api/sync/plays` with non-object entries (`["bad"]`, `[42]`) → 500 | **Fixed:** non-object entries are rejected one by one (`REJECTED`, "Each play must be an object.") without failing the batch; ids and timestamps type-checked. Regression checks added. |
| QA-003 (low) | `"adhdMode":"false"` (string) turned ADHD mode on | Already fixed (only `true` / `"true"` turn it on). Regression check added. |
| QA-004 (medium, a11y) | Android Profile switches had no accessible names | **Fixed** in 1.0.4: switches expose "ADHD-friendly Focus mode" / "Game sounds" with their on/off state (verified in the accessibility tree). |
| Observation | Online Android games sometimes stayed on "Serving your game…" | **Fixed** in 1.0.4: the loader hides as soon as the page is drawn (`onPageCommitVisible`), and the fonts are now bundled, so no game page waits on Google Fonts. Online launch measured fully drawn within 1.5 s on the emulator. |
| Observation | APK web assets differed from the served web files | Rebuilt 1.0.4 bundles the current web files (the copy runs on every build). |

After the fixes: 16/16 unit tests, 150/150 API checks.
