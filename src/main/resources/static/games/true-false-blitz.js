import { el, sfx, flash, floatText, byLevel } from '../js/game-kit.js';

const STYLE = `
.tf { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 14px; }
.tf-meter { display: flex; align-items: center; justify-content: center; gap: 10px; min-height: 28px; }
.tf-mult { font-family: var(--bf-font-display); font-weight: 800; font-size: 20px; color: var(--bf-accent); font-variant-numeric: tabular-nums; transition: transform .2s var(--bf-ease); }
.tf-mult.bump { animation: tf-bump .35s var(--bf-ease); }
.tf-pips { display: flex; gap: 4px; }
.tf-pips i { width: 14px; height: 6px; border-radius: 99px; background: var(--bf-border); transition: background .2s; }
.tf-pips i.on { background: var(--bf-accent); }
.tf-deck { position: relative; flex: 1; min-height: 170px; display: grid; place-items: center; touch-action: none; }
.tf-card { position: absolute; width: min(100%, 420px); height: min(100%, 260px); border-radius: var(--bf-radius-lg); background: var(--bf-surface);
  box-shadow: var(--bf-shadow-lg); display: grid; place-items: center; padding: 16px; cursor: grab; user-select: none; touch-action: none;
  font-family: var(--bf-font-display); font-weight: 800; font-size: clamp(34px, 10vw, 54px); line-height: 1.1; text-align: center;
  font-variant-numeric: tabular-nums; color: var(--bf-text); will-change: transform; border: 2px solid var(--bf-border); }
.tf-card.back { transform: scale(.94) translateY(14px); opacity: .6; box-shadow: var(--bf-shadow); }
.tf-card.enter { animation: tf-enter .28s var(--bf-ease); }
.tf-card.fly { transition: transform .32s var(--bf-ease), opacity .32s; }
.tf-card .tf-stamp { position: absolute; top: 14px; padding: 4px 12px; border-radius: 10px; border: 3px solid currentColor; font: 800 16px var(--bf-font-body);
  letter-spacing: .08em; opacity: 0; transition: opacity .1s; }
.tf-card .tf-stamp.t { right: 16px; color: var(--bf-success); transform: rotate(10deg); }
.tf-card .tf-stamp.f { left: 16px; color: var(--bf-danger); transform: rotate(-10deg); }
.tf-card.good { border-color: var(--bf-success); } .tf-card.bad { border-color: var(--bf-danger); }
.tf-hint { text-align: center; font-size: 13px; color: var(--bf-text-muted); }
.tf-btns { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.tf-btn { min-height: 64px; border: 0; border-radius: var(--bf-radius); font-size: 20px; font-weight: 800; cursor: pointer; color: #fff;
  display: flex; align-items: center; justify-content: center; gap: 8px; transition: transform .08s, box-shadow .08s; box-shadow: 0 4px 0 rgba(0,0,0,.22); }
.tf-btn:active { transform: translateY(3px); box-shadow: 0 1px 0 rgba(0,0,0,.22); }
.tf-btn.f { background: var(--bf-danger); } .tf-btn.t { background: var(--bf-success); }
.tf-btn span { font-size: 26px; line-height: 1; }
@keyframes tf-enter { from { transform: scale(.94) translateY(14px); opacity: .6; } to { transform: none; opacity: 1; } }
@keyframes tf-bump { 50% { transform: scale(1.35); } }
`;

const swapDigits = (n) => {
  const s = String(n);
  if (s.length < 2) return null;
  const i = s.length - 2;
  const t = s.slice(0, i) + s[i + 1] + s[i] + s.slice(i + 2);
  return t[0] === '0' || Number(t) === n ? null : Number(t);
};

