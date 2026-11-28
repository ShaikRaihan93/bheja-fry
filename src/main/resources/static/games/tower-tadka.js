// Tower Tadka: a Tower-of-London style planning puzzle. Three pegs hold 3, 2 and 1 laddoos;
// rebuild the target arrangement in as few moves as possible (optimal found by BFS).
import { el, sfx, flash, floatText, byLevel } from '../js/game-kit.js';

const CAP = [3, 2, 1];
const COLORS = ['#E5484D', '#22A06B', '#3E7BFA'];        // fixed high-contrast laddoo colours (read on light + dark)
const NAMES = ['red', 'green', 'blue'];
// a small white garnish on each laddoo so colours are not the only cue
const GARNISH = [
  '<circle cx="12" cy="12" r="3.2" fill="#fff"/>',
  '<path d="M12 7.5 L16.5 12 L12 16.5 L7.5 12 Z" fill="#fff"/>',
  '<rect x="7" y="10.4" width="10" height="3.2" rx="1.6" fill="#fff"/>',
];
const ROWS = 4.4;          // board height in "slot rows": 1 lift row + 3 slots + base
const D = 16;              // laddoo diameter, % of board width
const RATIO = 0.78;        // board height / width
const PEG_X = [1 / 6, 3 / 6, 5 / 6];

const key = (s) => s.map((p) => p.join('')).join('|');
function neighbours(s) {
  const out = [];
  for (let f = 0; f < 3; f++) for (let t = 0; t < 3; t++) {
    if (f === t || !s[f].length || s[t].length >= CAP[t]) continue;
    const n = s.map((p) => p.slice()); n[t].push(n[f].pop()); out.push(n);
  }
  return out;
}
function bfs(start) {
  const dist = new Map([[key(start), 0]]);
  const states = [start];
  for (let qi = 0; qi < states.length; qi++) {
    const s = states[qi], d = dist.get(key(s));
    for (const n of neighbours(s)) { const k = key(n); if (!dist.has(k)) { dist.set(k, d + 1); states.push(n); } }
  }
  return { dist, states };
}
const ALL_STATES = bfs([[0, 1, 2], [], []]).states;      // all 36 arrangements

