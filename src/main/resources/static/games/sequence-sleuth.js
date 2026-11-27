import { el, keypad, sfx, flash, floatText, byLevel } from '../js/game-kit.js';

const ROUNDS = 10;
const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97, 101, 103, 107, 109, 113];
const sup2 = (n) => `${n}²`;

/** Sequence families: minLevel, weight and a generator returning { terms, ans, rule }. */
const FAMILIES = [
  { id: 'arith', min: 1, max: 6, w: 3, gen: (r, L) => {
    const d = r.int(2, L <= 2 ? 5 : 12) * (L >= 3 && r.chance(0.35) ? -1 : 1);
    const a = d < 0 ? r.int(-d * 6 + 1, -d * 6 + 30) : r.int(1, 20);
    const t = [0, 1, 2, 3, 4, 5].map((i) => a + i * d);
    return { terms: t.slice(0, 5), ans: t[5], rule: `${d > 0 ? '+' : '−'}${Math.abs(d)} each time` };
  } },
  { id: 'geom', min: 1, w: 2, gen: (r, L) => {
    const k = L >= 4 ? r.pick([2, 3]) : 2;
    if (L >= 5 && r.chance(0.3)) {             // halving
      const a = r.int(1, 5) * 64;
      const t = [0, 1, 2, 3, 4, 5].map((i) => a / 2 ** i);
      return { terms: t.slice(0, 5), ans: t[5], rule: 'Halve each time (÷2)' };
    }
    const a = r.int(1, k === 3 ? 3 : 5);
    const t = [0, 1, 2, 3, 4, 5].map((i) => a * k ** i);
    return { terms: t.slice(0, 5), ans: t[5], rule: `×${k} each time` };
  } },
  { id: 'squares', min: 3, w: 2, gen: (r) => {
    const n = r.int(1, 7);
    const t = [0, 1, 2, 3, 4, 5].map((i) => (n + i) ** 2);
    return { terms: t.slice(0, 5), ans: t[5], rule: `Square numbers: ${sup2(n)}, ${sup2(n + 1)}, ${sup2(n + 2)} …` };
  } },
  { id: 'grow', min: 4, w: 2, gen: (r) => {
    const a = r.int(1, 15), d0 = r.int(1, 4);
    const t = [a]; for (let i = 0; i < 5; i++) t.push(t[i] + d0 + i);
    return { terms: t.slice(0, 5), ans: t[5], rule: `Add one more each time: +${d0}, +${d0 + 1}, +${d0 + 2} …` };
  } },
  { id: 'tri', min: 5, w: 1, gen: (r) => {
    const s = r.int(1, 5);
    const t = [0, 1, 2, 3, 4, 5].map((i) => ((s + i) * (s + i + 1)) / 2);
    return { terms: t.slice(0, 5), ans: t[5], rule: 'Triangular numbers: add 1, 2, 3, 4 … in turn' };
  } },
  { id: 'primes', min: 5, w: 1, gen: (r) => {
    const s = r.int(0, 9);
    const t = PRIMES.slice(s, s + 6);
    return { terms: t.slice(0, 5), ans: t[5], rule: 'Prime numbers (only divisible by 1 and themselves)' };
  } },
  { id: 'fib', min: 5, w: 2, gen: (r) => {
    const t = [r.int(1, 6), r.int(1, 8)];
    for (let i = 2; i < 6; i++) t.push(t[i - 1] + t[i - 2]);
    return { terms: t.slice(0, 5), ans: t[5], rule: 'Add the two previous terms' };
  } },
  { id: 'alt', min: 6, w: 2, gen: (r) => {
    const up = r.int(3, 9), down = r.int(1, up - 1), a = r.int(1, 20);
    const t = [a]; for (let i = 0; i < 6; i++) t.push(t[i] + (i % 2 === 0 ? up : -down));
    return { terms: t.slice(0, 6), ans: t[6], rule: `Alternate +${up} and −${down}` };
  } },
  { id: 'weave', min: 7, w: 1.5, gen: (r) => {
    const a = r.int(1, 10), da = r.int(2, 5), b = r.int(20, 40), db = r.int(-4, 6) || 3;
    const t = []; for (let i = 0; i < 7; i++) t.push(i % 2 === 0 ? a + (i / 2) * da : b + ((i - 1) / 2) * db);
    return { terms: t.slice(0, 6), ans: t[6], rule: `Two sequences woven together: ${a}, ${a + da}, ${a + 2 * da} … (+${da}) and ${b}, ${b + db} … (${db > 0 ? '+' : '−'}${Math.abs(db)})` };
  } },
  { id: 'affine', min: 7, w: 2, gen: (r) => {
    const [m, c] = r.pick([[2, 1], [2, -1], [3, -1], [2, 2], [3, 1], [2, -2]]);
    const t = [r.int(2, 4)]; for (let i = 0; i < 5; i++) t.push(t[i] * m + c);
    return { terms: t.slice(0, 5), ans: t[5], rule: `×${m}, then ${c > 0 ? 'add' : 'subtract'} ${Math.abs(c)}` };
  } },
  { id: 'cubes', min: 7, w: 1, gen: (r) => {
    const n = r.int(1, 3);
    const t = [0, 1, 2, 3, 4, 5].map((i) => (n + i) ** 3);
    return { terms: t.slice(0, 5), ans: t[5], rule: `Cube numbers: ${n}³, ${n + 1}³, ${n + 2}³ …` };
  } },
  { id: 'quad', min: 8, w: 2.5, gen: (r) => {
    const c = r.int(2, 4), d0 = r.int(1, 6), a = r.int(1, 20);
    const t = [a]; for (let i = 0; i < 5; i++) t.push(t[i] + d0 + i * c);
    return { terms: t.slice(0, 5), ans: t[5], rule: `Differences grow by ${c}: +${d0}, +${d0 + c}, +${d0 + 2 * c} …` };
  } },
  { id: 'sqplus', min: 8, w: 1.5, gen: (r) => {
    const k = r.pick([-1, 1, 2, 3, -2]), n = r.int(1, 5);
    const t = [0, 1, 2, 3, 4, 5].map((i) => (n + i) ** 2 + k);
    return { terms: t.slice(0, 5), ans: t[5], rule: `Square numbers ${k > 0 ? 'plus' : 'minus'} ${Math.abs(k)}: ${sup2(n)}${k > 0 ? '+' : '−'}${Math.abs(k)} …` };
  } },
  { id: 'trib', min: 9, w: 1, gen: (r) => {
    const t = [r.int(0, 2), r.int(1, 3), r.int(1, 4)];
    for (let i = 3; i < 7; i++) t.push(t[i - 1] + t[i - 2] + t[i - 3]);
    return { terms: t.slice(0, 6), ans: t[6], rule: 'Add the three previous terms' };
  } },
];

