import { el, sfx, flash, floatText, createClock } from '../js/game-kit.js';

const CSS = `
.ec { flex: 1; min-height: 0; display: flex; flex-direction: column; justify-content: center; gap: 12px; max-width: 480px; width: 100%; margin: 0 auto; }
.ec-shop { border-radius: 18px; background: #BFE6F2; box-shadow: var(--bf-shadow); }
.ec-awning { height: 34px; border-radius: 18px 18px 0 0; background: repeating-linear-gradient(90deg, #E8374A 0 32px, #FFF7EA 32px 64px);
  -webkit-mask: radial-gradient(circle 16px at 16px 18px, #000 97%, transparent) 0 0 / 32px 100%, linear-gradient(#000, #000) 0 0 / 100% 18px no-repeat; mask: radial-gradient(circle 16px at 16px 18px, #000 97%, transparent) 0 0 / 32px 100%, linear-gradient(#000, #000) 0 0 / 100% 18px no-repeat; }
.ec-scene { display: grid; grid-template-columns: auto 1fr; gap: 14px; align-items: end; padding: 4px 14px 0; }
.ec-face { font-size: clamp(60px, 18vw, 84px); line-height: 1.05; animation: ec-in .35s var(--bf-ease); }
.ec-face.happy { animation: ec-hop .5s; } .ec-face.sad { animation: ec-no .4s; }
@keyframes ec-in { from { transform: translateX(-70px); opacity: 0; } } @keyframes ec-hop { 40% { transform: translateY(-16px) rotate(6deg); } } @keyframes ec-no { 25%, 75% { transform: translateX(-7px); } 50% { transform: translateX(7px); } }
.ec-bill { position: relative; background: #fff; color: #36052E; border-radius: 14px; padding: 8px 14px; margin-bottom: 14px; }
.ec-bill::before { content: ""; position: absolute; left: -9px; bottom: 18px; border: 8px solid transparent; border-right-color: #fff; border-left: 0; }
.ec-bill div { display: flex; justify-content: space-between; align-items: center; font-size: 16px; padding: 2px 0; }
.ec-bill .paid { border-top: 2px dashed #E6CFE0; margin-top: 5px; padding-top: 6px; font-weight: 800; }
.ec-bill .paid b { background: #2E9E6B; color: #fff; border-radius: 5px; padding: 3px 12px; box-shadow: inset 0 0 0 2px #ffffff66; }
.ec-bill b { font-variant-numeric: tabular-nums; }
.ec-tray { flex: 0 1 190px; min-height: 92px; border-radius: 16px; border-top: 7px solid #E2A45F; background: repeating-linear-gradient(0deg, #B8703A 0 26px, #A9642F 26px 28px); display: flex; flex-wrap: wrap; gap: 6px;
  align-content: center; justify-content: center; padding: 10px; position: relative; overflow: hidden; }
.ec-tray p { margin: 0; color: #FFF3E2; font-size: 16px; font-weight: 600; text-align: center; width: 100%; }
.ec-tray .ec-money { animation: ec-drop .22s var(--bf-ease); } @keyframes ec-drop { from { transform: translateY(40px) scale(1.15); opacity: .3; } }
.ec-sum { text-align: center; font: 800 21px var(--bf-font-display); font-variant-numeric: tabular-nums; min-height: 28px; }
.ec-money { border: 0; cursor: pointer; font: 800 18px var(--bf-font-display); font-variant-numeric: tabular-nums; color: #fff; display: grid; place-items: center; user-select: none; transition: transform .1s; }
.ec-money:hover { transform: translateY(-3px); } .ec-money:active { transform: scale(.93); }
.ec-money.coin { width: 56px; height: 56px; border-radius: 50%; color: #3D4247; background: radial-gradient(circle at 35% 30%, #F6F8FA, #B4BBC2 75%); box-shadow: inset 0 0 0 4px #8F979F, 0 4px 0 #6D747B; }
.ec-money.coin.gold { color: #6B3F00; background: radial-gradient(circle at 35% 30%, #FFEFA8, #F2B01E 75%); box-shadow: inset 0 0 0 4px #D08A0A, 0 4px 0 #9A6200; }
.ec-money.note { height: 50px; width: 82px; border-radius: 6px; box-shadow: inset 0 0 0 3px #ffffff55, 0 4px 0 rgba(40, 10, 30, .35); background-image: radial-gradient(circle at 82% 50%, #ffffff40 0 13px, transparent 14px), repeating-linear-gradient(115deg, #ffffff1c 0 4px, transparent 4px 10px); }
.ec-tray .ec-money { zoom: .84; }
.ec-till { display: flex; flex-wrap: wrap; gap: 12px 10px; justify-content: center; align-items: center; }
.ec-btns { display: grid; grid-template-columns: 1fr 2fr; gap: 10px; margin-top: 4px; }
@media (max-height: 700px) { .ec { gap: 9px; } .ec-awning { height: 26px; } .ec-till { gap: 9px 8px; } .ec-money.coin { width: 48px; height: 48px; } .ec-money.note { height: 44px; width: 74px; } .ec-bill { margin-bottom: 9px; } }
`;
const NOTE = { 10: '#B4683B', 20: '#6E9A1C', 50: '#1590B5', 100: '#7C5CC9', 200: '#E8791A', 500: '#5F6B66' };
const FOOD = { 'Cutting chai': '☕', Samosa: '🥟', 'Vada pav': '🍔', 'Water bottle': '💧', Newspaper: '🗞️', 'Banana chips': '🍌', 'Idli plate': '🍽️', Coffee: '☕', 'Bread omelette': '🍳', 'Orange juice': '🍊' };
const FACES = ['👩🏽', '👨🏾', '👵🏽', '🧔🏽', '👧🏾', '👴🏽', '👩🏾‍🦱', '👨🏽‍🎓', '👮🏽‍♀️', '👷🏾'];
const ITEMS = [['Cutting chai', 8, 15], ['Samosa', 12, 20], ['Vada pav', 15, 25], ['Water bottle', 18, 22], ['Newspaper', 5, 9], ['Banana chips', 25, 45], ['Idli plate', 30, 48], ['Coffee', 16, 28], ['Bread omelette', 35, 55], ['Orange juice', 30, 60]];

