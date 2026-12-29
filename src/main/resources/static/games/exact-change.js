import { el, sfx, flash, floatText, createClock, byLevel } from '../js/game-kit.js';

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
.ec-bill .item b { white-space: nowrap; } .ec-bill .off { color: #0B7A3B; font-weight: 700; }
.ec-bill .cash { display: flex; gap: 6px; } .ec-bill .paid b.coins { background: #F2B01E; color: #4A2B00; }
.ec-wait { height: 8px; background: #ffffff80; border-radius: 0 0 18px 18px; overflow: hidden; } .ec-wait i { display: block; height: 100%; background: #16A34A; transform-origin: left; transition: transform .25s linear, background .3s; } .ec-wait i.low { background: #E11D48; }
.ec-say { margin: 0; text-align: center; font-weight: 700; font-size: 16px; min-height: 24px; } .ec-say.alert { color: var(--bf-primary-ink); }
.ec-money.gone { opacity: .35; filter: grayscale(1); text-decoration: line-through; cursor: not-allowed; }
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
const FOOD = { Chai: '☕', Samosa: '🥟', 'Vada pav': '🍔', Water: '💧', Newspaper: '🗞️', Chips: '🍌', 'Idli plate': '🍽️', Coffee: '☕', Omelette: '🍳', Juice: '🍊' };
const FACES = ['👩🏽', '👨🏾', '👵🏽', '🧔🏽', '👧🏾', '👴🏽', '👩🏾‍🦱', '👨🏽‍🎓', '👮🏽‍♀️', '👷🏾'];
const ITEMS = [['Chai', 8, 15], ['Samosa', 12, 20], ['Vada pav', 15, 25], ['Water', 18, 22], ['Newspaper', 5, 9], ['Chips', 25, 45], ['Idli plate', 30, 48], ['Coffee', 16, 28], ['Omelette', 35, 55], ['Juice', 30, 60]];

const money = (d, onclick) => el('button', { type: 'button', class: 'ec-money ' + (d < 10 ? 'coin' + (d === 5 ? ' gold' : '') : 'note'), style: d < 10 ? {} : { backgroundColor: NOTE[d] },
  onclick, 'aria-label': `${d} rupees` }, `₹${d}`);
/** Fewest coins and notes that make `amount` (Infinity if it can't be made). Not greedy: a sold-out note can break greedy. */
function fewest(amount, denoms) {
  const best = [0];
  for (let a = 1; a <= amount; a++) best[a] = 1 + Math.min(...denoms.map((d) => (d <= a ? best[a - d] : Infinity)));
  return best[amount];
}

export default {
  id: 'exact-change',
  title: 'Exact Change',
  category: 'MATH',
  durationSec: 90,
  scoreScale: 1300,
  howTo: [
    'You run the platform tea stall. Add up the order (2 × ₹15 means two plates) and take it from what the customer paid.',
    'Watch for surprises: an offer to subtract, extra coins from the customer, or a note that has run out.',
    'Tap money to make the exact change. Be quick for a tip, and use the fewest pieces for a bonus.',
  ],

  mount(root, ctx) {
    const rng = ctx.rng, L = ctx.level, clock = createClock(ctx);
    const denoms = L <= 2 ? [5, 10, 20, 50] : L <= 6 ? [1, 2, 5, 10, 20, 50] : [1, 2, 5, 10, 20, 50, 100, 200];
    const itemCount = L <= 4 ? 2 : 3, maxQty = L <= 4 ? 2 : 3, patience = Math.round(byLevel(L, 22, 16)) * 1000;
    let score = 0, served = 0, tries = 0, perfect = 0, tray = [], change = 0, busy = true, over = false, customers = 0, till = denoms, waited = 0;

    const face = el('div', { class: 'ec-face', 'aria-hidden': 'true' });
    const mood = (m) => { face.className = 'ec-face'; void face.offsetWidth; face.className = 'ec-face ' + m; };
    let tillBtns = [];
    const wait = el('i'), say = el('p', { class: 'ec-say' });
    const bill = el('div', { class: 'ec-bill' }), trayEl = el('div', { class: 'ec-tray' }), sumEl = el('div', { class: 'ec-sum', 'aria-live': 'polite' });
    root.append(el('style', {}, CSS), el('div', { class: 'ec' }, el('div', { class: 'ec-shop' }, el('div', { class: 'ec-awning' }), el('div', { class: 'ec-scene' }, face, bill), el('div', { class: 'ec-wait' }, wait)), say, trayEl, sumEl,
      el('div', { class: 'ec-till' }, tillBtns = denoms.map((d) => money(d, () => { if (busy || !till.includes(d) || ctx.isPaused() || tray.length >= 14) return; sfx.tap(); tray.push(d); draw(); }))),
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
      let items, off, notes, extra;
      customers++;
      // the first customer is plain; after that most bring a surprise, and from level 7 sometimes two
      const twists = customers === 1 ? [] : rng.shuffle(['offer', 'coins', 'soldout']).slice(0, L >= 7 && rng.chance(0.5) ? 2 : rng.chance(0.75) ? 1 : 0);
      for (;;) {
        items = rng.shuffle(ITEMS).slice(0, itemCount).map(([n, lo, hi]) => [n, L <= 2 ? Math.max(5, Math.round(rng.int(lo, hi) / 5) * 5) : rng.int(lo, hi), rng.int(1, maxQty)]);
        if (items.every((i) => i[2] === 1)) items[0][2] = 2;
        const gross = items.reduce((a, [, p, q]) => a + p * q, 0);
        off = twists.includes('offer') ? rng.pick([5, 10]) : 0;
        const total = gross - off;
        extra = twists.includes('coins') ? total % 10 : 0;         // "here, take ₹3 as well": makes the change rounder
        if (twists.includes('coins') && !extra) continue;
        const options = [50, 100, 200, 500].filter((n) => n > total && (n < 500 || L >= 7));
        if (!options.length) continue;
        notes = options[L <= 5 ? 0 : rng.int(0, Math.min(1, options.length - 1))];
        change = notes + extra - total;
        const out = twists.includes('soldout') ? rng.pick([10, 20]) : 0;
        till = denoms.filter((d) => d !== out);
        if (out && fewest(change, till) === fewest(change, denoms)) continue;   // the missing note has to matter
        if (fewest(change, till) <= 9) break;
      }
      const sold = denoms.find((d) => !till.includes(d));
      bill.replaceChildren(...items.map(([n, p, q]) => el('div', { class: 'item' }, el('span', {}, `${FOOD[n]} ${n}`), el('b', {}, q > 1 ? `${q} × ₹${p}` : `₹${p}`))),
        off ? el('div', { class: 'off' }, el('span', {}, '🏷️ Offer'), el('b', {}, `− ₹${off}`)) : '',
        el('div', { class: 'paid' }, el('span', {}, 'Paid'), el('span', { class: 'cash' }, el('b', {}, `₹${notes}`), extra ? el('b', { class: 'coins' }, `+ ₹${extra}`) : '')));
      say.textContent = [sold && `No ₹${sold} notes left!`, extra && 'Customer added some coins.', off && 'Take off the offer.'].filter(Boolean).join(' ') || 'What change do you give?';
      say.classList.toggle('alert', !!(sold || extra || off));
      tillBtns.forEach((b, i) => { const gone = !till.includes(denoms[i]); b.classList.toggle('gone', gone); b.disabled = gone; });
      waited = 0; wait.style.transform = 'scaleX(1)';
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
      const neat = tray.length === fewest(change, till), tip = Math.round(40 * Math.max(0, 1 - waited / patience));
      if (neat) perfect++;
      const pts = 110 + L * 12 + (neat ? 30 : 0) + tip;
      score += pts; ctx.hud.setScore(score); ctx.hud.setInfo(`${served} served`);
      sfx.correct(); flash(trayEl, 'good'); mood('happy'); floatText(trayEl, `+${pts}`, { color: '#fff' });
      sumEl.textContent = `${neat ? 'Exact, fewest pieces!' : 'Exact change!'}${tip >= 5 ? ` Tip +${tip}` : ''}`;
      clock.after(850, next);
    }

    // the customer's patience: only the tip shrinks, nobody walks away
    (function tick() {
      if (over) return;
      if (!busy) { waited += 250; const left = Math.max(0, 1 - waited / patience); wait.style.transform = `scaleX(${left})`; wait.classList.toggle('low', left < 0.35); }
      clock.after(250, tick);
    })();
    ctx.startTimer(90, () => {
      over = true;
      ctx.finish({ score, accuracy: served / Math.max(1, tries), stats: { served, fewestPieces: perfect } });
    });
    next();
    return { destroy() { over = true; clock.destroy(); } };
  },
};