export function makeSequence(L, rng, lastId) {
  const ok = FAMILIES.filter((f) => L >= f.min && L <= (f.max || 99));
  const fams = ok.length > 1 ? ok.filter((f) => f.id !== lastId) : ok;
  // newer (harder) families get extra weight at the level where they appear and after
  const w = fams.map((f) => f.w * (1 + Math.max(0, L - f.min) * 0.15) * (f.min >= L - 2 ? 1.6 : 1));
  let x = rng() * w.reduce((s, v) => s + v, 0), fam = fams[0];
  for (let i = 0; i < fams.length; i++) { x -= w[i]; if (x <= 0) { fam = fams[i]; break; } }
  for (let tries = 0; tries < 30; tries++) {
    const s = fam.gen(rng, L);
    const all = [...s.terms, s.ans];
    if (all.every((v, i) => Number.isInteger(v) && v >= 0 && (i === 0 || v !== all[i - 1])) && s.ans < 100000) return { ...s, id: fam.id };
  }
  return { ...FAMILIES[0].gen(rng, 1), id: 'arith' };
}

function distractors(seq, rng) {
  const t = seq.terms, last = t[t.length - 1], prev = t[t.length - 2], ans = seq.ans;
  const step = Math.max(1, Math.round(Math.abs(ans - last) / 4));
  const cands = [last + (last - prev), ans + step, ans - step, ans + 1, ans - 1, ans + 2, ans - 2, ans + 10, last + (ans - last) * 2, ans * 2];
  const out = [];
  for (const c of rng.shuffle(cands)) if (c !== ans && c >= 0 && !out.includes(c) && Number.isInteger(c)) out.push(c);
  return out.slice(0, 3);
}

const STYLE = `
.ss { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 12px; }
.ss-main { flex: 1; min-height: 0; display: flex; flex-direction: column; justify-content: center; gap: 12px; }
.ss-seq { display: flex; flex-wrap: nowrap; justify-content: center; gap: 5px; padding: 18px 10px; container-type: inline-size; }
.ss-t { flex: 1 1 0; min-width: 0; max-width: 72px; padding: 12px 2px; border-radius: 12px; background: var(--bf-surface-2); text-align: center;
  font-family: var(--bf-font-display); font-weight: 800; line-height: 1.1; font-variant-numeric: tabular-nums;
  font-size: clamp(14px, calc((100cqw - var(--n) * 5px) / var(--n) / (var(--d) * 0.62 + 0.5)), 30px);
  animation: ss-in .3s var(--bf-ease) both; }
.ss-t.q { background: var(--bf-accent-soft); color: var(--bf-accent); box-shadow: inset 0 0 0 2px var(--bf-accent); }
.ss-t.q.good { background: var(--bf-success); color: #fff; box-shadow: none; } .ss-t.q.bad { background: var(--bf-danger); color: #fff; box-shadow: none; }
.ss-rule { min-height: 44px; text-align: center; font-size: 15px; font-weight: 600; color: var(--bf-text-muted); padding: 0 6px; line-height: 1.35;
  transition: opacity .2s; }
.ss-rule b { color: var(--bf-text); }
.ss-rule.show { animation: ss-in .25s var(--bf-ease); }
.ss .bf-choice { font-variant-numeric: tabular-nums; font-size: 24px; }
.ss .bf-choice:disabled { cursor: default; }
.ss-pad .bf-key { min-height: 46px; } .ss-pad .bf-display { min-height: 46px; }
@keyframes ss-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
`;

