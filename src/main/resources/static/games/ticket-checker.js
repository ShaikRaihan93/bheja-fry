import { el, sfx, flash, floatText, createClock, byLevel } from '../js/game-kit.js';

const CSS = `
.tc { flex: 1; min-height: 0; display: flex; flex-direction: column; justify-content: center; gap: 14px; max-width: 480px; width: 100%; margin: 0 auto; }
.tc-ticket { max-width: 100%; }
.tc-docs { min-height: 0; display: flex; flex-direction: column; gap: 10px; position: relative; }
.tc-top { border-radius: 18px; overflow: hidden; background: #0E7C7B; }
.tc-scene { display: block; width: 100%; height: auto; }
.tc-line { animation: tc-line .4s ease-out; } @keyframes tc-line { from { transform: translateX(-56px); } }
.tc-front { transition: transform .4s ease-in, opacity .15s .25s; }
.tc-front.board { transform: translateX(146px); opacity: 0; }
.tc-front.leave { transform: translateX(-60px) scaleX(-1); }
@media (prefers-reduced-motion: reduce) { .tc-line { animation: none; } .tc-front { transition: none; } }
.tc-doc { padding: 10px 16px 12px; position: relative; }
.tc-doc h3 { margin: 0 0 4px; font: 800 17px var(--bf-font-display); }
.tc-chart { color: #fff; }
.tc-ticket { background: #FFD166; color: #36052E; animation: tc-slide .3s var(--bf-ease);
  -webkit-mask: radial-gradient(circle 7px at 0 50%, transparent 96%, #000) 0 0 / 51% 22px repeat-y, radial-gradient(circle 7px at 100% 50%, transparent 96%, #000) 100% 0 / 51% 22px repeat-y; mask: radial-gradient(circle 7px at 0 50%, transparent 96%, #000) 0 0 / 51% 22px repeat-y, radial-gradient(circle 7px at 100% 50%, transparent 96%, #000) 100% 0 / 51% 22px repeat-y; }
@keyframes tc-slide { from { transform: translateY(-24px) scale(.96); opacity: 0; } }
.tc-row { display: grid; grid-template-columns: 74px 1fr; gap: 8px; align-items: baseline; padding: 3px 8px; margin: 0 -8px; border-radius: 6px; }
.tc-row small { font-size: 14px; opacity: .85; }
.tc-row b { font-size: clamp(17px, 5vw, 21px); font-variant-numeric: tabular-nums; letter-spacing: .03em; line-height: 1.25; }
.tc-row.diff { background: #E11D48; color: #fff; }
.tc-stamp { position: absolute; right: 18px; bottom: 14px; font: 800 30px/1 var(--bf-font-display); padding: 8px 14px 6px; border: 5px solid; border-radius: 10px; background: #fffffff0; transform: rotate(-12deg); animation: tc-stamp .18s ease-in; z-index: 2; }
.tc-stamp.ok { color: #0E8A45; } .tc-stamp.no { color: #D01543; } @keyframes tc-stamp { from { transform: rotate(-12deg) scale(2.2); opacity: 0; } }
.tc-btns { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.tc-btns button { min-height: 66px; border: 0; border-radius: 18px; font: 800 21px var(--bf-font-display); color: #fff; cursor: pointer; }
.tc-no { background: #D01543; box-shadow: 0 6px 0 #8E0B2C; } .tc-yes { background: #0E8A45; box-shadow: 0 6px 0 #075C2C; }
.tc-btns button:active { transform: translateY(5px); box-shadow: none; }
@media (max-height: 700px) { .tc { gap: 10px; } .tc-doc { padding: 7px 16px 8px; } .tc-row { padding: 1px 8px; } .tc-btns button { min-height: 56px; } }
`;

