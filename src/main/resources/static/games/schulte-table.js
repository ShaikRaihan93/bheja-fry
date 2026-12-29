import { el, sfx, flash, floatText } from '../js/game-kit.js';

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

// grid side and round variants per level
const SIDES = [3, 4, 4, 4, 5, 5, 5, 5, 6, 6];
const VARIANTS = {
  1: ['normal'], 2: ['normal'], 3: ['normal'], 4: ['normal'], 5: ['normal'], 6: ['normal', 'dual'],
  7: ['normal', 'shuffle'], 8: ['normal', 'dual', 'shuffle'], 9: ['normal', 'shuffle', 'dual'], 10: ['dual', 'shuffle', 'normal'],
};

const CSS = `
.st { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 10px; }
.st-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 52px; }
.st-find { display: flex; align-items: baseline; gap: 8px; font-weight: 600; color: var(--bf-text-muted); font-size: 14px; }
.st-next { font-family: var(--bf-font-display); font-size: 40px; font-weight: 800; line-height: 1; color: var(--bf-text); min-width: 1.4em;
  font-variant-numeric: tabular-nums; }
.st-next.pop { animation: st-pop .25s var(--bf-ease); }
.st-tag { font-size: 12px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; padding: 5px 10px; border-radius: 99px;
  background: var(--bf-accent-soft); color: var(--bf-accent); white-space: nowrap; }
.st-board { flex: 1; min-height: 0; display: grid; place-items: center; position: relative; }
.st-grid { gap: 6px; width: var(--st-size, 300px); height: var(--st-size, 300px); }
.st-grid.enter { animation: st-enter .3s var(--bf-ease); }
.st-tile { font-family: var(--bf-font-display); font-size: var(--st-fs, 24px); font-weight: 800; color: var(--bf-text); padding: 0;
  font-variant-numeric: tabular-nums; }
.st-tile.b { color: var(--bf-primary-ink); }
.st-tile.a2 { color: var(--bf-accent); }
.st-tile.done { opacity: .28; box-shadow: none; background: var(--bf-surface-2); }
.st-tile.hit { background: var(--bf-success-soft); color: var(--bf-success); }
.st-tile.miss { background: var(--bf-danger-soft); color: var(--bf-danger); }
.st-tile.kbf { outline: 3px solid var(--bf-text); outline-offset: 2px; }
.st-done { position: absolute; inset: 0; display: grid; place-items: center; pointer-events: none; z-index: 2; }
.st-done > div { background: var(--bf-surface); box-shadow: var(--bf-shadow-lg); border-radius: var(--bf-radius-lg); padding: 16px 24px; text-align: center;
  animation: st-enter .3s var(--bf-ease); }
.st-done b { display: block; font-family: var(--bf-font-display); font-size: 28px; color: var(--bf-accent); line-height: 1.1; }
.st-done span { color: var(--bf-text-muted); font-size: 14px; font-weight: 600; }
@keyframes st-pop { from { transform: scale(1.35); } to { transform: scale(1); } }
@keyframes st-enter { from { transform: scale(.9); opacity: 0; } to { transform: scale(1); opacity: 1; } }
`;

