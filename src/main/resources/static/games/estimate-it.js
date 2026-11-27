import { el, keypad, sfx, flash, floatText, byLevel } from '../js/game-kit.js';

const ROUNDS = 10;
const Q_SEC = 10;

/** Estimation question for the level: { text, exact } with exact ≥ 20. */
export function makeQuestion(L, rng) {
  const r = (a, b) => rng.int(a, b);
  const kinds = [['add', 1, 2], ['mul', 1, 3], ['sub', 2, 1.5], ['pct', 2, 2], ['div', 3, 2], ['sq', 5, 1], ['sqrt', 5, 1.5], ['mix', 8, 2]]
    .filter(([, min]) => L >= min);
  let x = rng() * kinds.reduce((s, k) => s + k[2], 0), kind = kinds[0][0];
  for (const k of kinds) { x -= k[2]; if (x <= 0) { kind = k[0]; break; } }
  switch (kind) {
    case 'add': {
      const d = L <= 2 ? 2 : L <= 5 ? 3 : 4;
      const lo = 10 ** (d - 1) + 1, hi = 10 ** d - 1;
      const a = r(lo, hi), b = r(lo, hi);
      if (L >= 7 && rng.chance(0.4)) { const c = r(lo, hi); return { text: `${a} + ${b} + ${c}`, exact: a + b + c }; }
      return { text: `${a} + ${b}`, exact: a + b };
    }
    case 'sub': {
      const a = r(L <= 4 ? 200 : 1000, L <= 4 ? 999 : 9999), b = r(Math.round(a * 0.1), Math.round(a * 0.8));
      return { text: `${a} − ${b}`, exact: a - b };
    }
    case 'mul': {
      if (L <= 2) { const a = r(12, 98), b = r(3, 9); return { text: `${a} × ${b}`, exact: a * b }; }
      if (L <= 6 || rng.chance(0.5)) {
        if (rng.chance(0.4)) { const m = r(3, 9) * 10, k = r(1, 4); return { text: `${m - k} × ${m + k}`, exact: (m - k) * (m + k) }; }
        const a = r(12, 99), b = r(12, L <= 4 ? 49 : 99); return { text: `${a} × ${b}`, exact: a * b };
      }
      const a = r(102, 999), b = r(12, 99); return { text: `${a} × ${b}`, exact: a * b };
    }
    case 'pct': {
      const p = L <= 4 ? rng.pick([10, 20, 25, 50, 75, 15, 30]) : L <= 7 ? rng.pick([15, 35, 45, 12, 60, 85, 5]) : r(3, 97);
      const n = r(Math.ceil(2000 / p), Math.round(byLevel(L, 600, 9000)));
      return { text: `${p}% of ${n}`, exact: (p * n) / 100 };
    }
    case 'div': {
      const d = L <= 6 ? r(3, 9) : r(11, 49);
      const n = r(d * 20, Math.round(byLevel(L, 999, 9999)));
      return { text: `${n} ÷ ${d}`, exact: n / d };
    }
    case 'sq': { const a = r(21, L >= 8 ? 199 : 99); return { text: `${a}²`, exact: a * a }; }
    case 'sqrt': { const n = r(450, L >= 8 ? 9999 : 3000); return { text: `√${n}`, exact: Math.sqrt(n) }; }
    default: {
      const a = r(12, 99), b = r(12, 99), c = r(100, 999);
      if (rng.chance(0.5)) return { text: `${a} × ${b} + ${c}`, exact: a * b + c };
      const k = r(3, 9);
      return { text: `(${a} + ${b}) × ${k}`, exact: (a + b) * k };
    }
  }
}

/** Points for a relative error: ≤2% → 100, falling linearly to 0 at 25%. */
export function closenessPoints(err) {
  if (err <= 0.02) return 100;
  if (err >= 0.25) return 0;
  return Math.round(100 * (1 - (err - 0.02) / 0.23));
}

const fmt = (v) => (Number.isInteger(v) ? v.toLocaleString('en-US') : v.toLocaleString('en-US', { maximumFractionDigits: 1, minimumFractionDigits: 1 }));

const STYLE = `
.ei { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 10px; }
.ei-main { flex: 1; min-height: 0; display: flex; flex-direction: column; justify-content: center; gap: 10px; }
.ei-q { text-align: center; padding: 16px 12px; }
.ei-q small { display: block; font-size: 12px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: var(--bf-text-muted); margin-bottom: 4px; }
.ei-q .bf-prompt { font-variant-numeric: tabular-nums; animation: ei-in .3s var(--bf-ease); }
.ei-res { min-height: 74px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; text-align: center; }
.ei-verdict { font-family: var(--bf-font-display); font-weight: 800; font-size: 20px; line-height: 1; }
.ei-verdict.v0 { color: var(--bf-success); } .ei-verdict.v1 { color: var(--bf-accent); } .ei-verdict.v2 { color: var(--bf-gold); } .ei-verdict.v3 { color: var(--bf-danger); }
.ei-nums { font-size: 14px; color: var(--bf-text-muted); font-variant-numeric: tabular-nums; }
.ei-nums b { color: var(--bf-text); font-size: 16px; }
.ei-bar { position: relative; width: min(100%, 320px); height: 10px; border-radius: 99px;
  background: linear-gradient(90deg, var(--bf-danger-soft), var(--bf-success-soft) 42%, var(--bf-success) 50%, var(--bf-success-soft) 58%, var(--bf-danger-soft)); }
.ei-bar i { position: absolute; top: 50%; width: 16px; height: 16px; margin: -8px 0 0 -8px; border-radius: 50%; background: var(--bf-text); border: 3px solid var(--bf-surface);
  box-shadow: var(--bf-shadow); transition: left .45s var(--bf-ease); }
.ei-bar::after { content: ''; position: absolute; left: 50%; top: -4px; bottom: -4px; width: 2px; margin-left: -1px; background: var(--bf-success); border-radius: 2px; }
.ei-hint { text-align: center; font-size: 13px; color: var(--bf-text-muted); }
.ei-pad .bf-key { min-height: 46px; } .ei-pad .bf-display { min-height: 46px; }
.ei-pad .bf-display { display: flex; align-items: center; justify-content: center; gap: .35em; }
.ei-pad .bf-display::before { content: '≈'; color: var(--bf-text-muted); font-weight: 600; }
@keyframes ei-in { from { opacity: 0; transform: scale(.92); } to { opacity: 1; transform: none; } }
`;

