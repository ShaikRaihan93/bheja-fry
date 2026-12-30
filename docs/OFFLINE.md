# Offline play (Android and iPhone)

The iPhone app follows the same rules and server contract as Android, described below. Its engine is `static/js/offline.js`, switched on by `window.BhejaApp`; the cache and outbox live in the web view's localStorage, one record per account. If the server doesn't answer within 3 seconds the app uses its saved copy and keeps checking in the background. The daily puzzle, purchases and profile changes need a connection.

Goal: after one successful login, the Android app works with no internet. You can play today's games (or every game when premium), see your levels, bests and last-known stats, and use Mind Kitchen. Everything syncs when the connection comes back.

## How it works

1. **Games ship inside the APK.** At build time `src/main/resources/static/**` is copied into `android/app/src/main/assets/web/`. The game WebView loads `https://appassets.androidplatform.net/play.html?game=<id>&android=1` through `WebViewAssetLoader` (a path handler that serves `assets/web/<path>`). There are no network calls for game files. Google Fonts fall back to system fonts when offline.
2. **The app is the play engine.** Inside the app, `play.js` never calls the server. It asks the native bridge to start and finish games. The bridge answers from the local cache immediately, online or offline, and records each finished play in an **outbox**.
3. **Sync.** Whenever the app is online (on start, on resume, after each game, on connectivity regained) it:
   1. sends the outbox to `POST /api/sync/plays` and the queued journal entries to `POST /api/journal`;
   2. drops the items the server confirmed (`APPLIED` / `DUPLICATE`), and keeps `REJECTED` ones only long enough to tell the user, then drops them;
   3. refreshes the caches: `/api/me`, `/api/games`, `/api/daily`, `/api/daily/upcoming?days=7`, `/api/stats`, and `/api/journal?kind=…` for the Mind tools.
4. **Server is the source of truth.** After a sync the app replaces its levels, bests, stats and premium status with the server's.

## Local cache (Android)

- `user` (incl. `premium`, `premiumUntil`, `goals`, `adhdMode`, `streak`, `bhejaScore`)
- `games` (catalogue + per-game `level`, `best`)
- `picks`: `{ "YYYY-MM-DD": [gameId ×3] }` for today + the next 6 days (from `/api/daily/upcoming`)
- `playedByDate`: `{ "YYYY-MM-DD": [gameId…] }` (merged from server `playedToday` + local plays)
- `stats` (last server copy; shown with an "offline, last updated …" hint)
- `journal`: `{ kind: [entries…] }` newest first
- `outbox`: finished plays not yet confirmed; `journalOutbox`: entries not yet confirmed

"Today" = the device's local date (users are in India; the server uses Asia/Kolkata).

**Unlock rule (same as server):** `category == MIND` || (`premium` && `premiumUntil` > now) || `gameId in picks[today]`.
If `picks[today]` is missing (offline more than 7 days), only Mind Kitchen is playable and the app says "Connect once to get today's thali".

**Finishing locally:** `levelAfter` = accuracy ≥ 0.85 → level+1 (max 10), < 0.6 → level−1 (min 1), else the same; skipped for `unscored` games. `best` = max(best, score); `isBest` = score > previous best (and > 0); `daily.done` = today's picks played today; `nextGameId` = first unplayed pick (not this game); `bhejaScore` = cached value.

## JS bridge `BhejaAndroid` (all synchronous, strings in and out)

| Method | Returns |
|---|---|
| `startGame(gameId)` | `{ sessionId (uuid), level, seed (int ≥ 0), game: { id, name, category, description, unscored } }` or `{ error: "LOCKED", message }` / `{ error: "UNKNOWN", message }` |
| `finishGame(sessionId, resultJson)` | resultJson = `{ score, accuracy, durationMs, stats }`. Returns `{ score, accuracy, best, isBest, levelBefore, levelAfter, bhejaScore, daily: { done, total }, nextGameId, offline: bool }` |
| `journalSave(kind, dataJson)` | `{ id, kind, data, createdAt }` (id = local uuid until synced) |
| `journalList(kind)` | `[{ id, kind, data, createdAt }]` newest first (cached + queued) |
| `close()`, `openPremium()`, `onFinished(json)` | unchanged |

`play.js` uses the bridge when `window.BhejaAndroid.startGame` exists, and otherwise uses the HTTP API (the web app).

## Server endpoints

### `GET /api/daily/upcoming?days=7`
`[{ date: "YYYY-MM-DD", gameIds: [id ×3] }]` for today and the next `days-1` days (max 14). Picks are created and stored. They only change when the player saves new goals, which clears the picks after today.

### `POST /api/sync/plays`
```json
{ "plays": [ { "id": "<client uuid>", "gameId": "hangman", "level": 3, "seed": 123,
               "score": 900, "accuracy": 0.9, "durationMs": 60000,
               "finishedAt": "2026-11-27T10:15:00Z", "stats": { } } ] }
```
→ `{ "results": [ { "id": "...", "status": "APPLIED" | "DUPLICATE" | "REJECTED", "reason": "..." } ] }`

Applied oldest first. Rules: max 200 plays per call; `id` already stored → `DUPLICATE`; `finishedAt` older than 14 days or more than 10 min in the future → `REJECTED`; unknown game → `REJECTED`; game not unlocked for that play date (not a pick for that date, not premium at that time, not Mind Kitchen) → `REJECTED`. The play date is `finishedAt` in the server zone. Levels and bests progress on the server exactly as for an online finish.

### `POST /api/journal`
Accepts an optional `clientId`; posting the same `clientId` twice returns the existing entry (safe retries).
