# Bheja Fry REST API

Base: `http://<host>:9087/api` (Docker; `:8096` with `./gradlew bootRun`). JSON in and out. Auth is a JWT: send `Authorization: Bearer <token>` on every call except register/login/billing config/webhooks.
Errors: HTTP status + `{ "error": "CODE", "message": "human text" }`. 401 = missing or expired token; 403 `LOCKED` = game not available to this user today.

## Auth
| Method | Path | Body | Returns |
|---|---|---|---|
| POST | `/auth/register` | `{ name, email, password }` (password ≥ 8 chars) | `{ token, user }` |
| POST | `/auth/login` | `{ email, password }` | `{ token, user }` |
| GET | `/me` | — | `user` |
| POST | `/me/goals` | `{ goals: [category] (1–5 of FOCUS, MEMORY, MATH, LANGUAGE, EXECUTIVE), adhdMode: bool }` | `user` (onboarding: daily picks favour these categories; adhdMode favours attention / working-memory / executive games and surfaces Mind Kitchen) |

`user` = `{ id, name, email, premium: bool, premiumUntil: ISO-8601 | null, streak: int, bestStreak: int, bhejaScore: int, goals: [category], adhdMode: bool, onboarded: bool }`
(`onboarded` is false until goals have been set once: show the goal picker after register.)

## Games
`game` = `{ id, name, category: FOCUS|MEMORY|MATH|LANGUAGE|EXECUTIVE|MIND, description, skills: [skill] (primary first), unscored: bool, unlocked: bool, todayPick: bool, playedToday: bool, level: 1-10, best: int|null }`

| Method | Path | Returns |
|---|---|---|
| GET | `/games` | `[game]`: all games, with lock state for this user |
| GET | `/daily` | `{ date: "YYYY-MM-DD", games: [game ×3], done: int, total: 3, streak: int }`: today's 3 free picks (same for the whole day, one per different category) |
| POST | `/play/{gameId}/start` | optional body `{ puzzle: true }`. → `{ sessionId, level, seed, game, review: [key], puzzle? }` or 403 `LOCKED`. With `puzzle: true`: today's shared puzzle (free for all; same seed and level 5 for everyone; 409 `PUZZLE_CHANGED` if `gameId` isn't today's puzzle), `puzzle = { number, date, counts }` (`counts` false once you have a ranked result) |
| POST | `/play/sessions/{sessionId}/finish` | body `{ score, accuracy, durationMs, stats }` → `{ score, accuracy, best, isBest, levelBefore, levelAfter, bhejaScore, daily: { done, total }, nextGameId: string|null, review: {missed, cleared, mastered}|null, puzzle? }`. Puzzle finishes add `puzzle = { number, counted, score, accuracy, rank, players, beat }` (your ranked result) and never change your level |
| GET | `/review` | `{ games: { <gameId>: { due: [key], dueCount, learning, mastered } }, totalDue }`: spaced-repetition deck for the English games |
| GET | `/puzzle` | `{ number, date, level, game, played, result: {score, accuracy, rank, players, beat}|null, players, top: [{rank, name, score, accuracy, you}] }`: names are shortened ("Priya S.") |

