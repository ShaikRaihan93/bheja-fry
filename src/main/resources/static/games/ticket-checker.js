import { el, sfx, flash, floatText, createClock, byLevel } from '../js/game-kit.js';

const CSS = `
.tc { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 14px; max-width: 460px; width: 100%; margin: 0 auto; }
.tc-docs { flex: 1; min-height: 0; display: flex; flex-direction: column; justify-content: center; gap: 12px; position: relative; }
.tc-doc { border-radius: 6px; padding: 10px 14px 12px; }
.tc-doc h3 { margin: 0 0 6px; font: 700 13px var(--bf-font-body); }
.tc-chart { background: var(--bf-surface); border: 1px solid var(--bf-border); }
.tc-ticket { background: #F4D9A0; color: #2B2005; border: 1px solid #C79A45; }
.tc-row { display: grid; grid-template-columns: 82px 1fr; gap: 8px; align-items: baseline; padding: 3px 6px; margin: 0 -6px; border-radius: 4px; }
.tc-row small { font-size: 13px; opacity: .75; }
.tc-row b { font-size: clamp(17px, 5vw, 21px); font-variant-numeric: tabular-nums; letter-spacing: .03em; line-height: 1.25; }
.tc-row.diff { background: #C22B1F; color: #fff; }
.tc-btns { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.tc-btns button { min-height: 64px; border: 0; border-radius: 8px; font: 800 18px var(--bf-font-body); color: #fff; cursor: pointer; }
.tc-no { background: #B3261E; } .tc-yes { background: #0F7A41; }
.tc-btns button:active { filter: brightness(.88); }
@media (max-height: 620px) { .tc-row { padding: 1px 6px; } .tc-btns button { min-height: 54px; } }
`;

const NAMES = ['Asha Menon', 'Ravi Kulkarni', 'Meera Iyer', 'Imran Shaikh', 'Neha Bansal', 'Joseph Pinto', 'Harpreet Gill', 'Divya Nair', 'Arjun Reddy', 'Farah Khan', 'Kiran Joshi', 'Lata Das'];
// spelled almost the same: used for the sneakier levels
const NEAR = { 'Asha Menon': 'Asha Menen', 'Ravi Kulkarni': 'Ravi Kulkarmi', 'Meera Iyer': 'Meena Iyer', 'Imran Shaikh': 'Imran Shiakh', 'Neha Bansal': 'Neha Bansai',
  'Joseph Pinto': 'Joseph Pinta', 'Harpreet Gill': 'Harpreet Gili', 'Divya Nair': 'Divya Nayr', 'Arjun Reddy': 'Arjun Reddi', 'Farah Khan': 'Farha Khan', 'Kiran Joshi': 'Karan Joshi', 'Lata Das': 'Lata Dash' };
const TOWNS = ['Pune', 'Nashik', 'Mysuru', 'Kochi', 'Jaipur', 'Bhopal', 'Kanpur', 'Surat', 'Madurai', 'Ranchi'];
const LOOKALIKE = { 1: '7', 7: '1', 3: '8', 8: '3', 6: '9', 9: '6', 0: '8', 5: '6', 2: '7', 4: '9' };