/** { text, truth } — wrong statements are plausible near-misses. */
export function makeStatement(L, rng) {
  const r = (a, b) => rng.int(a, b);
  const ops = L <= 1 ? ['+'] : L <= 2 ? ['+', '-'] : L <= 4 ? ['+', '-', '×'] : ['+', '-', '×', '÷'];
  const op = rng.pick(ops);
  const addMax = Math.round(byLevel(L, 10, 150));
  let a, b, ans;
  if (op === '+') { a = r(2, addMax); b = r(2, addMax); ans = a + b; }
  else if (op === '-') { a = r(5, addMax + 10); b = r(1, a - 1); ans = a - b; }
  else if (op === '×') {
    if (L >= 7 && rng.chance(0.5)) { a = r(11, L >= 9 ? 29 : 19); b = r(3, 9); }
    else { const m = Math.round(byLevel(L, 5, 12)); a = r(2, m); b = r(2, m); }
    ans = a * b;
  } else { b = r(L >= 7 ? 3 : 2, Math.round(byLevel(L, 6, 12))); ans = r(L >= 7 ? 4 : 2, L >= 8 ? 19 : 12); a = b * ans; }
  const truth = rng.chance(0.5);
  let shown = ans;
  if (!truth) {
    const cands = [ans + 1, ans - 1, ans + 2, ans - 2];
    if (ans >= 25) cands.push(ans + 10, ans - 10, ans + 10, ans - 10);
    if (ans >= 13) cands.push(swapDigits(ans), swapDigits(ans));
    if (op === '×') cands.push(ans + a, ans - a, ans + b, ans - b);
    const pool = cands.filter((v) => v != null && v > 0 && v !== ans);
    shown = rng.pick(pool);
  }
  // occasionally flip the layout: "51 = 17 × 3"
  const sym = op === '-' ? '−' : op;
  const flip = L >= 6 && rng.chance(0.25);
  return { text: flip ? `${shown} = ${a} ${sym} ${b}` : `${a} ${sym} ${b} = ${shown}`, truth };
}

