import { el, sfx, flash, floatText, createClock } from '../js/game-kit.js';

const CSS = `
.ec { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 12px; max-width: 460px; width: 100%; margin: 0 auto; }
.ec-bill { background: var(--bf-surface); border: 1px solid var(--bf-border); border-radius: 6px; padding: 12px 16px; }
.ec-bill div { display: flex; justify-content: space-between; font-size: 17px; padding: 3px 0; }
.ec-bill .paid { border-top: 1px solid var(--bf-border); margin-top: 6px; padding-top: 8px; font-weight: 800; }
.ec-bill b { font-variant-numeric: tabular-nums; }
.ec-tray { flex: 1; min-height: 84px; border-radius: 6px; background: var(--bf-surface-2); display: flex; flex-wrap: wrap; gap: 6px; align-content: center; justify-content: center;
  padding: 10px; position: relative; overflow: hidden; }
.ec-tray p { margin: 0; color: var(--bf-text-muted); font-size: 15px; text-align: center; width: 100%; }
.ec-sum { text-align: center; font-weight: 800; font-size: 19px; font-variant-numeric: tabular-nums; min-height: 28px; }
.ec-money { border: 0; cursor: pointer; font: 800 17px var(--bf-font-body); font-variant-numeric: tabular-nums; color: #fff; display: grid; place-items: center; user-select: none; }
.ec-money:active { filter: brightness(.88); }
.ec-money.coin { width: 52px; height: 52px; border-radius: 50%; background: #8B8F94; border: 4px solid #C9CDD1; }
.ec-money.coin.gold { background: #A87A12; border-color: #D9B24A; }
.ec-money.note { height: 48px; min-width: 76px; border-radius: 4px; }
.ec-tray .ec-money { transform: scale(.82); margin: -4px; }
.ec-till { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; justify-items: center; align-items: center; }
.ec-btns { display: grid; grid-template-columns: 1fr 2fr; gap: 10px; }
.ec-ok-msg { font-weight: 800; font-size: 20px; }
`;
const NOTE = { 10: '#8A5A3A', 20: '#6F8A1F', 50: '#1D7F9A', 100: '#6B5AA6', 200: '#C06A10', 500: '#5F6B66' };
const ITEMS = [['Cutting chai', 8, 15], ['Samosa', 12, 20], ['Vada pav', 15, 25], ['Water bottle', 18, 22], ['Newspaper', 5, 9], ['Banana chips', 25, 45], ['Idli plate', 30, 48], ['Coffee', 16, 28], ['Bread omelette', 35, 55], ['Orange juice', 30, 60]];

const money = (d, onclick) => el('button', { type: 'button', class: 'ec-money ' + (d < 10 ? 'coin' + (d === 5 ? ' gold' : '') : 'note'), style: d < 10 ? {} : { background: NOTE[d] },
  onclick, 'aria-label': `${d} rupees` }, `₹${d}`);
function fewest(amount, denoms) { let n = 0; for (const d of [...denoms].sort((a, b) => b - a)) { n += Math.floor(amount / d); amount %= d; } return n; }

export default {
  id: 'exact-change',
  title: 'Exact Change',
  category: 'MATH',
  durationSec: 75,
  scoreScale: 1300,
  howTo: [
    'You run the platform tea stall. See the bill and what the customer paid.',
    'Tap coins and notes to make the exact change, then hand it over. Tap money in the tray to take it back.',
    'Use as few coins and notes as you can for a bonus. Higher levels add more items and bigger notes.',
  ],

  mount(root, ctx) {
    const rng = ctx.rng, L = ctx.level, clock = createClock(ctx);
    const denoms = L <= 2 ? [5, 10, 20] : L <= 6 ? [1, 2, 5, 10, 20, 50] : [1, 2, 5, 10, 20, 50, 100, 200];
    const itemCount = L <= 3 ? 1 : L <= 7 ? 2 : 3;
    let score = 0, served = 0, tries = 0, perfect = 0, tray = [], change = 0, busy = true, over = false;

    const bill = el('div', { class: 'ec-bill' }), trayEl = el('div', { class: 'ec-tray' }), sumEl = el('div', { class: 'ec-sum', 'aria-live': 'polite' });
    root.append(el('style', {}, CSS), el('div', { class: 'ec' }, bill, trayEl, sumEl,
      el('div', { class: 'ec-till' }, denoms.map((d) => money(d, () => { if (busy || ctx.isPaused() || tray.length >= 14) return; sfx.tap(); tray.push(d); draw(); }))),
      el('div', { class: 'ec-btns' },
        el('button', { type: 'button', class: 'bf-btn secondary', onclick: () => { if (busy) return; sfx.tap(); tray = []; draw(); } }, 'Clear'),
        el('button', { type: 'button', class: 'bf-btn', onclick: submit }, 'Give change'))));

    const sum = () => tray.reduce((a, b) => a + b, 0);
    function draw() {
      trayEl.replaceChildren(...(tray.length ? tray.map((d, i) => money(d, () => { if (busy) return; sfx.tap(); tray.splice(i, 1); draw(); }))
        : [el('p', {}, 'Tap money below to add it here')]));
      sumEl.textContent = tray.length ? `In hand: ₹${sum()}` : '';
    }

    function next() {
      if (over) return;
      let items, total, paid;
      do {
        items = rng.shuffle(ITEMS).slice(0, itemCount).map(([n, lo, hi]) => [n, L <= 2 ? Math.max(5, Math.round(rng.int(lo, hi) / 5) * 5) : rng.int(lo, hi)]);
        total = items.reduce((a, i) => a + i[1], 0);
        const options = (L <= 2 ? [50, 100] : L <= 6 ? [50, 100, 200] : [100, 200, 500]).filter((n) => n > total);
        paid = options.length ? options[L <= 5 ? 0 : rng.int(0, options.length - 1)] : 0;
      } while (!paid || fewest(paid - total, denoms) > 9);
      change = paid - total;
      bill.replaceChildren(...items.map(([n, p]) => el('div', {}, el('span', {}, n), el('b', {}, `₹${p}`))),
        el('div', { class: 'paid' }, el('span', {}, 'Customer paid'), el('b', {}, `₹${paid}`)));
      tray = []; busy = false; draw();
    }

    function submit() {
      if (busy || over || ctx.isPaused() || !tray.length) return;
      tries++;
      if (sum() !== change) {
        sfx.wrong(); flash(trayEl, 'bad');
        score = Math.max(0, score - 20); ctx.hud.setScore(score);
        sumEl.textContent = sum() > change ? `₹${sum()} is too much` : `₹${sum()} is not enough`;
        return;
      }
      busy = true; served++;
      const neat = tray.length === fewest(change, denoms);
      if (neat) perfect++;
      const pts = 100 + L * 12 + (neat ? 30 : 0);
      score += pts; ctx.hud.setScore(score); ctx.hud.setInfo(`${served} served`);
      sfx.correct(); flash(trayEl, 'good'); floatText(trayEl, `+${pts}`);
      sumEl.textContent = neat ? 'Exact, and the fewest pieces!' : 'Exact change!';
      clock.after(650, next);
    }

    ctx.startTimer(75, () => {
      over = true;
      ctx.finish({ score, accuracy: served / Math.max(1, tries), stats: { served, fewestPieces: perfect } });
    });
    next();
    return { destroy() { over = true; clock.destroy(); } };
  },
};
