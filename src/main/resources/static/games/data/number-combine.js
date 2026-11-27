// Shared by make-24 and target-number: exact fraction arithmetic + a "tap card, operator, card" board.
import { el, sfx, flash } from '../../js/game-kit.js';

// ---------------- exact fractions ----------------
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
export function frac(n, d = 1) {
  if (d < 0) { n = -n; d = -d; }
  const g = gcd(n, d);
  return { n: n / g, d: d / g };
}
export const F = {
  add: (a, b) => frac(a.n * b.d + b.n * a.d, a.d * b.d),
  sub: (a, b) => frac(a.n * b.d - b.n * a.d, a.d * b.d),
  mul: (a, b) => frac(a.n * b.n, a.d * b.d),
  div: (a, b) => (b.n === 0 ? null : frac(a.n * b.d, a.d * b.n)),
  eq: (a, b) => a.n === b.n && a.d === b.d,
  isInt: (a) => a.d === 1,
  val: (a) => a.n / a.d,
  str: (a) => (a.d === 1 ? String(a.n) : `${a.n}/${a.d}`),
};
export const OPS = [
  { k: '+', label: '+', fn: F.add },
  { k: '-', label: '−', fn: F.sub },
  { k: '*', label: '×', fn: F.mul },
  { k: '/', label: '÷', fn: F.div },
];

/** Render a fraction value as DOM (stacked when not whole). */
export function fracNode(f) {
  if (f.d === 1) return el('span', { class: 'cb-int' }, (f.n < 0 ? '−' : '') + Math.abs(f.n));
  return el('span', { class: 'cb-frac' },
    f.n < 0 ? el('span', { class: 'cb-neg' }, '−') : null,
    el('span', { class: 'cb-fr' }, el('span', { class: 'cb-num' }, Math.abs(f.n)), el('span', { class: 'cb-den' }, f.d)));
}

const STYLE = `
.cb-board { display: flex; flex-direction: column; gap: 12px; }
.cb-cards { display: grid; gap: 10px; }
.cb-card { position: relative; border: 0; border-radius: var(--bf-radius); background: var(--bf-surface); color: var(--bf-text);
  box-shadow: 0 4px 0 var(--bf-border), var(--bf-shadow); display: grid; place-items: center; cursor: pointer; user-select: none;
  font-family: var(--bf-font-display); font-weight: 800; font-variant-numeric: tabular-nums; line-height: 1;
  transition: transform .12s var(--bf-ease), background .15s, color .15s, opacity .2s, box-shadow .15s; padding: 4px; min-width: 0; }
.cb-card:active { transform: translateY(3px); }
.cb-card.sel { background: var(--bf-accent); color: #fff; box-shadow: 0 4px 0 rgba(0,0,0,.25); transform: translateY(-2px); }
.cb-card.gone { opacity: 0; transform: scale(.6); pointer-events: none; }
.cb-card.fresh { animation: cb-pop .32s var(--bf-ease); }
.cb-card .cb-k { position: absolute; top: 5px; left: 8px; font: 600 11px var(--bf-font-body); color: var(--bf-text-muted); opacity: .7; }
.cb-card.sel .cb-k { color: #fff; }
.cb-frac { display: inline-flex; align-items: center; gap: 2px; }
.cb-fr { display: inline-flex; flex-direction: column; align-items: center; font-size: .62em; }
.cb-num { border-bottom: .09em solid currentColor; padding: 0 .12em .04em; }
.cb-den { padding: .04em .12em 0; }
.cb-ops { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
.cb-op { min-height: 52px; border: 2px solid var(--bf-border); border-radius: var(--bf-radius); background: var(--bf-surface-2); color: var(--bf-text);
  font-size: 28px; font-weight: 800; cursor: pointer; transition: transform .08s, background .15s, color .15s, border-color .15s; }
.cb-op:active { transform: translateY(2px); }
.cb-op.sel { background: var(--bf-accent-soft); border-color: var(--bf-accent); color: var(--bf-accent); }
.cb-board.locked { pointer-events: none; }
@keyframes cb-pop { 0% { transform: scale(.5); } 60% { transform: scale(1.08); } 100% { transform: scale(1); } }
`;

/**
 * createBoard(container, { values, integerOnly, columns, cardHeight, onChange(cards), onReject(msg) })
 * cards: [{ slot, v (fraction), expr }]   returns { reset, undo, setValues, cards(), lock(bool), destroy() }
 */