export default {
  id: 'estimate-it',
  title: 'Estimate It',
  category: 'MATH',
  durationSec: 90,
  scoreScale: 800,
  howTo: [
    'No time for exact maths: estimate!',
    'Type your best guess. Within 2% scores full points.',
    'Quick answers earn a bonus. 10 rounds.',
  ],
  mount(root, ctx) {
    const L = ctx.level, rng = ctx.rng;
    let round = 0, score = 0, totalErr = 0, accPts = 0, good = 0, q = null, busy = true, over = false, timer = null, askedAt = 0;
    const timeouts = new Set();
    const later = (fn, ms) => { const t = setTimeout(() => { timeouts.delete(t); fn(); }, ms); timeouts.add(t); };

    const prompt = el('div', { class: 'bf-prompt' }, '');
    const res = el('div', { class: 'ei-res' }, el('div', { class: 'ei-hint' }, 'Round to friendly numbers, then adjust.'));
    const padWrap = el('div', { class: 'ei-pad' });
    root.append(el('style', {}, STYLE), el('div', { class: 'ei' },
      el('div', { class: 'ei-main' }, el('div', { class: 'ei-q bf-card' }, el('small', {}, 'Roughly how much is'), prompt), res), padWrap));

    const pad = keypad(padWrap, { maxLength: 7, submitLabel: 'OK', onSubmit: (v) => submit(Number(v)) });

    function ask() {
      do { q = makeQuestion(L, rng); } while (q.exact < 20);
      prompt.textContent = q.text;
      prompt.style.animation = 'none'; void prompt.offsetWidth; prompt.style.animation = '';
      res.replaceChildren(el('div', { class: 'ei-hint' }, round === 0 ? 'Round to friendly numbers, then adjust.' : `Question ${round + 1} of ${ROUNDS}`));
      pad.clear();
      ctx.hud.setInfo(`${round + 1}/${ROUNDS}`);
      askedAt = performance.now();
      busy = false;
      timer = ctx.startTimer(Q_SEC, () => { if (!busy) submit(pad.value ? Number(pad.value) : null); });
    }

    function submit(guess) {
      if (busy || over || ctx.isPaused()) return;
      busy = true;
      timer?.stop();
      const secs = (performance.now() - askedAt) / 1000;
      const err = guess == null ? 1 : Math.abs(guess - q.exact) / q.exact;
      let pts = closenessPoints(err);
      accPts += pts;
      if (pts > 0) pts += Math.round(Math.max(0, (Q_SEC - secs) / Q_SEC) * 20 * (pts / 100));
      score += pts; totalErr += Math.min(1, err);
      if (err <= 0.1) good++;
      ctx.hud.setScore(score);
      const tier = err <= 0.02 ? 0 : err <= 0.08 ? 1 : err <= 0.25 ? 2 : 3;
      const verdict = guess == null ? 'Time’s up!' : ['Bullseye!', 'Very close!', 'In the ballpark', 'Way off'][tier];
      (tier <= 2 && guess != null ? sfx.correct : sfx.wrong)();
      flash(pad.display, tier <= 1 ? 'good' : 'bad');
      if (pts) floatText(root, `+${pts}`, { y: '14%' });
      const signed = guess == null ? 0 : (guess - q.exact) / q.exact;
      const marker = el('i', { style: { left: '50%' } });
      res.replaceChildren(
        el('div', { class: `ei-verdict v${guess == null ? 3 : tier}` }, verdict),
        el('div', { class: 'ei-nums' }, 'Exact ', el('b', {}, fmt(q.exact)),
          guess == null ? '' : ['  ·  You ', el('b', {}, fmt(guess)), `  ·  ${(err * 100).toFixed(err < 0.1 ? 1 : 0)}% ${signed >= 0 ? 'over' : 'under'}`]),
        guess == null ? null : el('div', { class: 'ei-bar' }, marker));
      if (guess != null) requestAnimationFrame(() => { marker.style.left = `${50 + Math.max(-1, Math.min(1, signed / 0.3)) * 50}%`; });
      round++;
      later(() => (round >= ROUNDS ? end() : ask()), 1900);
    }

    function end() {
      if (over) return;
      over = true;
      ctx.finish({ score, accuracy: round ? accPts / (round * 100) : 0, stats: { closeAnswers: good } });
    }

    ask();
    return {
      destroy() {
        timer?.stop();
        timeouts.forEach(clearTimeout); timeouts.clear();
        pad.destroy();
      },
    };
  },
};