function makeClock(ctx) {
  const tasks = new Set();
  let raf = 0, last = performance.now(), t = 0, dead = false;
  const loop = (now) => {
    if (dead) return;
    const dt = Math.min(250, now - last); last = now;
    if (!ctx.isPaused()) {
      t += dt;
      for (const task of [...tasks]) if (t >= task.at) { tasks.delete(task); task.fn(); }
    }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return {
    now: () => t + (ctx.isPaused() ? 0 : Math.min(250, performance.now() - last)),
    after(ms, fn) { const task = { at: t + ms, fn }; tasks.add(task); return task; },
    destroy() { dead = true; cancelAnimationFrame(raf); tasks.clear(); },
  };
}

const CSS = `
.tt { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 12px; }
.tt-top { display: flex; align-items: center; gap: 12px; }
.tt-goal { flex: none; width: clamp(104px, 32%, 150px); background: var(--bf-surface); border-radius: var(--bf-radius); box-shadow: var(--bf-shadow);
  padding: 6px 8px 8px; }
.tt-goal small { display: block; text-align: center; font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase;
  color: var(--bf-text-muted); margin-bottom: 2px; }
.tt-meta { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 8px; }
.tt-moves { display: flex; gap: 8px; }
.tt-stat { flex: 1; background: var(--bf-surface); border-radius: var(--bf-radius-sm); box-shadow: var(--bf-shadow); padding: 6px 8px; text-align: center; }
.tt-stat b { display: block; font-family: var(--bf-font-display); font-size: 24px; line-height: 1.1; font-variant-numeric: tabular-nums; }
.tt-stat small { font-size: 11px; color: var(--bf-text-muted); font-weight: 600; }
.tt-stat.over b { color: var(--bf-danger); }
.tt-reset { min-height: 44px; padding: 8px 14px; font-size: 14px; }
.tt-wrap { flex: 1; min-height: 0; container-type: size; display: grid; place-items: center; }
.tt-board { position: relative; width: min(100cqw, calc(100cqh / ${RATIO}), 460px); aspect-ratio: 1 / ${RATIO};
  transition: opacity .25s var(--bf-ease), transform .25s var(--bf-ease); }
.tt-goal .tt-board { width: 100%; }
.tt-board.fade { opacity: 0; transform: scale(.96); }
.tt-zone { position: absolute; top: 0; height: 100%; width: 33.333%; border: 0; padding: 0; background: transparent; cursor: pointer;
  border-radius: var(--bf-radius); touch-action: manipulation; transition: background .15s; }
.tt-zone.sel { background: color-mix(in srgb, var(--bf-accent, var(--bf-primary)) 12%, transparent); box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--bf-accent, var(--bf-primary)) 35%, transparent); }
.tt-zone:focus-visible { outline: 3px solid var(--bf-accent); outline-offset: -3px; }
.tt-rod { position: absolute; width: 3.2%; margin-left: -1.6%; border-radius: 99px 99px 0 0; background: var(--bf-border); pointer-events: none; }
.tt-base { position: absolute; left: 3%; right: 3%; top: ${(4 / ROWS) * 100}%; height: 6%; border-radius: 99px; background: var(--bf-border); pointer-events: none; }
.tt-cap { position: absolute; top: ${(4 / ROWS) * 100 + 7}%; width: 20%; margin-left: -10%; text-align: center; font-size: 11px; font-weight: 700;
  color: var(--bf-text-muted); pointer-events: none; }
.tt-goal .tt-cap { display: none; }
.tt-ball { position: absolute; width: ${D}%; aspect-ratio: 1; border-radius: 50%; pointer-events: none;
  box-shadow: inset -3px -4px 0 rgba(0,0,0,.18), inset 3px 3px 0 rgba(255,255,255,.25), 0 3px 6px rgba(0,0,0,.18);
  transition: left .16s var(--bf-ease), top .16s var(--bf-ease), transform .16s; }
.tt-ball svg { width: 100%; height: 100%; display: block; }
.tt-ball.up { transform: scale(1.08); }
.tt-goal .tt-ball { transition: none; box-shadow: inset -2px -2px 0 rgba(0,0,0,.18); }
.tt-board.shake { animation: bf-shake .35s var(--bf-ease); }
.tt-msg { position: absolute; left: 50%; top: 2%; transform: translateX(-50%); font-family: var(--bf-font-display); font-weight: 800;
  font-size: clamp(18px, 6cqw, 26px); white-space: nowrap; pointer-events: none; animation: tt-in .3s var(--bf-ease); }
@keyframes tt-in { from { opacity: 0; transform: translate(-50%, 8px); } to { opacity: 1; transform: translate(-50%, 0); } }
`;

export default {
  id: 'tower-tadka',
  title: 'Tower Tadka',
  category: 'EXECUTIVE',
  durationSec: 90,
  scoreScale: 1600,
  howTo: [
    'Rebuild the target stack shown top-left. Pegs hold 3, 2 and 1 laddoo.',
    'Tap a peg to lift its top laddoo, then tap another peg to drop it (or keys 1, 2, 3).',
    'Plan first: solving in the fewest moves scores big.',
  ],
  mount(root, ctx) {
    const { level: L, rng } = ctx;
    const lo = Math.round(byLevel(L, 2, 6));
    const hi = Math.round(byLevel(L, 3, 8));
    const clock = makeClock(ctx);

    root.append(el('style', {}, CSS));

    // ---- board rendering ----
    const rowTop = (r) => ((r + 0.05) / ROWS) * 100;
    const ballPos = (peg, slot) => ({ left: `${PEG_X[peg] * 100 - D / 2}%`, top: `${rowTop(slot < 0 ? 0 : 3 - slot)}%` });
    const makeBall = (id) => el('div', { class: 'tt-ball', style: { background: COLORS[id] },
      html: `<svg viewBox="0 0 24 24">${GARNISH[id]}</svg>` });
    function makeBoard(withZones) {
      const board = el('div', { class: 'tt-board' });
      // tap zones go first so the "selected" highlight is drawn behind the rods, labels and laddoos
      const zones = withZones ? [0, 1, 2].map((p) => {
        const z = el('button', { class: 'tt-zone', type: 'button', 'aria-label': `Peg ${p + 1}`, style: { left: `${p * 33.333}%` },
          onpointerdown: (e) => { e.preventDefault(); tapPeg(p); } });
        board.append(z); return z;
      }) : [];
      for (let p = 0; p < 3; p++) {
        const top = ((4 - CAP[p] - 0.2) / ROWS) * 100;
        board.append(el('div', { class: 'tt-rod', style: { left: `${PEG_X[p] * 100}%`, top: `${top}%`, height: `${(4 / ROWS) * 100 - top}%` } }));
        board.append(el('div', { class: 'tt-cap', style: { left: `${PEG_X[p] * 100}%` } }, `holds ${CAP[p]}`));
      }
      board.append(el('div', { class: 'tt-base' }));
      const balls = [0, 1, 2].map((id) => { const b = makeBall(id); board.append(b); return b; });
      return { board, zones, balls };
    }
    const place = (balls, s) => s.forEach((peg, p) => peg.forEach((id, slot) => Object.assign(balls[id].style, ballPos(p, slot))));

    // ---- layout ----
    const goalSlot = el('div', { class: 'tt-goal' }, el('small', {}, 'Target'));
    const movesEl = el('b', {}, '0'), bestEl = el('b', {}, '–');
    const movesBox = el('div', { class: 'tt-stat' }, movesEl, el('small', {}, 'Moves'));
    const resetBtn = el('button', { class: 'bf-btn secondary tt-reset', type: 'button',
      onpointerdown: (e) => { e.preventDefault(); reset(); } }, '↺ Start over');
    const meta = el('div', { class: 'tt-meta' },
      el('div', { class: 'tt-moves' }, movesBox, el('div', { class: 'tt-stat' }, bestEl, el('small', {}, 'Best possible'))), resetBtn);
    const wrap = el('div', { class: 'tt-wrap' });
    root.append(el('div', { class: 'tt' }, el('div', { class: 'tt-top' }, goalSlot, meta), wrap));

    // ---- puzzle state ----
    let main = null, goal = null;
    let start, target, state, optimal, moves, lifted, firstMoveAt, shownAt, locked = true, done = false;
    let score = 0, puzzles = 0, solved = 0, perfect = 0, effSum = 0, planSum = 0, lastKey = '';

    function newPuzzle() {
      let cands = [];
      for (let tries = 0; tries < 50 && !cands.length; tries++) {
        start = rng.pick(ALL_STATES);
        const { dist, states } = bfs(start);
        cands = states.filter((s) => { const d = dist.get(key(s)); return d >= lo && d <= hi && key(s) !== lastKey; });
        if (cands.length) { target = rng.pick(cands); optimal = dist.get(key(target)); }
      }
      lastKey = key(target);
      state = start.map((p) => p.slice());
      moves = 0; lifted = -1; firstMoveAt = null;
      main = makeBoard(true);
      goal = makeBoard(false);
      place(main.balls, state); place(goal.balls, target);
      main.board.classList.add('fade');
      wrap.replaceChildren(main.board);
      goalSlot.replaceChildren(goalSlot.firstChild || el('small', {}, 'Target'), goal.board);
      requestAnimationFrame(() => requestAnimationFrame(() => main && main.board.classList.remove('fade')));
      bestEl.textContent = optimal;
      updateMoves();
      ctx.hud.setInfo(`Puzzle ${puzzles + 1}`);
      shownAt = clock.now();
      locked = false;
    }

    const maxMoves = () => optimal * 2 + 4;
    function updateMoves() {
      movesEl.textContent = moves;
      movesBox.classList.toggle('over', moves > optimal);
    }
    function showMsg(text, color) {
      const m = el('div', { class: 'tt-msg', style: { color } }, text);
      main.board.append(m);
    }
    function setLift(p) {
      if (lifted >= 0) main.zones[lifted].classList.remove('sel');
      lifted = p;
      main.balls.forEach((b) => b.classList.remove('up'));
      place(main.balls, state);
      if (p >= 0) {
        main.zones[p].classList.add('sel');
        const id = state[p][state[p].length - 1];
        Object.assign(main.balls[id].style, ballPos(p, -1));
        main.balls[id].classList.add('up');
      }
    }

    function tapPeg(p) {
      if (locked || done || ctx.isPaused()) return;
      if (lifted < 0) {
        if (!state[p].length) { flash(main.zones[p], 'bad'); return; }
        if (firstMoveAt == null) firstMoveAt = clock.now();
        sfx.tap();
        setLift(p);
        return;
      }
      if (p === lifted) { sfx.tap(); setLift(-1); return; }
      if (state[p].length >= CAP[p]) { sfx.wrong(); main.board.classList.remove('shake'); void main.board.offsetWidth; main.board.classList.add('shake'); return; }
      // move: slide across in the lift row, then drop
      const from = lifted;
      const id = state[from].pop();
      state[p].push(id);
      main.zones[from].classList.remove('sel');
      lifted = -1;
      moves++;
      updateMoves();
      sfx.tap();
      const ball = main.balls[id];
      Object.assign(ball.style, ballPos(p, -1));
      const thisMain = main;
      clock.after(130, () => { if (main !== thisMain) return; ball.classList.remove('up'); place(main.balls, state); });
      if (key(state) === key(target)) solve();
      else if (moves >= maxMoves()) fail();
    }

    function solve() {
      locked = true;
      puzzles++; solved++;
      const eff = optimal / moves;
      effSum += eff;
      let pts = Math.round(optimal * 30 * eff);
      const isPerfect = moves === optimal;
      let label = 'Solved!';
      if (isPerfect) {
        perfect++;
        const planSec = Math.max(0, ((firstMoveAt ?? clock.now()) - shownAt) / 1000);
        planSum += planSec;
        const plan = Math.min(30, Math.round(planSec * 10));
        pts += 40 + plan;
        label = plan >= 15 ? 'Perfect plan!' : 'Perfect!';
      }
      score += pts;
      ctx.hud.setScore(score);
      clock.after(170, () => {
        sfx.correct();
        flash(main.board, 'good');
        showMsg(label, isPerfect ? 'var(--bf-success)' : 'var(--bf-accent)');
        floatText(root, '+' + pts, { y: '55%' });
      });
      clock.after(1000, next);
    }
    function fail() {
      locked = true;
      puzzles++;
      clock.after(170, () => { sfx.wrong(); showMsg('Too many moves', 'var(--bf-danger)'); });
      clock.after(1100, next);
    }
    function next() {
      if (done) return;
      main.board.classList.add('fade');
      clock.after(220, () => { if (!done) newPuzzle(); });
    }
    function reset() {
      if (locked || done || ctx.isPaused() || moves === 0) return;
      sfx.tap();
      state = start.map((p) => p.slice());
      setLift(-1);
    }

    function end() {
      if (done) return;
      done = true;
      // an unfinished puzzle with moves on the board counts as attempted
      const attempted = puzzles + (moves > 0 && !locked ? 1 : 0);
      ctx.finish({
        score,
        accuracy: attempted ? effSum / attempted : 0,
        stats: { puzzles: attempted, solved, perfect, avgPlanSec: perfect ? Math.round((planSum / perfect) * 10) / 10 : 0 },
      });
    }

    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (['1', '2', '3'].includes(e.key)) tapPeg(Number(e.key) - 1);
      else if (e.key === 'r' || e.key === 'R' || e.key === 'Backspace') reset();
      else if (e.key === 'Escape' && lifted >= 0 && !locked) setLift(-1);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);

    ctx.hud.setScore(0);
    newPuzzle();
    const timer = ctx.startTimer(90, end);

    return {
      destroy() {
        done = true;
        clock.destroy();
        timer.stop();
        window.removeEventListener('keydown', onKey);
      },
    };
  },
};
