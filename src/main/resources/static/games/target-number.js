import { el, sfx, flash, floatText, byLevel } from '../js/game-kit.js';
import { createBoard, F } from './data/number-combine.js';

const PUZZLES = 3;
const PUZZLE_SEC = 35;
const BIGS = [25, 50, 75, 100];

const STYLE = `
.tn { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 12px; justify-content: center; }
.tn-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.tn-target { flex: 1; text-align: center; padding: 10px 12px 12px; border-radius: var(--bf-radius-lg); background: var(--bf-accent); color: #fff;
  box-shadow: 0 5px 0 rgba(0,0,0,.18); }
.tn-target small { display: block; font-size: 12px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; opacity: .85; }
.tn-target b { display: block; font-family: var(--bf-font-display); font-size: clamp(44px, 13vw, 64px); line-height: 1; font-variant-numeric: tabular-nums; }
.tn-target.hit { background: var(--bf-success); }
.tn-pips { display: flex; justify-content: center; gap: 6px; }
.tn-pips i { width: 26px; height: 6px; border-radius: 99px; background: var(--bf-border); transition: background .2s; }
.tn-pips i.done { background: var(--bf-accent); } .tn-pips i.now { background: var(--bf-accent-soft); outline: 2px solid var(--bf-accent); }
.tn-near { min-height: 22px; text-align: center; font-size: 15px; font-weight: 600; color: var(--bf-text-muted); font-variant-numeric: tabular-nums; }
.tn-near b { color: var(--bf-text); }
.tn-near.bad { color: var(--bf-danger); } .tn-near.good { color: var(--bf-success); }
.tn-actions { display: grid; grid-template-columns: 1fr 1fr 1.6fr; gap: 10px; }
.tn-actions .bf-btn { padding: 12px 8px; font-size: 15px; min-height: 48px; white-space: nowrap; }
.tn .cb-card.near { box-shadow: 0 4px 0 var(--bf-border), 0 0 0 3px var(--bf-accent-soft); }
.tn .cb-card.win { background: var(--bf-success); color: #fff; }
`;

/** Build a target by randomly combining k of the tiles (positive whole numbers only), so it's always reachable. */
function makeTarget(rng, tiles, k, lo, hi) {
  const ops = ['+', '-', '*', '/'];
  for (let attempt = 0; attempt < 800; attempt++) {
    let pool = rng.shuffle(tiles).slice(0, k).map((v) => ({ v, e: String(v), p: 3 }));
    let ok = true;
    while (pool.length > 1 && ok) {
      pool = rng.shuffle(pool);
      const a = pool.pop(), b = pool.pop();
      const [x, y] = a.v >= b.v ? [a, b] : [b, a];
      let res = null;
      for (const op of rng.shuffle(ops)) {
        if (op === '+') res = { v: x.v + y.v, e: `${x.e} + ${y.e}`, p: 1 };
        else if (op === '-' && x.v - y.v > 0 && x.v !== 2 * y.v) res = { v: x.v - y.v, e: `${x.e} − ${y.p <= 1 ? `(${y.e})` : y.e}`, p: 1 };
        else if (op === '*' && y.v > 1) res = { v: x.v * y.v, e: `${x.p < 2 ? `(${x.e})` : x.e} × ${y.p < 2 ? `(${y.e})` : y.e}`, p: 2 };
        else if (op === '/' && y.v > 1 && x.v % y.v === 0) res = { v: x.v / y.v, e: `${x.p < 2 ? `(${x.e})` : x.e} ÷ ${y.p < 3 ? `(${y.e})` : y.e}`, p: 2 };
        else continue;
        break;
      }
      if (!res) ok = false; else pool.push(res);
    }
    if (!ok) continue;
    const t = pool[0];
    if (t.v >= lo && t.v <= hi && !tiles.includes(t.v)) return { target: t.v, expr: t.e };
  }
  return null;
}