export default {
  id: 'true-false-blitz',
  title: 'True or False Blitz',
  category: 'MATH',
  durationSec: 60,
  scoreScale: 900,
  howTo: [
    'Is the equation right? Decide fast.',
    'Swipe right or tap ✓ for True. Swipe left or tap ✗ for False.',
    'Keep a streak going to raise your multiplier.',
  ],
  mount(root, ctx) {
    const L = ctx.level, rng = ctx.rng;
    let score = 0, streak = 0, best = 0, right = 0, wrongN = 0, over = false, current = null, locked = false;
    let drag = null;
    const timeouts = new Set();
    const later = (fn, ms) => { const t = setTimeout(() => { timeouts.delete(t); fn(); }, ms); timeouts.add(t); };

    const multEl = el('span', { class: 'tf-mult' }, '×1');
    const pips = el('span', { class: 'tf-pips' }, [0, 1, 2, 3].map(() => el('i')));
    const deck = el('div', { class: 'tf-deck' });
    const fBtn = el('button', { class: 'tf-btn f', type: 'button', onpointerdown: (e) => { e.preventDefault(); answer(false); } }, el('span', {}, '✗'), 'False');
    const tBtn = el('button', { class: 'tf-btn t', type: 'button', onpointerdown: (e) => { e.preventDefault(); answer(true); } }, el('span', {}, '✓'), 'True');
    root.append(el('style', {}, STYLE), el('div', { class: 'tf' },
      el('div', { class: 'tf-meter' }, multEl, pips), deck,
      el('div', { class: 'tf-hint' }, '← False   ·   swipe   ·   True →'),
      el('div', { class: 'tf-btns' }, fBtn, tBtn)));

    const mult = () => Math.min(5, 1 + Math.floor(streak / 4));
    function showMeter(bump) {
      multEl.textContent = '×' + mult();
      [...pips.children].forEach((p, i) => p.classList.toggle('on', mult() < 5 ? i < streak % 4 : true));
      if (bump) { multEl.classList.remove('bump'); void multEl.offsetWidth; multEl.classList.add('bump'); }
      ctx.hud.setInfo(streak >= 2 ? `Streak ${streak}` : '');
    }

    function makeCard(st) {
      const card = el('div', { class: 'tf-card' }, el('span', { class: 'tf-stamp f' }, 'FALSE'), el('span', { class: 'tf-stamp t' }, 'TRUE'), el('div', {}, st.text));
      card.addEventListener('pointerdown', onDown);
      return card;
    }
    let backCard = null, backSt = null;
    function nextCard() {
      const st = backSt || makeStatement(L, rng);
      const node = backCard || makeCard(st);
      node.classList.remove('back'); node.classList.add('enter');
      current = { st, node, shownAt: performance.now() };
      backSt = makeStatement(L, rng);
      backCard = makeCard(backSt); backCard.classList.add('back');
      deck.prepend(backCard);
      if (!node.isConnected) deck.append(node);
      locked = false;
    }

    function answer(saidTrue, fromSwipe = false) {
      if (over || locked || !current) return;
      locked = true;
      const { st, node } = current;
      const ok = saidTrue === st.truth;
      const dir = saidTrue ? 1 : -1;
      node.classList.remove('enter');
      node.classList.add(ok ? 'good' : 'bad');
      node.querySelector(saidTrue ? '.tf-stamp.t' : '.tf-stamp.f').style.opacity = '1';
      if (ok) {
        const before = mult();
        streak++; best = Math.max(best, streak); right++;
        const fast = performance.now() - current.shownAt < 1800 ? 2 : 0;
        const pts = (10 + fast) * mult();
        score += pts; ctx.hud.setScore(score);
        sfx.correct();
        floatText(root, `+${pts}`, { x: saidTrue ? '70%' : '30%', y: '35%' });
        showMeter(mult() > before);
      } else {
        streak = 0; wrongN++;
        sfx.wrong();
        flash(deck, 'bad');
        floatText(root, st.truth ? 'It was true' : 'It was false', { y: '35%', color: 'var(--bf-danger)' });
        showMeter(false);
      }
      requestAnimationFrame(() => {
        node.classList.add('fly');
        node.style.transform = `translate(${dir * 130}%, ${fromSwipe ? 0 : -10}px) rotate(${dir * 18}deg)`;
        node.style.opacity = '0';
      });
      later(() => node.remove(), 340);
      later(nextCard, ok ? 120 : 420);
    }

    // ---- swipe ----
    function onDown(e) {
      if (over || locked || !current || e.currentTarget !== current.node) return;
      e.preventDefault();
      const node = current.node;
      node.setPointerCapture?.(e.pointerId);
      node.classList.remove('enter');
      drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, node };
      node.addEventListener('pointermove', onMove);
      node.addEventListener('pointerup', onUp);
      node.addEventListener('pointercancel', onUp);
    }
    function onMove(e) {
      if (!drag || e.pointerId !== drag.id) return;
      drag.dx = e.clientX - drag.x0;
      const dy = (e.clientY - drag.y0) * 0.25;
      drag.node.style.transform = `translate(${drag.dx}px, ${dy}px) rotate(${drag.dx / 18}deg)`;
      const t = Math.min(1, Math.abs(drag.dx) / 90);
      drag.node.querySelector('.tf-stamp.t').style.opacity = drag.dx > 0 ? t : 0;
      drag.node.querySelector('.tf-stamp.f').style.opacity = drag.dx < 0 ? t : 0;
    }
    function onUp(e) {
      if (!drag || e.pointerId !== drag.id) return;
      const { node, dx } = drag;
      node.removeEventListener('pointermove', onMove);
      node.removeEventListener('pointerup', onUp);
      node.removeEventListener('pointercancel', onUp);
      drag = null;
      if (Math.abs(dx) > 70) { answer(dx > 0, true); return; }
      node.classList.add('fly');
      node.style.transform = '';
      node.querySelectorAll('.tf-stamp').forEach((s) => (s.style.opacity = 0));
      later(() => node.classList.remove('fly'), 330);
    }

    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'ArrowLeft' || e.key === 'f' || e.key === 'F') answer(false);
      else if (e.key === 'ArrowRight' || e.key === 't' || e.key === 'T') answer(true);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);

    showMeter(false);
    nextCard();
    ctx.startTimer(60, () => {
      over = true;
      ctx.finish({ score, accuracy: right / Math.max(1, right + wrongN), stats: { right, wrong: wrongN, bestStreak: best } });
    });

    return {
      destroy() {
        window.removeEventListener('keydown', onKey);
        timeouts.forEach(clearTimeout); timeouts.clear();
      },
    };
  },
};