**Spaced repetition** (proverb-puzzle, fill-the-blank, synonym-snap): games send `stats.review = [{ k: key, ok: bool }]` for every item asked
(keys: the proverb's beginning, the sentence, `syn:<word>` / `ant:<word>`). A miss goes to box 1, due tomorrow; a correct answer when
due moves it to box 2/3/4 (due in 3/7/16 days); correct in box 4 = mastered. Up to 4 due keys come back in `review` at start, and the
game mixes them into rounds 2, 4, 6, 8. Offline Android plays carry the same data through `/sync/plays`.

**Daily puzzle:** puzzle #1 was 1 Jan 2026. One game per day from a fixed pool (every game once per cycle, shuffled), seed from the date,
level 5. Only the first finished attempt is ranked; ties share a rank. Online only.

Playing is done by the web page `/play.html?game=<id>`. Android opens it in a WebView as
`<base>/play.html?game=<id>&android=1#token=<jwt>` and exposes a JS interface named `BhejaAndroid` with methods
`close()`, `onFinished(json: String)` and `openPremium()`.

## Stats
Skills (radar axes): `ATTENTION`, `WORKING_MEMORY`, `SPEED` (processing speed), `FLEXIBILITY` (mental flexibility), `PROBLEM_SOLVING` (planning & problem solving), `VERBAL` (language & verbal). Labels: Attention, Working Memory, Processing Speed, Mental Flexibility, Planning & Problem Solving, Verbal.

MIND games (Mind Kitchen) and MOVE games (Brain Exercises) are always unlocked, never part of the daily picks, and not counted in the Bheja Score. MOVE games are all unscored: a finish stores score 0 and never changes the level.

`GET /stats` → `{ bhejaScore, tier, streak, bestStreak, totalPlays, categories: [{ category, score, tier, plays }], skills: [{ skill, label, score, tier }] (always all 6), history: [{ date, score }] (last 30 days), games: [{ id, name, category, best, plays, level }], insights: [string] }`

- `score` values are 0–1000. `tier` is one of `Kaccha` (<200), `Tadka` (200–399), `Crispy` (400–599), `Masaledar` (600–799), `Bheja Master` (800+): the proficiency tier, shown like a skill rank.
- `categories` has the 5 scored categories (score 0 if unplayed). `skills` always has all 6 skills and is drawn as the 6-axis skill radar ("Bheja Map").
- `insights` = 1–3 short coach-style sentences, e.g. "Your Math is up 12% this week" or "Language is your strongest skill".

`streakFreeze` (also on `/me`): `{ usedThisWeek, frozenDays: ["YYYY-MM-DD"], atRisk }`. Inside a streak, one missed day per Mon–Sun week is forgiven. `atRisk` means nothing has been played today and this week's freeze is already used.

`GET /stats/weekly?weeksAgo=0` → `{ from, to, weeksAgo, inProgress, plays, minutes, prevMinutes, prevPlays, daysTrained, days: [{ date, plays, frozen }] ×7, bhejaScore: { before, after, change, tier }, skills: [{ skill, label, before, after, change, isNew }], topSkill, newSkills, bestGame: { id, name, category, score, level, rating } | null, newBests, categories: [{ category, plays }], streak, bestStreak, headline }`. `weeksAgo = 0` is the week ending on the latest Sunday (today, on a Sunday); `-1` is this week so far; the maximum is 12.

## Reminders
| Method | Path | Body | Returns |
|---|---|---|---|
| GET | `/me/reminders` | — | `{ daily, time: "HH:mm", streak, weekly, quietStart: "HH:mm", quietEnd: "HH:mm" }` (defaults: true, 09:00, true, true, 22:00, 08:00) |
| PUT | `/me/reminders` | any subset of those fields (booleans and `HH:mm` strictly checked, else 400) | `user` (includes `reminders`) |

## Admin (admin only; anyone else gets 403 `ADMIN_ONLY`)
| Method | Path | Body | Returns |
|---|---|---|---|
| POST | `/admin/users/{id}/premium` | `{ days: 7|30|90|365 }` | user detail |
| DELETE | `/admin/users/{id}/premium` | — | user detail, or 409 `NO_GRANT` |
| POST | `/admin/users/{id}/disabled` | `{ disabled: bool, reason? }` | user detail. A disabled user's requests get 403 `ACCOUNT_DISABLED` |
| GET | `/admin/users.csv?q=` | — | CSV download |
| GET | `/admin/actions?page=&size=` | — | `{ total, page, size, actions: [{ adminName, targetName, action, details, createdAt }] }` |

## Billing
| Method | Path | Body | Returns |
|---|---|---|---|
| GET | `/billing/config` | — | `{ devMode: bool, stripeEnabled: bool, googleEnabled: bool, plans: [{ id: "monthly"|"yearly", label, price, interval, googleProductId }] }` |
| POST | `/billing/stripe/checkout` | `{ plan }` | `{ url }` (redirect the browser there) |
| POST | `/billing/stripe/webhook` | Stripe event | 200 |
| POST | `/billing/google/verify` | `{ productId, purchaseToken }` | `user` (premium granted when Google confirms) |
| POST | `/billing/dev/activate` | `{ plan }` | `user` (only when `devMode` is true: fake purchase for testing) |
| POST | `/billing/dev/cancel` | — | `user` (only when `devMode`) |

## Journal (Mind Kitchen, private to the user)
| Method | Path | Body | Returns |
|---|---|---|---|
| POST | `/journal` | `{ kind, data }` | `{ id, kind, data, createdAt }` |
| GET | `/journal?kind=<kind>` | — | `[{ id, kind, data, createdAt }]` newest first (max 100) |
| DELETE | `/journal/{id}` | — | 204 |