export default {
  id: 'target-number',
  title: 'Target Number',
  category: 'MATH',
  durationSec: 105,
  scoreScale: 350,
  howTo: [
    'Combine tiles with + − × ÷ to hit the 3-digit target.',
    'Tap a tile, an operator, then another tile. You don’t have to use them all.',
    'Can’t get it exactly? Lock in your closest number before time runs out.',
  ],
  mount(root, ctx) {
    const L = ctx.level, rng = ctx.rng;
    let score = 0, puzzle = 0, cur = null, busy = false, timer = null, exact = 0, closeness = 0;
    const timeouts = new Set();
    const later = (fn, ms) => { const t = setTimeout(() => { timeouts.delete(t); fn(); }, ms); timeouts.add(t); };

    const targetNum = el('b', {}, '000');
    const target = el('div', { class: 'tn-target' }, el('small', {}, 'Target'), targetNum);
    const pips = el('div', { class: 'tn-pips' }, Array.from({ length: PUZZLES }, () => el('i')));
    const near = el('div', { class: 'tn-near' });
    const boardWrap = el('div');
    const undoBtn = el('button', { class: 'bf-btn secondary', type: 'button', onclick: () => !busy && board.undo() }, '↶ Undo');
    const resetBtn = el('button', { class: 'bf-btn secondary', type: 'button', onclick: () => !busy && board.reset() }, '⟲ Reset');
    const lockBtn = el('button', { class: 'bf-btn', type: 'button', onclick: () => lockIn() }, 'Lock in');
    root.append(el('style', {}, STYLE), el('div', { class: 'tn' },
      el('div', { class: 'tn-head' }, target), pips, boardWrap, near, el('div', { class: 'tn-actions' }, undoBtn, resetBtn, lockBtn)));

    const board = createBoard(boardWrap, {
      values: [1, 2, 3, 4, 5, 6], columns: 3, integerOnly: true,
      cardHeight: 'clamp(58px, 13vh, 100px)', cardFont: 'clamp(28px, 8vw, 42px)',
      onChange: () => update(),
      onReject: (m) => { near.className = 'tn-near bad'; near.textContent = m; later(() => !busy && update(), 1100); },
    });

    function closest() {
      let best = null;
      for (const c of board.cards()) {
        const d = Math.abs(F.val(c.v) - cur.target);
        if (!best || d < best.d) best = { c, d };
      }
      return best;
    }

    function update() {
      if (!cur || busy) return;
      undoBtn.disabled = resetBtn.disabled = !board.canUndo();
      board.cards().forEach((c) => board.slotEl(c.slot).classList.remove('near'));
      const b = closest();
      if (b.d === 0) return solve(b.c);
      board.slotEl(b.c.slot).classList.add('near');
      near.className = 'tn-near';
      near.replaceChildren('Closest ', el('b', {}, F.val(b.c.v)), ` · ${b.d} away`);
      lockBtn.textContent = `Lock in ${F.val(b.c.v)}`;
    }

    function points(d, remaining) {
      if (d === 0) return 100 + Math.round(remaining * 2);
      if (d <= 10) return 70 - (d - 1) * 7;
      return 0;
    }

    function endPuzzle(d, value) {
      busy = true;
      timer?.stop();
      board.lock(true);
      const remaining = timer ? timer.remaining() : 0;
      const pts = points(d, remaining);
      score += pts;
      if (d === 0) exact++;
      closeness += d === 0 ? 1 : Math.max(0, 1 - d / 12) * 0.8;
      ctx.hud.setScore(score);
      pips.children[puzzle].className = 'done';
      if (d === 0) {
        sfx.correct(); target.classList.add('hit'); flash(target, 'good');
        near.className = 'tn-near good'; near.textContent = 'Bullseye!';
      } else {
        (pts > 0 ? sfx.correct : sfx.wrong)();
        flash(target, pts > 0 ? 'good' : 'bad');
        near.className = 'tn-near';
        near.replaceChildren(value != null ? `${value} is ${d} away. ` : 'Time! ', 'One way: ', el('b', {}, cur.expr));
      }
      floatText(root, pts > 0 ? `+${pts}` : '+0', { y: '18%', color: pts > 0 ? 'var(--bf-success)' : 'var(--bf-text-muted)' });
      later(() => { puzzle++; puzzle < PUZZLES ? next() : done(); }, d === 0 ? 1100 : 2600);
    }

    function solve(card) {
      board.slotEl(card.slot).classList.add('win');
      endPuzzle(0, cur.target);
    }

    function lockIn() {
      if (busy || !cur) return;
      const b = closest();
      endPuzzle(b.d, F.val(b.c.v));
    }

    function deal() {
      const bigCount = L <= 3 ? 1 : L <= 7 ? rng.int(1, 2) : rng.int(1, 3);
      const smalls = rng.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]).slice(0, 6 - bigCount);
      const tiles = rng.shuffle([...rng.shuffle(BIGS).slice(0, bigCount), ...smalls]);
      const kLo = Math.round(byLevel(L, 2, 4)), kHi = Math.round(byLevel(L, 3, 6));
      const hi = Math.round(byLevel(L, 300, 999));
      const t = makeTarget(rng, tiles, rng.int(kLo, kHi), 101, hi) || makeTarget(rng, tiles, 3, 101, 999);
      return t ? { tiles, ...t } : deal();
    }

    function next() {
      cur = deal();
      busy = false;
      target.classList.remove('hit');
      targetNum.textContent = cur.target;
      [...pips.children].forEach((p, i) => { p.className = i < puzzle ? 'done' : i === puzzle ? 'now' : ''; });
      board.setValues(cur.tiles);
      board.lock(false);
      ctx.hud.setInfo(`Puzzle ${puzzle + 1}/${PUZZLES}`);
      update();
      timer = ctx.startTimer(PUZZLE_SEC, () => { if (!busy) { const b = closest(); endPuzzle(b.d, F.val(b.c.v)); } });
    }

    function done() {
      ctx.finish({ score, accuracy: closeness / PUZZLES, stats: { exact } });
    }

    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Backspace' || e.key === 'u' || e.key === 'U') { if (!busy) board.undo(); }
      else if (e.key === 'r' || e.key === 'R') { if (!busy) board.reset(); }
      else if (e.key === 'Enter' || e.key === 'l' || e.key === 'L') lockIn();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);

    next();
    return {
      destroy() {
        window.removeEventListener('keydown', onKey);
        timeouts.forEach(clearTimeout); timeouts.clear();
        timer?.stop();
        board.destroy();
      },
    };
  },
};
