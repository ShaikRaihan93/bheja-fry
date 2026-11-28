# Bheja Fry: game module contract

Every game is one ES module at `src/main/resources/static/games/<id>.js`, written once and played on both the web and Android (Android loads the same page in a WebView). Data files the game needs (word lists, proverbs, etc.) go in `static/games/data/<name>.js` as ES modules.

The **host page** (`static/play.html` + `static/js/play.js`) owns everything around the game: the intro screen with how-to steps, the 3-2-1 countdown, the HUD (close, title, score, info text, timer bar, pause), pausing, saving the score, and the results screen. A game only renders its play area and calls `ctx.finish(...)` once.

## Module shape

```js
import { el, keypad, keyboard, sfx, flash, floatText, byLevel } from '../js/game-kit.js';

export default {
  id: 'number-rush',               // must equal the file name
  title: 'Number Rush',
  category: 'MATH',                // FOCUS | MEMORY | MATH | LANGUAGE
  durationSec: 60,                 // informational; use ctx.startTimer to actually time
  scoreScale: 2000,                // a "very good" score at level ~5. The backend normalises score/scoreScale into the Bheja Score
  howTo: [                         // 2–3 short steps shown on the intro screen
    'Sums fall from the top.',
    'Type the answer before they land.',
    'Streaks make them fall faster.',
  ],
  mount(root, ctx) {
    // build the UI inside `root` (a flex column that fills the play area, position:relative)
    // ...
    return {
      pause() {},    // optional: stop your own animations/intervals (ctx timers pause automatically)
      resume() {},   // optional
      destroy() {},  // REQUIRED if you add window listeners, intervals or rAF loops: remove them all
    };
  },
};
```

## `ctx` passed to `mount`

| field | meaning |
|---|---|
| `ctx.level` | integer 1–10, adaptive difficulty from the backend. Scale difficulty with it (use `byLevel(level, easy, hard)`). |
| `ctx.rng` | seeded PRNG: `rng()` → [0,1), `rng.int(a,b)` inclusive, `rng.pick(arr)`, `rng.shuffle(arr)`, `rng.chance(p)`. **Use this, not Math.random**, for content. |
| `ctx.startTimer(sec, onEnd, onTick?)` | starts the HUD timer bar; returns `{ remaining(), add(sec), stop() }`. Pauses automatically with the host. |
| `ctx.isPaused()` | true while the pause overlay is up. Check it in your own rAF loops/intervals. |
| `ctx.hud.setScore(n)` | update the HUD score. |
| `ctx.hud.setInfo(text)` | short extra HUD text, e.g. `"Streak 4"` or `"3/10"`. |
| `ctx.finish({ score, accuracy, stats })` | call **exactly once** when the game ends. `score`: integer ≥ 0. `accuracy`: 0–1 (drives level up ≥ 0.85 / level down < 0.6). `stats`: small object of extra numbers (optional). |

## Rules

- **Time-boxed**: a game should last about 45–90 seconds (timer-based or a fixed number of rounds).
- **Touch first**: everything must work by tapping on a 360px-wide phone screen *and* with a physical keyboard on desktop. Never rely on the phone's soft keyboard: use `keypad()` for numbers and `keyboard()` for letters from `game-kit.js`. No hover-only interactions. Tap targets at least 44px.
- **Layout**: `root` is about 360–600px wide. Use flex/grid, `clamp()` font sizes, and no fixed pixel heights that overflow a 640px-tall viewport. The keypad or keyboard sits at the bottom of `root`.
- **Styling**: use the shared classes from `css/play.css` (`bf-btn`, `bf-card`, `bf-prompt`, `bf-choices`/`bf-choice` (+`.good`/`.bad`), `bf-grid`/`bf-tile` (+`.on`), `bf-display`, `bf-key`) and the CSS variables from `css/tokens.css` (`--bf-accent` is the game's category colour; `--bf-surface`, `--bf-text`, `--bf-text-muted`, `--bf-border`, `--bf-success`, `--bf-danger`, radii, shadows). Game-specific CSS goes in a `<style>` element the game appends to `root` (scope selectors with a class unique to the game, e.g. `.nr-…`). It must look right in both light and dark mode, so use only token colours.
- **Dropdowns**: never use a native `<select>`. Use `dropdown({ options, value, onChange })` from `game-kit.js`. It's styled to match, works by touch and keyboard, and opens upward when there's no room below. The same rule applies to the web app.
- **Feedback**: call `sfx.correct()` / `sfx.wrong()` and `flash(node, 'good'|'bad')` on answers; `floatText(root, '+10')` is nice for points.
- **No network calls**, no external libraries, no `Math.random` for game content (cosmetic randomness is fine).
- **Clean up**: `destroy()` must remove every listener, interval, timeout and rAF loop you created. `keypad()`/`keyboard()` return objects with `destroy()`.
- Content must be original. Proverbs and common sayings are public domain; write your own clues and sentences.

## Testing locally without the backend

Serve the static folder and open the host in dev mode (no login, no score saving):

```bash
cd src/main/resources/static && python3 -m http.server 8197
# then open http://localhost:8197/play.html?game=number-rush&dev=1&level=3
```

Try levels 1, 5 and 10, and a 375px-wide mobile viewport.

## Executive and Mind Kitchen additions

- Two more categories: `EXECUTIVE` (planning, task switching, inhibition, working memory) and `MIND` (Mind Kitchen: CBT-style wellbeing tools; always free, never locked).
- A MIND tool may set `unscored: true` in its module. The host then hides the score and level and shows a calm "done" screen. Call `ctx.finish({ score: 0, accuracy: 1, title?, summary? })`, where `title`/`summary` are short strings shown on that screen (e.g. "3 thoughts reframed").
- MIND tools may persist private entries with `await ctx.save(kind, data)` (`kind` e.g. `'thought-record'`, `data` a small JSON object) and read them back with `await ctx.list(kind)` → `[{ id, kind, data, createdAt }]`, newest first. In dev mode `save` only logs and `list` returns `[]`. These are the only network calls a module may make, and only through ctx.
- Wellbeing copy must be supportive and non-clinical: never claim to diagnose, treat or cure anything (including ADHD, anxiety or depression).