export default {
  id: 'ticket-checker',
  title: 'Ticket Checker',
  category: 'FOCUS',
  durationSec: 60,
  scoreScale: 2000,
  howTo: [
    'You are the ticket examiner. Compare the ticket with the passenger chart.',
    'Tap Valid if every line is the same, or Reject if anything differs.',
    'Higher levels: more lines to check, and sneakier differences like swapped digits.',
  ],

  mount(root, ctx) {
    const rng = ctx.rng, L = ctx.level, clock = createClock(ctx);
    const fieldCount = Math.round(byLevel(L, 3, 6));
    let score = 0, right = 0, wrong = 0, run = 0, best = 0, busy = false, over = false, current = null, lastValid = null, same = 0;

    const docs = el('div', { class: 'tc-docs' });
    root.append(el('style', {}, CSS), el('div', { class: 'tc' }, docs, el('div', { class: 'tc-btns' },
      el('button', { type: 'button', class: 'tc-no', onclick: () => answer(false) }, '✕ Reject'),
      el('button', { type: 'button', class: 'tc-yes', onclick: () => answer(true) }, '✓ Valid'))));

    const digits = (n) => Array.from({ length: n }, (_, i) => rng.int(i ? 0 : 1, 9)).join('');
    function changeDigits(s) {
      const at = [...s].map((c, i) => (/\d/.test(c) ? i : -1)).filter((i) => i >= 0);
      const a = [...s];
      if (L >= 5 && at.length > 1 && rng.chance(0.5)) {           // swap two neighbouring digits
        const pairs = at.filter((i) => at.includes(i + 1) && a[i] !== a[i + 1]);
        if (pairs.length) { const i = rng.pick(pairs); [a[i], a[i + 1]] = [a[i + 1], a[i]]; return a.join(''); }
      }
      const i = rng.pick(at);
      a[i] = L >= 3 ? LOOKALIKE[a[i]] : String((Number(a[i]) + rng.int(1, 8)) % 10 || (a[i] === '1' ? 2 : 1));
      return a.join('');
    }
    function makeFields() {
      const name = rng.pick(NAMES), from = rng.pick(TOWNS), to = rng.pick(TOWNS.filter((t) => t !== from));
      const f = [
        ['Name', name, () => (L >= 4 ? NEAR[name] : rng.pick(NAMES.filter((n) => n !== name)))],
        ['Train', digits(5), null], ['Seat', `${rng.pick(['S', 'B', 'A'])}${rng.int(1, 9)}, ${rng.int(11, 72)}`, null],
        ['Route', `${from} – ${to}`, () => (L >= 4 ? `${to} – ${from}` : `${from} – ${rng.pick(TOWNS.filter((t) => t !== from && t !== to))}`)],
        ['PNR', digits(L >= 7 ? 8 : 6), null], ['Fare', `₹${rng.int(2, 9)}${digits(2)}`, null],
      ];
      return f.slice(0, fieldCount);
    }

    function next() {
      if (over) return;
      const chart = makeFields();
      let valid = rng.chance(0.5);
      if (valid === lastValid && same >= 3) valid = !valid;       // never more than three the same in a row
      same = valid === lastValid ? same + 1 : 1; lastValid = valid;
      const ticket = chart.map((f) => f[1]);
      let diff = -1;
      if (!valid) {
        diff = rng.int(0, chart.length - 1);
        const [, v, alter] = chart[diff];
        ticket[diff] = alter ? alter() : changeDigits(v);
        if (ticket[diff] === v) ticket[diff] = changeDigits(v.replace(/\d/, (d) => String((+d + 1) % 10)));
      }
      const card = (title, cls, values) => el('div', { class: 'tc-doc ' + cls }, el('h3', {}, title),
        values.map((v, i) => el('div', { class: 'tc-row', dataset: { i } }, el('small', {}, chart[i][0]), el('b', {}, v))));
      docs.replaceChildren(card('Passenger chart', 'tc-chart', chart.map((f) => f[1])), card('Ticket', 'tc-ticket', ticket));
      current = { valid, diff };
      busy = false;
    }

    function answer(saysValid) {
      if (busy || over || ctx.isPaused()) return;
      busy = true;
      const ok = saysValid === current.valid;
      if (current.diff >= 0) docs.querySelectorAll(`[data-i="${current.diff}"]`).forEach((r) => r.classList.add('diff'));
      if (ok) {
        right++; run++; best = Math.max(best, run);
        const pts = 60 + L * 8 + Math.min(run, 10) * 2;
        score += pts;
        sfx.correct(); floatText(docs, `+${pts}`);
      } else {
        wrong++; run = 0; score = Math.max(0, score - 40);
        sfx.wrong(); flash(docs, 'bad');
      }
      ctx.hud.setScore(score);
      clock.after(ok ? 260 : 1300, next);
    }

    const onKey = (e) => {
      if (e.key === 'ArrowLeft') answer(false); else if (e.key === 'ArrowRight') answer(true); else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    ctx.startTimer(60, () => {
      over = true;
      ctx.finish({ score, accuracy: right / Math.max(1, right + wrong), stats: { checked: right + wrong, right, bestRun: best } });
    });
    next();
    return { destroy() { over = true; clock.destroy(); window.removeEventListener('keydown', onKey); } };
  },
};