const NAMES = ['Asha Menon', 'Ravi Kulkarni', 'Meera Iyer', 'Imran Shaikh', 'Neha Bansal', 'Joseph Pinto', 'Harpreet Gill', 'Divya Nair', 'Arjun Reddy', 'Farah Khan', 'Kiran Joshi', 'Lata Das'];
// spelled almost the same: used for the sneakier levels
const NEAR = { 'Asha Menon': 'Asha Menen', 'Ravi Kulkarni': 'Ravi Kulkarmi', 'Meera Iyer': 'Meena Iyer', 'Imran Shaikh': 'Imran Shiakh', 'Neha Bansal': 'Neha Bansai',
  'Joseph Pinto': 'Joseph Pinta', 'Harpreet Gill': 'Harpreet Gili', 'Divya Nair': 'Divya Nayr', 'Arjun Reddy': 'Arjun Reddi', 'Farah Khan': 'Farha Khan', 'Kiran Joshi': 'Karan Joshi', 'Lata Das': 'Lata Dash' };
// Passengers are drawn, not emoji, so they look the same on every phone.
const PEOPLE = [
  { skin: '#C98A5B', hair: '#2A1A1F', style: 'long', top: '#DB2777', dress: true }, { skin: '#A86B3F', hair: '#1F1418', style: 'short', top: '#2563EB', legs: '#3B3350', bag: '#D97706' },
  { skin: '#D9A074', hair: '#C9C4CC', style: 'bun', top: '#7C3AED', dress: true }, { skin: '#B97A4B', hair: '#2A1A1F', style: 'beard', top: '#F2F0E8', legs: '#5B6472' },
  { skin: '#8F5832', hair: '#1F1418', style: 'bun', top: '#F59E0B', legs: '#7A2E4D', bag: '#0F766E' }, { skin: '#CB9166', hair: '#D7D3DA', style: 'short', top: '#65A30D', legs: '#4A3B2E' },
  { skin: '#B97A4B', hair: '#E11D48', style: 'turban', top: '#0EA5A4', legs: '#2E3A59' }, { skin: '#A86B3F', hair: '#2A1A1F', style: 'long', top: '#EA580C', legs: '#26436B', bag: '#7C3AED' },
];
const HAIR = {
  short: () => '', beard: (p) => `<path d="M-6 32Q2 36 11 31A11 11 0 0 1-7 38Z" fill="${p.hair}"/>`,
  bun: (p) => `<circle cx="-10" cy="19" r="5.5" fill="${p.hair}"/>`, long: () => '', turban: (p) => `<path d="M-13 28Q-14 13 0 13Q13 13 12 26Q1 19-13 28Z" fill="${p.hair}"/><path d="M-10 21Q0 14 10 20" stroke="#fff" stroke-opacity=".4" stroke-width="2" fill="none"/>`,
};
function person(p, ticket) {
  return `<ellipse cy="89" rx="15" ry="3" fill="#1F2937" opacity=".25"/>`
    + (p.bag ? `<rect x="-22" y="46" width="13" height="20" rx="5" fill="${p.bag}"/>` : '')
    + (p.style === 'long' ? `<rect x="-13" y="26" width="13" height="23" rx="6" fill="${p.hair}"/>` : '')
    + `<path d="M-5 62V87M5 62V87" stroke="${p.legs || p.skin}" stroke-width="7"/><path d="M-6 87H0M4 87H10" stroke="#2B2B33" stroke-width="5" stroke-linecap="round"/>`
    + (p.dress ? `<path d="M-9 41H9L14 79H-14Z" fill="${p.top}" stroke="${p.top}" stroke-width="4" stroke-linejoin="round"/>` : `<rect x="-12" y="39" width="24" height="30" rx="8" fill="${p.top}"/>`)
    + `<circle cy="28" r="11" fill="${p.skin}"/>` + (p.style === 'turban' ? '' : `<path d="M-11.5 32A11.5 11.5 0 1 1 11 25Q3 24-2 20Q-5 25-7 32Z" fill="${p.hair}"/>`) + HAIR[p.style](p)
    + `<circle cx="3" cy="28" r="1.5" fill="#2A1A1F"/><circle cx="8" cy="28" r="1.5" fill="#2A1A1F"/>` + (p.style === 'beard' ? '' : `<path d="M2 33Q5 36 8 33" stroke="#2A1A1F" stroke-width="1.5" fill="none" stroke-linecap="round"/>`)
    + (ticket ? `<rect x="15" y="43" width="15" height="10" rx="2" fill="#FFD166" stroke="#B7791F" transform="rotate(-10 22 48)"/>` : '')
    + `<path d="M-3 47L${ticket ? '6 55L16 50' : '1 62'}" stroke="#000" stroke-opacity=".18" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${ticket ? 16 : 1}" cy="${ticket ? 50 : 63}" r="3.6" fill="${p.skin}"/>`;
}
const at = (x, inner, cls = '') => `<g transform="translate(${x} 0)"><g class="${cls}">${inner}</g></g>`;
/** The platform: a queue on the left, the examiner by the coach door, the train on the right. */
function scene(queue) {
  const examiner = { skin: '#B97A4B', hair: '#1F1418', style: 'short', top: '#22315E', legs: '#22315E' };
  const windows = [404, 440, 476].map((x) => `<rect x="${x}" y="26" width="26" height="20" rx="4" fill="#FFF3C4"/>`).join('');
  return `<svg class="tc-scene" viewBox="0 0 480 100" aria-hidden="true"><rect width="480" height="100" fill="#AEE1F4"/>
    <circle cx="40" cy="22" r="11" fill="#FFD166"/><path d="M0 66Q60 34 130 60T270 54T400 60V84H0Z" fill="#8CCB7A"/><path d="M0 74Q90 54 180 70T360 68V84H0Z" fill="#6DB56A"/>
    <rect y="80" width="480" height="20" fill="#E9D8C0"/><rect y="80" width="480" height="4" fill="#F5A524"/>
    <path d="M338 80V20Q338 9 349 9H480V80Z" fill="#E8475E"/><path d="M338 54H480V62H338Z" fill="#FFF7EA"/><path d="M340 14Q343 9 349 9H480V15Z" fill="#B92D45"/>
    <rect x="352" y="20" width="38" height="62" rx="5" fill="#5A1626"/>${windows}
    <g class="tc-line">${at(66, person(queue[3]))}${at(122, person(queue[2]))}${at(178, person(queue[1]))}${at(234, person(queue[0], true), 'tc-front')}</g>
    ${at(306, `<g transform="scale(-1 1)">${person(examiner)}<path d="M-12 22Q-11 12 1 12Q12 12 12 21Z" fill="#22315E"/><path d="M4 21H17" stroke="#111827" stroke-width="3" stroke-linecap="round"/><circle cx="4" cy="16" r="2" fill="#FFD166"/></g>`)}</svg>`;
}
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
    let score = 0, right = 0, wrong = 0, run = 0, best = 0, busy = false, over = false, current = null, lastValid = null, same = 0, queue = rng.shuffle(PEOPLE);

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
      queue.push(queue.shift());
      const top = el('div', { class: 'tc-top' });
      top.innerHTML = scene(queue);
      top.append(card('Passenger chart', 'tc-chart', chart.map((f) => f[1])));
      docs.replaceChildren(top, card('Ticket', 'tc-ticket', ticket));
      current = { valid, diff };
      busy = false;
    }

    function answer(saysValid) {
      if (busy || over || ctx.isPaused()) return;
      busy = true;
      const ok = saysValid === current.valid;
      if (current.diff >= 0) docs.querySelectorAll(`[data-i="${current.diff}"]`).forEach((r) => r.classList.add('diff'));
      docs.querySelector('.tc-front').classList.add(saysValid ? 'board' : 'leave');
      docs.lastChild.after(el('div', { class: 'tc-stamp ' + (saysValid ? 'ok' : 'no') }, saysValid ? 'VALID' : 'REJECTED'));
      if (ok) {
        right++; run++; best = Math.max(best, run);
        const pts = 60 + L * 8 + Math.min(run, 10) * 2;
        score += pts;
        sfx.correct(); floatText(docs, `+${pts}`, { x: '80%', y: '34%', color: '#fff' });
      } else {
        wrong++; run = 0; score = Math.max(0, score - 40);
        sfx.wrong(); flash(docs, 'bad');
      }
      ctx.hud.setScore(score);
      clock.after(ok ? 420 : 1400, next);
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