export default {
  id: 'sequence-sleuth',
  title: 'Sequence Sleuth',
  category: 'MATH',
  durationSec: 75,
  scoreScale: 1000,
  howTo: [
    'Spot the pattern in the numbers.',
    'Pick (or type) the number that comes next.',
    'Faster answers earn bonus points. 10 rounds.',
  ],
  mount(root, ctx) {
    const L = ctx.level, rng = ctx.rng;
    const useKeypad = L >= 7;
    let round = 0, score = 0, correct = 0, seq = null, lastId = null, askedAt = 0, busy = true, over = false, pad = null;
    const timeouts = new Set();
    const later = (fn, ms) => { const t = setTimeout(() => { timeouts.delete(t); fn(); }, ms); timeouts.add(t); };

    const seqEl = el('div', { class: 'ss-seq bf-card' });
    const ruleEl = el('div', { class: 'ss-rule' }, 'What comes next?');
    const answerArea = el('div', { class: useKeypad ? 'ss-pad' : '' });
    root.append(el('style', {}, STYLE), el('div', { class: 'ss' }, el('div', { class: 'ss-main' }, seqEl, ruleEl), answerArea));

    let choiceBtns = [];
    if (useKeypad) {
      pad = keypad(answerArea, { maxLength: 6, submitLabel: 'OK', onSubmit: (v) => answer(Number(v)) });
    } else {
      const grid = el('div', { class: 'bf-choices' });
      choiceBtns = [0, 1, 2, 3].map((i) => el('button', { class: 'bf-choice', type: 'button',
        onpointerdown: (e) => { e.preventDefault(); answer(Number(choiceBtns[i].dataset.v), choiceBtns[i]); } }));
      grid.append(...choiceBtns);
      answerArea.append(grid);
    }

    let qTile = null;
    function ask() {
      seq = makeSequence(L, rng, lastId); lastId = seq.id;
      qTile = el('div', { class: 'ss-t q', style: { animationDelay: `${seq.terms.length * 60}ms` } }, '?');
      seqEl.style.setProperty('--n', seq.terms.length + 1);
      seqEl.style.setProperty('--d', Math.max(2, ...[...seq.terms, seq.ans].map((v) => String(v).length)));
      seqEl.replaceChildren(...seq.terms.map((v, i) => el('div', { class: 'ss-t', style: { animationDelay: `${i * 60}ms` } }, v)), qTile);
      ruleEl.className = 'ss-rule'; ruleEl.textContent = 'What comes next?';
      if (useKeypad) pad.clear();
      else {
        const opts = rng.shuffle([seq.ans, ...distractors(seq, rng)]);
        choiceBtns.forEach((b, i) => { b.className = 'bf-choice'; b.disabled = false; b.textContent = opts[i]; b.dataset.v = opts[i]; });
      }
      ctx.hud.setInfo(`${round + 1}/${ROUNDS}`);
      askedAt = performance.now();
      busy = false;
    }

    function answer(v, btn) {
      if (busy || over || ctx.isPaused()) return;
      busy = true;
      const ok = v === seq.ans;
      const secs = (performance.now() - askedAt) / 1000;
      qTile.textContent = seq.ans;
      qTile.classList.add(ok ? 'good' : 'bad');
      if (ok) {
        const pts = 100 + Math.max(0, Math.round(50 - secs * 5)) + (useKeypad ? 20 : 0);
        score += pts; correct++;
        ctx.hud.setScore(score);
        sfx.correct(); flash(qTile, 'good');
        floatText(root, `+${pts}`, { y: '12%' });
      } else {
        sfx.wrong(); flash(useKeypad ? pad.display : btn || qTile, 'bad');
      }
      if (!useKeypad) {
        choiceBtns.forEach((b) => {
          b.disabled = true;
          if (Number(b.dataset.v) === seq.ans) b.classList.add('good');
          else if (b === btn) b.classList.add('bad');
        });
      }
      ruleEl.className = 'ss-rule show';
      ruleEl.replaceChildren(el('b', {}, ok ? 'Yes! ' : `It’s ${seq.ans}. `), seq.rule);
      round++;
      later(() => (round >= ROUNDS ? end() : ask()), ok ? 1300 : 2200);
    }

    function end() {
      if (over) return;
      over = true; busy = true;
      ctx.finish({ score, accuracy: correct / Math.max(1, round), stats: { correct, rounds: round } });
    }

    ask();
    ctx.startTimer(75, end);
    return {
      destroy() {
        timeouts.forEach(clearTimeout); timeouts.clear();
        pad?.destroy();
      },
    };
  },
};
