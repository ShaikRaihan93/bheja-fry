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
| POST | `/play/{gameId}/start` | `{ sessionId, level, seed, game }` or 403 `LOCKED` |
| POST | `/play/sessions/{sessionId}/finish` | body `{ score, accuracy, durationMs, stats }` → `{ score, accuracy, best, isBest, levelBefore, levelAfter, bhejaScore, daily: { done, total }, nextGameId: string|null }` |

Playing is done by the web page `/play.html?game=<id>`. Android opens it in a WebView as
`<base>/play.html?game=<id>&android=1#token=<jwt>` and exposes a JS interface named `BhejaAndroid` with methods
`close()`, `onFinished(json: String)` and `openPremium()`.

## Stats
Skills (radar axes): `ATTENTION`, `WORKING_MEMORY`, `SPEED` (processing speed), `FLEXIBILITY` (mental flexibility), `PROBLEM_SOLVING` (planning & problem solving), `VERBAL` (language & verbal). Labels: Attention, Working Memory, Processing Speed, Mental Flexibility, Planning & Problem Solving, Verbal.

MIND games (Mind Kitchen) are always unlocked, never part of the daily picks, unscored, and not counted in the Bheja Score.

`GET /stats` → `{ bhejaScore, tier, streak, bestStreak, totalPlays, categories: [{ category, score, tier, plays }], skills: [{ skill, label, score, tier }] (always all 6), history: [{ date, score }] (last 30 days), games: [{ id, name, category, best, plays, level }], insights: [string] }`

- `score` values are 0–1000. `tier` is one of `Kaccha` (<200), `Tadka` (200–399), `Crispy` (400–599), `Masaledar` (600–799), `Bheja Master` (800+): the proficiency tier, shown like a skill rank.
- `categories` has the 5 scored categories (score 0 if unplayed). `skills` always has all 6 skills and is drawn as the 6-axis skill radar ("Bheja Map").
- `insights` = 1–3 short coach-style sentences, e.g. "Your Math is up 12% this week" or "Language is your strongest skill".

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