export function createBoard(container, opts) {
  const { integerOnly = false, columns = 4, cardHeight = 'clamp(64px, 16vh, 110px)', cardFont = 'clamp(30px, 9vw, 46px)',
    onChange = () => {}, onReject = () => {} } = opts;
  let start = [], cards = [], history = [], first = null, op = null, locked = false;

  const style = el('style', {}, STYLE);
  const grid = el('div', { class: 'cb-cards', style: { gridTemplateColumns: `repeat(${columns}, 1fr)` } });
  const opBtns = OPS.map((o) => el('button', { class: 'cb-op', type: 'button', 'aria-label': o.label,
    onpointerdown: (e) => { e.preventDefault(); pickOp(o); } }, o.label));
  const ops = el('div', { class: 'cb-ops' }, opBtns);
  const board = el('div', { class: 'cb-board' }, style, grid, ops);
  container.append(board);
  let slotEls = [];

  function render(freshSlot = -1) {
    slotEls.forEach((s, i) => {
      const c = cards.find((x) => x.slot === i);
      s.classList.toggle('gone', !c);
      s.classList.toggle('sel', !!c && first === c.slot);
      if (c) {
        s.replaceChildren(el('span', { class: 'cb-k' }, i + 1), fracNode(c.v));
        if (i === freshSlot) { s.classList.remove('fresh'); void s.offsetWidth; s.classList.add('fresh'); }
      }
    });
    opBtns.forEach((b, i) => b.classList.toggle('sel', op === OPS[i]));
  }

  function setValues(values) {
    start = values.map((v, i) => ({ slot: i, v: typeof v === 'number' ? frac(v) : v, expr: String(v) }));
    slotEls = start.map((c) => el('button', { class: 'cb-card', type: 'button', style: { height: cardHeight, fontSize: cardFont },
      onpointerdown: (e) => { e.preventDefault(); tapCard(c.slot); } }));
    grid.replaceChildren(...slotEls);
    reset(true);
  }
  function reset(silent) {
    cards = start.map((c) => ({ ...c })); history = []; first = null; op = null;
    render();
    slotEls.forEach((s) => { s.classList.remove('fresh'); void s.offsetWidth; s.classList.add('fresh'); });
    if (!silent) { sfx.tap(); onChange(cards); }
  }
  function undo() {
    if (!history.length) return;
    cards = history.pop(); first = null; op = null; sfx.tap(); render(); onChange(cards);
  }
  function tapCard(slot) {
    if (locked || !cards.find((c) => c.slot === slot)) return;
    if (first === null) { first = slot; sfx.tap(); return render(); }
    if (first === slot) { first = null; op = null; sfx.tap(); return render(); }
    if (!op) { first = slot; sfx.tap(); return render(); }
    combine(first, op, slot);
  }
  function pickOp(o) {
    if (locked) return;
    if (first === null) { flash(grid, 'bad'); return; }
    op = op === o ? null : o; sfx.tap(); render();
  }
  function combine(aSlot, o, bSlot) {
    const a = cards.find((c) => c.slot === aSlot), b = cards.find((c) => c.slot === bSlot);
    const v = o.fn(a.v, b.v);
    const bad = (msg) => { sfx.wrong(); flash(slotEls[bSlot], 'bad'); onReject(msg); op = null; render(); };
    if (!v) return bad('Can’t divide by zero');
    if (integerOnly && !F.isInt(v)) return bad('Must divide exactly');
    if (integerOnly && v.n <= 0) return bad('Keep numbers positive');
    history.push(cards.map((c) => ({ ...c })));
    const P = o.k === '+' || o.k === '-' ? 1 : 2, strict = o.k === '-' || o.k === '/';
    const le = (a.prec ?? 3) < P ? `(${a.expr})` : a.expr;
    const re = (b.prec ?? 3) < P || (strict && (b.prec ?? 3) === P) ? `(${b.expr})` : b.expr;
    cards = cards.filter((c) => c.slot !== aSlot).map((c) => (c.slot === bSlot
      ? { slot: bSlot, v, expr: `${le} ${o.label} ${re}`, prec: P } : c));
    first = bSlot; op = null;   // keep the result selected: chaining feels natural
    if (cards.length === 1) first = null;
    sfx.tap();
    render(bSlot);
    onChange(cards);
  }

  const keyMap = { '+': OPS[0], '-': OPS[1], '*': OPS[2], x: OPS[2], X: OPS[2], '/': OPS[3], '÷': OPS[3] };
  const onKey = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || locked) return;
    const n = Number(e.key);
    if (Number.isInteger(n) && n >= 1 && n <= slotEls.length) tapCard(n - 1);
    else if (keyMap[e.key]) pickOp(keyMap[e.key]);
    else if (e.key === 'Escape') { first = null; op = null; render(); }
    else return;
    e.preventDefault();
  };
  window.addEventListener('keydown', onKey);

  setValues(opts.values);
  return {
    reset: () => reset(false), undo, setValues,
    cards: () => cards,
    canUndo: () => history.length > 0,
    lock(b) { locked = !!b; board.classList.toggle('locked', locked); if (b) { first = null; op = null; render(); } },
    flashCard(slot, kind) { if (slotEls[slot]) flash(slotEls[slot], kind); },
    slotEl: (slot) => slotEls[slot],
    destroy() { window.removeEventListener('keydown', onKey); board.remove(); },
  };
}