export default {
  id: 'schulte-table',
  title: 'Schulte Table',
  category: 'FOCUS',
  durationSec: 75,
  scoreScale: 1400,
  howTo: [
    'Numbers are scattered over a grid.',
    'Tap them in order, 1, 2, 3… as fast as you can, keeping your eyes on the centre.',
    'Higher levels: bigger grids, tiles that reshuffle, and two colours to alternate between.',
  ],

  mount(root, ctx) {
    const L = ctx.level, rng = ctx.rng, clock = makeClock(ctx);
    const baseSide = SIDES[L - 1] || 5;
    const variants = VARIANTS[L] || ['normal'];

    let score = 0, hits = 0, misses = 0, round = 0, roundsDone = 0, over = false, accepting = false;
    let side = baseSide, variant = 'normal', seq = [], step = 0, labels = [], tiles = [], roundStart = 0, focusIdx = -1;

    root.append(el('style', {}, CSS));
    const nextEl = el('span', { class: 'st-next' }, '1');
    const tagEl = el('span', { class: 'st-tag' }, 'Round 1');
    const grid = el('div', { class: 'bf-grid st-grid' });
    const board = el('div', { class: 'st-board' }, grid);
    root.append(el('div', { class: 'st' },
      el('div', { class: 'st-top' }, el('div', { class: 'st-find' }, 'Find', nextEl), tagEl), board));

    // keep the grid square and as big as the board allows
    const fit = () => {
      const r = board.getBoundingClientRect();
      const size = Math.max(160, Math.floor(Math.min(r.width, r.height, 520)));
      grid.style.setProperty('--st-size', size + 'px');
      grid.style.setProperty('--st-fs', Math.round(Math.min(40, size / side * 0.42)) + 'px');
    };
    const ro = new ResizeObserver(fit);
    ro.observe(board);

    function labelFor(s) { return s; }   // s = { n, c } where c is 'a' | 'b'

    function newRound() {
      if (over) return;
      round++;
      variant = variants[(round - 1) % variants.length];
      side = variant === 'shuffle' ? Math.max(3, baseSide - 1) : baseSide;
      const N = side * side;
      if (variant === 'dual') {
        const na = Math.ceil(N / 2), nb = N - na;
        seq = [];
        for (let i = 1; i <= na; i++) { seq.push({ n: i, c: 'a' }); if (i <= nb) seq.push({ n: i, c: 'b' }); }
      } else {
        seq = Array.from({ length: N }, (_, i) => ({ n: i + 1, c: 'a' }));
      }
      labels = rng.shuffle(seq.map((s, i) => i));    // tile index → seq index
      step = 0; focusIdx = -1;
      grid.style.gridTemplateColumns = `repeat(${side}, 1fr)`;
      grid.style.gap = side >= 6 ? '5px' : '6px';
      fit();
      renderTiles();
      grid.classList.remove('enter'); void grid.offsetWidth; grid.classList.add('enter');
      tagEl.textContent = variant === 'dual' ? 'Alternate colours' : variant === 'shuffle' ? 'Shuffle!' : `Round ${round}`;
      ctx.hud.setInfo(`Round ${round}`);
      updateNext();
      roundStart = clock.now();
      accepting = true;
    }

    function renderTiles() {
      grid.textContent = '';
      tiles = labels.map((si, ti) => {
        const s = seq[si];
        const t = el('button', { class: 'bf-tile st-tile' + (variant === 'dual' ? (s.c === 'b' ? ' b' : ' a2') : ''), type: 'button',
          onpointerdown: (e) => { e.preventDefault(); tap(ti); } }, labelFor(s.n));
        if (si < step) t.classList.add('done');
        if (ti === focusIdx) t.classList.add('kbf');
        return t;
      });
      grid.append(...tiles);
    }

    function updateNext() {
      const s = seq[step];
      if (!s) return;
      nextEl.textContent = s.n;
      nextEl.style.color = variant === 'dual' ? (s.c === 'b' ? 'var(--bf-primary)' : 'var(--bf-accent)') : '';
      nextEl.classList.remove('pop'); void nextEl.offsetWidth; nextEl.classList.add('pop');
    }

    function tap(ti) {
      if (!accepting || over || ctx.isPaused()) return;
      const si = labels[ti];
      const t = tiles[ti];
      if (si < step) return;                         // already found
      if (si === step) {
        hits++; step++;
        score += 4 * side;
        sfx.tap();
        t.classList.add('hit');
        if (step >= seq.length) return roundComplete();
        if (variant === 'shuffle') {
          // reshuffle the remaining numbers into new positions (found tiles stay dim)
          labels = rng.shuffle(labels);
          clock.after(110, () => { if (!over) renderTiles(); });
        } else {
          clock.after(140, () => { t.classList.remove('hit'); t.classList.add('done'); });
        }
        updateNext();
      } else {
        misses++;
        score = Math.max(0, score - 5);
        sfx.wrong(); flash(t, 'bad');
        t.classList.add('miss');
        clock.after(350, () => t.classList.remove('miss'));
      }
      ctx.hud.setScore(score);
    }

    function roundComplete() {
      accepting = false; roundsDone++;
      const secs = (clock.now() - roundStart) / 1000;
      const par = seq.length * (variant === 'normal' ? 0.85 : 1.3);
      const ratio = Math.max(0.3, Math.min(2, par / secs));
      const bonus = Math.round(seq.length * 2 * ratio);
      score += bonus;
      ctx.hud.setScore(score);
      sfx.correct();
      flash(grid, 'good');
      floatText(board, '+' + bonus + ' speed', { y: '8%' });
      const pop = el('div', { class: 'st-done' }, el('div', {}, el('b', {}, secs.toFixed(1) + 's'),
        el('span', {}, ratio >= 1.4 ? 'Lightning eyes!' : ratio >= 1 ? 'Great scan!' : 'Table cleared')));
      board.append(pop);
      clock.after(850, () => { pop.remove(); newRound(); });
    }

    // keyboard: arrows move a cursor, Space/Enter taps
    const onKey = (e) => {
      if (ctx.isPaused() || over) return;
      const n = tiles.length; if (!n) return;
      const k = e.key;
      if (k.startsWith('Arrow')) {
        if (focusIdx < 0) focusIdx = Math.floor(n / 2);
        else if (k === 'ArrowLeft') focusIdx = (focusIdx - 1 + n) % n;
        else if (k === 'ArrowRight') focusIdx = (focusIdx + 1) % n;
        else if (k === 'ArrowUp') focusIdx = (focusIdx - side + n) % n;
        else if (k === 'ArrowDown') focusIdx = (focusIdx + side) % n;
        tiles.forEach((t, i) => t.classList.toggle('kbf', i === focusIdx));
      } else if ((k === ' ' || k === 'Enter') && focusIdx >= 0) {
        tap(focusIdx);
      } else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);

    ctx.hud.setScore(0);
    newRound();
    ctx.startTimer(75, () => {
      over = true; accepting = false;
      const total = hits + misses;
      ctx.finish({ score, accuracy: total ? hits / total : 0, stats: { found: hits, wrongTaps: misses, tablesCleared: roundsDone, grid: baseSide } });
    });

    return {
      destroy() { over = true; clock.destroy(); ro.disconnect(); window.removeEventListener('keydown', onKey); },
    };
  },
};
