import { el, sfx, flash, floatText, byLevel } from '../js/game-kit.js';

/** Pausable scheduler driven by rAF: jobs don't advance while the host is paused. */
function makeClock(ctx) {
  let t = 0, last = performance.now(), raf = 0, dead = false;
  const jobs = [];
  const loop = (now) => {
    if (dead) return;
    const dt = Math.min(1000, now - last); last = now;
    if (!ctx.isPaused()) {
      t += dt;
      for (let i = 0; i < jobs.length; i++) if (jobs[i].at <= t) { const j = jobs.splice(i, 1)[0]; i--; j.fn(); }
    }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return {
    now: () => t,
    after(ms, fn) { const j = { at: t + ms, fn }; jobs.push(j); return j; },
    destroy() { dead = true; cancelAnimationFrame(raf); jobs.length = 0; },
  };
}

const sideFor = (k) => (k <= 4 ? 3 : k <= 7 ? 4 : k <= 11 ? 5 : 6);
const MIN_K = 2, MAX_K = 16;

const CSS = `
.pr { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 10px; }
.pr-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 40px; }
.pr-status { font-family: var(--bf-font-display); font-weight: 700; font-size: clamp(18px, 5.4vw, 22px); }
.pr-status.watch { color: var(--bf-accent); }
.pr-count { display: flex; gap: 4px; flex-wrap: wrap; justify-content: flex-end; max-width: 50%; }
.pr-count i { width: 10px; height: 10px; border-radius: 3px; background: var(--bf-border); transition: background .12s; }
.pr-count i.on { background: var(--bf-accent); }
.pr-board { flex: 1; min-height: 0; display: grid; place-items: center; position: relative; }
.pr-grid { width: var(--pr-size, 300px); height: var(--pr-size, 300px); }
.pr-grid.enter { animation: pr-enter .3s var(--bf-ease); }
.pr-grid.locked .bf-tile { cursor: default; }
.pr-tile { padding: 0; transition: transform .08s, background .18s, box-shadow .18s; }
.pr-tile.on { animation: pr-lit .25s var(--bf-ease); }
.pr-tile.miss { background: var(--bf-danger); box-shadow: 0 3px 0 rgba(0,0,0,.2); }
.pr-tile.ghost { box-shadow: inset 0 0 0 3px var(--bf-accent); background: var(--bf-accent-soft); }
.pr-tile.kbf { outline: 3px solid var(--bf-text); outline-offset: 2px; }
.pr-banner { position: absolute; inset: 0; display: grid; place-items: center; pointer-events: none; z-index: 2; }
.pr-banner span { background: var(--bf-surface); box-shadow: var(--bf-shadow-lg); border-radius: 99px; padding: 10px 22px; font-weight: 800;
  font-family: var(--bf-font-display); font-size: 22px; animation: pr-enter .25s var(--bf-ease); }
@keyframes pr-enter { from { transform: scale(.9); opacity: 0; } to { transform: scale(1); opacity: 1; } }
@keyframes pr-lit { 0% { transform: scale(.88); } 100% { transform: scale(1); } }
`;

export default {
  id: 'pattern-recall',
  title: 'Pattern Recall',
  category: 'MEMORY',
  durationSec: 60,
  scoreScale: 1300,
  howTo: [
    'Some tiles light up for a moment. Remember the pattern.',
    'When they go dark, tap the same tiles (arrow keys + Space work too).',
    'Get it right and the next pattern grows by one tile; a wrong tap shrinks it.',
  ],

  mount(root, ctx) {
    const L = ctx.level, rng = ctx.rng, clock = makeClock(ctx);
    const showFactor = byLevel(L, 1.25, 0.8);
    let k = Math.round(byLevel(L, 3, 9));
    let score = 0, perfect = 0, roundsPlayed = 0, bestK = 0, over = false, accepting = false;
    let side = 3, tiles = [], pattern = new Set(), found = new Set(), focusIdx = -1;

    root.append(el('style', {}, CSS));
    const status = el('div', { class: 'pr-status' }, 'Get ready');
    const count = el('div', { class: 'pr-count' });
    const grid = el('div', { class: 'bf-grid pr-grid locked' });
    const board = el('div', { class: 'pr-board' }, grid);
    root.append(el('div', { class: 'pr' }, el('div', { class: 'pr-top' }, status, count), board));

    const fit = () => {
      const r = board.getBoundingClientRect();
      const size = Math.max(160, Math.floor(Math.min(r.width, r.height, 480)));
      grid.style.setProperty('--pr-size', size + 'px');
    };
    const ro = new ResizeObserver(fit);
    ro.observe(board);

    function setCount() {
      count.textContent = '';
      for (let i = 0; i < k; i++) count.append(el('i', { class: i < found.size ? 'on' : '' }));
    }

    function newRound() {
      if (over) return;
      side = sideFor(k);
      const n = side * side;
      pattern = new Set(rng.shuffle(Array.from({ length: n }, (_, i) => i)).slice(0, k));
      found = new Set();
      if (focusIdx >= n) focusIdx = -1;
      grid.style.gridTemplateColumns = `repeat(${side}, 1fr)`;
      grid.style.gap = side >= 6 ? '6px' : '8px';
      grid.textContent = '';
      tiles = Array.from({ length: n }, (_, i) => el('button', { class: 'bf-tile pr-tile' + (i === focusIdx ? ' kbf' : ''), type: 'button', 'aria-label': `Tile ${i + 1}`,
        onpointerdown: (e) => { e.preventDefault(); tap(i); } }));
      grid.append(...tiles);
      grid.classList.add('locked');
      grid.classList.remove('enter'); void grid.offsetWidth; grid.classList.add('enter');
      fit();
      setCount();
      status.className = 'pr-status watch'; status.textContent = `Watch: ${k} tiles`;
      ctx.hud.setInfo(`${k} tiles`);
      clock.after(450, () => {
        if (over) return;
        pattern.forEach((i) => tiles[i].classList.add('on'));
        const showMs = (600 + 140 * k) * showFactor;
        clock.after(showMs, () => {
          if (over) return;
          pattern.forEach((i) => tiles[i].classList.remove('on'));
          status.className = 'pr-status'; status.textContent = 'Your turn';
          grid.classList.remove('locked');
          accepting = true;
        });
      });
    }

    function tap(i) {
      if (!accepting || over || ctx.isPaused()) return;
      if (found.has(i)) return;
      const t = tiles[i];
      if (pattern.has(i)) {
        found.add(i);
        t.classList.add('on');
        sfx.tap();
        score += 5;
        setCount();
        ctx.hud.setScore(score);
        if (found.size === pattern.size) roundEnd(true);
      } else {
        t.classList.add('miss');
        flash(t, 'bad');
        roundEnd(false);
      }
    }

    function roundEnd(ok) {
      accepting = false;
      grid.classList.add('locked');
      roundsPlayed++;
      let msg;
      if (ok) {
        perfect++;
        const bonus = 15 * k;
        score += bonus;
        sfx.correct(); flash(grid, 'good');
        floatText(board, '+' + (bonus + 5 * k), { y: '6%' });
        bestK = Math.max(bestK, k);
        k = Math.min(MAX_K, k + 1);
        msg = rng.pick(['Perfect!', 'Nailed it!', 'Photographic!']);
      } else {
        sfx.wrong();
        pattern.forEach((p) => { if (!found.has(p)) tiles[p].classList.add('ghost'); });
        k = Math.max(MIN_K, k - 1);
        msg = 'Oops! Here it was';
      }
      ctx.hud.setScore(score);
      status.className = 'pr-status'; status.textContent = msg;
      const ban = ok ? el('div', { class: 'pr-banner' }, el('span', { style: { color: 'var(--bf-success)' } }, `+1 tile`)) : null;
      if (ban) board.append(ban);
      clock.after(ok ? 750 : 1300, () => { ban?.remove(); newRound(); });
    }

    const onKey = (e) => {
      if (ctx.isPaused() || over) return;
      const n = tiles.length; if (!n) return;
      const key = e.key;
      if (key.startsWith('Arrow')) {
        if (focusIdx < 0) focusIdx = 0;
        else if (key === 'ArrowLeft') focusIdx = (focusIdx - 1 + n) % n;
        else if (key === 'ArrowRight') focusIdx = (focusIdx + 1) % n;
        else if (key === 'ArrowUp') focusIdx = (focusIdx - side + n) % n;
        else if (key === 'ArrowDown') focusIdx = (focusIdx + side) % n;
        tiles.forEach((t, i) => t.classList.toggle('kbf', i === focusIdx));
      } else if ((key === ' ' || key === 'Enter') && focusIdx >= 0) {
        if (!e.repeat) tap(focusIdx);
      } else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);

    ctx.hud.setScore(0);
    clock.after(200, newRound);
    ctx.startTimer(60, () => {
      over = true; accepting = false;
      ctx.finish({ score, accuracy: roundsPlayed ? perfect / roundsPlayed : 0, stats: { perfectRounds: perfect, rounds: roundsPlayed, bestTiles: bestK } });
    });

    return {
      destroy() { over = true; clock.destroy(); ro.disconnect(); window.removeEventListener('keydown', onKey); },
    };
  },
};