const money = (d, onclick) => el('button', { type: 'button', class: 'ec-money ' + (d < 10 ? 'coin' + (d === 5 ? ' gold' : '') : 'note'), style: d < 10 ? {} : { backgroundColor: NOTE[d] },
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

    const face = el('div', { class: 'ec-face', 'aria-hidden': 'true' });
    const mood = (m) => { face.className = 'ec-face'; void face.offsetWidth; face.className = 'ec-face ' + m; };
    const bill = el('div', { class: 'ec-bill' }), trayEl = el('div', { class: 'ec-tray' }), sumEl = el('div', { class: 'ec-sum', 'aria-live': 'polite' });
    root.append(el('style', {}, CSS), el('div', { class: 'ec' }, el('div', { class: 'ec-shop' }, el('div', { class: 'ec-awning' }), el('div', { class: 'ec-scene' }, face, bill)), trayEl, sumEl,
      el('div', { class: 'ec-till' }, denoms.map((d) => money(d, () => { if (busy || ctx.isPaused() || tray.length >= 14) return; sfx.tap(); tray.push(d); draw(); }))),
      el('div', { class: 'ec-btns' },
        el('button', { type: 'button', class: 'bf-btn secondary', onclick: () => { if (busy) return; sfx.tap(); tray = []; draw(); } }, 'Clear'),
        el('button', { type: 'button', class: 'bf-btn', onclick: submit }, 'Give change'))));

    const sum = () => tray.reduce((a, b) => a + b, 0);
    function draw() {
      trayEl.replaceChildren(...(tray.length ? tray.map((d, i) => money(d, () => { if (busy) return; sfx.tap(); tray.splice(i, 1); draw(); }))
        : [el('p', {}, 'Drop the change on the counter')]));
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
      bill.replaceChildren(...items.map(([n, p]) => el('div', {}, el('span', {}, `${FOOD[n]} ${n}`), el('b', {}, `₹${p}`))),
        el('div', { class: 'paid' }, el('span', {}, 'Paid'), el('b', {}, `₹${paid}`)));
      face.textContent = rng.pick(FACES.filter((f) => f !== face.textContent)); mood('');
      tray = []; busy = false; draw();
    }

    function submit() {
      if (busy || over || ctx.isPaused() || !tray.length) return;
      tries++;
      if (sum() !== change) {
        sfx.wrong(); flash(trayEl, 'bad'); mood('sad');
        score = Math.max(0, score - 20); ctx.hud.setScore(score);
        sumEl.textContent = sum() > change ? `₹${sum()} is too much` : `₹${sum()} is not enough`;
        return;
      }
      busy = true; served++;
      const neat = tray.length === fewest(change, denoms);
      if (neat) perfect++;
      const pts = 100 + L * 12 + (neat ? 30 : 0);
      score += pts; ctx.hud.setScore(score); ctx.hud.setInfo(`${served} served`);
      sfx.correct(); flash(trayEl, 'good'); mood('happy'); floatText(trayEl, `+${pts}`);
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
