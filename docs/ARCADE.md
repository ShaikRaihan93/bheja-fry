# Bheja Fry arcade

The guest arcade is available at `/arcade.html`. Signed-out web visitors land on sign-in, which links to the arcade. Existing account routes, API features and the original game library remain available through the account button. Signed-in users also have an Arcade link.

Android opens on sign-in (or home when signed in); the sign-in screen links to the bundled arcade, which needs no server or login. The account button returns to sign-in. Signed-in users can return through the Arcade link on the Games tab. The existing `copyWebAssets` task includes the arcade and self-hosted fonts in every APK.

## Included

- Color Clash, Grid Glimpse, Number Rush, Odd One Out, Rule Switch and Next Up.
- Eight-question sessions, three difficulties, instant answer feedback, combo points and optional synthesized sounds.
- Daily seeded challenges, three daily goals, a one-time 150 XP daily bonus, explorer levels, six achievements, personal bests, session history and consecutive-day streaks.
- Responsive desktop dashboard and phone navigation; keyboard answer shortcuts; native dialogs; reduced-motion support; pause on backgrounding.

Guest progress is browser-local under `bf_arcade_v1`. Android uses the bundled WebView's storage. Guest results do not contribute to the existing account Bheja Score, rankings or premium access, and do not sync across devices. Challenge dates use the device's local calendar. Repeat daily plays award practice XP; the daily completion bonus is awarded once per day. Scores include difficulty bonuses, so personal bests compare all difficulties.

## Preview and verify

From the project root:

```sh
python3 -m http.server 4173 --bind 127.0.0.1 --directory src/main/resources/static
# Open http://127.0.0.1:4173/arcade.html
node qa/arcade/engine.test.mjs
node --check src/main/resources/static/arcade/arcade.js
cd android
./gradlew assembleDebug --offline
```

The static preview supports the entire guest arcade; account screens still need the Spring Boot backend. Android account features retain the configured backend URL. The debug APK is for development and is not a signed Play Store release.

## Docker deployment

From the project root, run `docker compose --profile app up -d --build app`. This rebuilds the app and retains the existing MariaDB volume. The arcade is served at `http://localhost:9087/arcade.html`; health is available at `http://localhost:9087/actuator/health`. Configuration comes from the existing `.env`. The Docker context excludes local secrets, Git metadata, APKs and unrelated projects through `.dockerignore`.
