// Rule Flip: sort cards left/right by SHAPE, COLOUR or COUNT. The rule switches; at level 7+
// the cue is hidden and the player infers the rule from feedback (Wisconsin-style).
import { el, sfx, flash, floatText, byLevel } from '../js/game-kit.js';

const RED = '#E5484D', BLUE = '#3E7BFA';     // fixed high-contrast card colours (read on light + dark)
const RULES = ['shape', 'colour', 'count'];
const RULE_LABEL = { shape: 'SHAPE', colour: 'COLOUR', count: 'COUNT' };

const shapeSvg = (shape, color, size = 24) => shape === 'circle'
  ? `<svg viewBox="0 0 24 24" width="${size}" height="${size}"><circle cx="12" cy="12" r="10" fill="${color}"/></svg>`
  : `<svg viewBox="0 0 24 24" width="${size}" height="${size}"><path d="M12 2.5 L22.5 21 H1.5 Z" fill="${color}" stroke="${color}" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
const ICONS = {
  shape: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><circle cx="7.5" cy="8" r="5"/><path d="M16.5 10 L22 20 H11 Z"/></svg>',
  colour: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5 C8 8 5.5 11.5 5.5 15 a6.5 6.5 0 0 0 13 0 C18.5 11.5 16 8 12 2.5 Z"/></svg>',
  count: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="6" cy="7" r="2.6"/><circle cx="18" cy="7" r="2.6"/><circle cx="6" cy="17" r="2.6"/><circle cx="18" cy="17" r="2.6"/><circle cx="12" cy="12" r="2.6"/></svg>',
  hidden: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M8.5 9 a3.5 3.5 0 1 1 5 3.2 c-1 .5-1.5 1.2-1.5 2.3 V16"/><circle cx="12" cy="20" r=".6" fill="currentColor"/></svg>',
};

function makeClock(ctx) {
  const tasks = new Set();
  let raf = 0, last = performance.now(), t = 0, dead = false;
  const loop = (now) => {
    if (dead) return;
    const dt = Math.min(250, now - last); last = now;
    if (!ctx.isPaused()) {
      t += dt;
      for (const task of [...tasks]) if (t >= task.at) { tasks.delete(task); task.fn(); }
    }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return {
    now: () => t + (ctx.isPaused() ? 0 : Math.min(250, performance.now() - last)),
    after(ms, fn) { const task = { at: t + ms, fn }; tasks.add(task); return task; },
    destroy() { dead = true; cancelAnimationFrame(raf); tasks.clear(); },
  };
}

const CSS = `
.rf { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 12px; }
.rf-cue { align-self: center; display: flex; align-items: center; gap: 10px; padding: 8px 18px 8px 10px; border-radius: 99px;
  background: var(--bf-accent); color: #fff; font-family: var(--bf-font-display); font-weight: 800; font-size: 22px; letter-spacing: .06em;
  box-shadow: 0 4px 0 rgba(0,0,0,.18); min-height: 48px; }
.rf-cue .ic { width: 32px; height: 32px; border-radius: 50%; background: rgba(255,255,255,.22); display: grid; place-items: center; }
.rf-cue .ic svg { width: 20px; height: 20px; }
.rf-cue.hid { background: var(--bf-surface); color: var(--bf-text-muted); box-shadow: 0 4px 0 var(--bf-border); font-size: 17px; }
.rf-cue.hid .ic { background: var(--bf-surface-2); }
.rf-cue.flip { animation: rf-flip .45s var(--bf-ease); }
.rf-sub { text-align: center; font-size: 13px; color: var(--bf-text-muted); min-height: 18px; line-height: 18px; margin-top: -4px; }
.rf-sub b { color: var(--bf-accent); }
.rf-pips { display: inline-flex; gap: 4px; vertical-align: middle; margin-left: 6px; }
.rf-pips i { width: 7px; height: 7px; border-radius: 50%; background: var(--bf-accent); }
.rf-stage { flex: 1; min-height: 0; container-type: size; display: grid; place-items: center; position: relative; touch-action: none; }
.rf-card { width: min(70cqw, 78cqh, 260px); aspect-ratio: 3 / 4; background: var(--bf-surface); border-radius: var(--bf-radius-lg);
  box-shadow: var(--bf-shadow-lg); display: grid; place-items: center; position: relative; cursor: grab; user-select: none;
  border: 3px solid transparent; transition: transform .18s var(--bf-ease), opacity .18s, border-color .15s; }
.rf-card.enter { animation: rf-enter .22s var(--bf-ease); }
.rf-card.drag { transition: none; }
.rf-card.good { border-color: var(--bf-success); }
.rf-card.bad { border-color: var(--bf-danger); }
.rf-shapes { display: grid; gap: 10%; width: 72%; justify-items: center; align-items: center; }
.rf-shapes svg { width: 100%; height: auto; max-width: 90px; display: block; }
.rf-mark { position: absolute; top: 8px; right: 10px; width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center;
  color: #fff; font-weight: 800; font-size: 18px; animation: rf-enter .2s var(--bf-ease); }
.rf-sides { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.rf-side { border: 2px solid var(--bf-border); background: var(--bf-surface); color: var(--bf-text); border-radius: var(--bf-radius);
  box-shadow: 0 4px 0 var(--bf-border); padding: 8px 10px; cursor: pointer; display: flex; flex-direction: column; gap: 4px;
  touch-action: manipulation; transition: transform .08s, box-shadow .08s, background .15s, border-color .15s; }
.rf-side:active { transform: translateY(3px); box-shadow: 0 1px 0 var(--bf-border); }
.rf-side .arrow { font-weight: 800; font-size: 18px; line-height: 1; color: var(--bf-text-muted); }
.rf-side.r { align-items: flex-end; }
.rf-row { display: flex; align-items: center; gap: 6px; height: 24px; padding: 0 6px; border-radius: 8px; font-size: 13px; font-weight: 700;
  color: var(--bf-text-muted); transition: opacity .2s, background .2s, color .2s; }
.rf-row svg { flex: none; }
.rf-row.dim { opacity: .3; }
.rf-row.act { background: var(--bf-accent-soft); color: var(--bf-text); opacity: 1; }
.rf-swatch { width: 18px; height: 18px; border-radius: 5px; flex: none; }
.rf-side.good { border-color: var(--bf-success); background: var(--bf-success-soft); }
.rf-side.bad { border-color: var(--bf-danger); background: var(--bf-danger-soft); }
@keyframes rf-enter { from { opacity: 0; transform: scale(.85); } to { opacity: 1; transform: scale(1); } }
@keyframes rf-flip { 0% { transform: rotateX(0); } 50% { transform: rotateX(90deg) scale(1.1); } 100% { transform: rotateX(0); } }
`;

export default {
  id: 'rule-flip',
  title: 'Rule Flip',
  category: 'EXECUTIVE',
  durationSec: 60,
  scoreScale: 900,
  howTo: [
    'The banner shows the rule: SHAPE, COLOUR or COUNT.',
    'Sort each card left or right by that rule: swipe, tap a side or use ← →.',
    'The rule flips without warning. At high levels it is hidden: work it out!',
  ],
  mount(root, ctx) {
    const { level: L, rng } = ctx;
    const mode = L <= 3 ? 'fixed' : L <= 6 ? 'random' : 'hidden';
    const fixedRun = [8, 7, 6][L - 1] || 6;
    const randRange = { 4: [4, 8], 5: [3, 7], 6: [3, 6] }[L] || [3, 6];
    const hiddenStreak = Math.round(byLevel(L, 7, 4));     // L7 → 6, L10 → 4 correct in a row before a switch
    const manyCounts = L >= 5;                              // L1–4: 1 vs 2, L5+: 1–2 vs 3–4
    const countLeft = manyCounts ? [1, 2] : [1];
    const countRight = manyCounts ? [3, 4] : [2];
    const clock = makeClock(ctx);

    root.append(el('style', {}, CSS));

    // ---- UI ----
    const cue = el('div', { class: 'rf-cue' });
    const sub = el('div', { class: 'rf-sub' });
    const stage = el('div', { class: 'rf-stage' });
    const countText = (arr) => arr.join('–');
    const dots = (n) => `<svg viewBox="0 0 ${n * 7} 8" width="${n * 7}" height="8">${Array.from({ length: n }, (_, i) => `<circle cx="${i * 7 + 3.5}" cy="4" r="3" fill="currentColor"/>`).join('')}</svg>`;
    const sideRows = (side) => {
      const left = side === 'l';
      return {
        shape: el('div', { class: 'rf-row', html: `${shapeSvg(left ? 'circle' : 'triangle', 'currentColor', 18)}<span>${left ? 'Circle' : 'Triangle'}</span>` }),
        colour: el('div', { class: 'rf-row' }, el('span', { class: 'rf-swatch', style: { background: left ? RED : BLUE } }), left ? 'Red' : 'Blue'),
        count: el('div', { class: 'rf-row', html: `${dots(left ? countLeft[countLeft.length - 1] : countRight[countRight.length - 1])}<span>${countText(left ? countLeft : countRight)}</span>` }),
      };
    };
    const rowsL = sideRows('l'), rowsR = sideRows('r');
    const btnL = el('button', { class: 'rf-side', type: 'button', 'aria-label': 'Sort left', onpointerdown: (e) => { e.preventDefault(); answer(0); } },
      el('span', { class: 'arrow' }, '←'), rowsL.shape, rowsL.colour, rowsL.count);
    const btnR = el('button', { class: 'rf-side r', type: 'button', 'aria-label': 'Sort right', onpointerdown: (e) => { e.preventDefault(); answer(1); } },
      el('span', { class: 'arrow' }, '→'), rowsR.shape, rowsR.colour, rowsR.count);
    root.append(el('div', { class: 'rf' }, cue, sub, stage, el('div', { class: 'rf-sides' }, btnL, btnR)));

    // ---- state ----
    let rule = rng.pick(RULES);
    let runLeft = 0, streakInRule = 0, justSwitched = false;
    let card = null, cardEl = null, shownAt = 0, busy = false, done = false;
    let score = 0, correct = 0, wrong = 0, streak = 0, switches = 0;
    const rtSwitch = [], rtOther = [];

    const newRun = () => {
      if (mode === 'fixed') runLeft = fixedRun;
      else if (mode === 'random') runLeft = rng.int(randRange[0], randRange[1]);
      else runLeft = Infinity;
      streakInRule = 0;
    };
    const switchRule = () => {
      const old = rule;
      rule = rng.pick(RULES.filter((r) => r !== old));
      switches++; justSwitched = true;
      newRun();
      if (mode !== 'hidden') { sfx.tick(); cue.classList.remove('flip'); void cue.offsetWidth; cue.classList.add('flip'); }
      return old;
    };

    const renderCue = () => {
      if (mode === 'hidden') {
        cue.className = 'rf-cue hid';
        cue.innerHTML = `<span class="ic">${ICONS.hidden}</span>Find the rule`;
        sub.textContent = 'It changes after a run of correct sorts';
      } else {
        cue.classList.remove('hid');
        cue.innerHTML = `<span class="ic">${ICONS[rule]}</span>${RULE_LABEL[rule]}`;
        if (mode === 'fixed') sub.innerHTML = `Switch in<span class="rf-pips">${'<i></i>'.repeat(Math.max(0, runLeft))}</span>`;
        else sub.innerHTML = justSwitched ? '<b>Rule switched!</b>' : 'The rule can switch at any time';
      }
      for (const r of RULES) {
        for (const rows of [rowsL, rowsR]) {
          rows[r].classList.toggle('act', mode !== 'hidden' && r === rule);
          rows[r].classList.toggle('dim', mode !== 'hidden' && r !== rule);
        }
      }
    };

    const sideFor = (c, r) => (r === 'shape' ? (c.shape === 'circle' ? 0 : 1)
      : r === 'colour' ? (c.colour === RED ? 0 : 1) : (countLeft.includes(c.count) ? 0 : 1));

    const makeCard = (oldRule) => {
      for (let tries = 0; tries < 30; tries++) {
        const c = {
          shape: rng.pick(['circle', 'triangle']),
          colour: rng.pick([RED, BLUE]),
          count: rng.pick([...countLeft, ...countRight]),
        };
        // right after a switch, make the card disagree between old and new rule so the switch matters
        if (oldRule && sideFor(c, oldRule) === sideFor(c, rule)) continue;
        if (card && c.shape === card.shape && c.colour === card.colour && c.count === card.count) continue;
        return c;
      }
      return { shape: 'circle', colour: RED, count: 1 };
    };

    const showCard = (oldRule) => {
      card = makeCard(oldRule);
      const cols = card.count === 1 ? 1 : 2;
      const shapes = el('div', { class: 'rf-shapes', style: { gridTemplateColumns: `repeat(${cols}, 1fr)`, width: card.count === 1 ? '56%' : '72%' } },
        Array.from({ length: card.count }, () => el('span', { html: shapeSvg(card.shape, card.colour, 64), style: { display: 'contents' } })));
      cardEl = el('div', { class: 'rf-card enter', role: 'img',
        'aria-label': `${card.count} ${card.colour === RED ? 'red' : 'blue'} ${card.shape}${card.count > 1 ? 's' : ''}` }, shapes);
      if (card.count === 3) { const svgs = shapes.querySelectorAll('svg'); svgs[2].style.gridColumn = '1 / span 2'; svgs[2].style.width = '50%'; }
      stage.replaceChildren(cardEl);
      renderCue();
      shownAt = clock.now();
      busy = false;
    };

    function answer(side) {
      if (busy || done || ctx.isPaused() || !cardEl) return;
      busy = true;
      const rt = clock.now() - shownAt;
      const ok = sideFor(card, rule) === side;
      const btn = side === 0 ? btnL : btnR;
      btn.classList.remove('good', 'bad'); btn.classList.add(ok ? 'good' : 'bad');
      clock.after(220, () => btn.classList.remove('good', 'bad'));
      cardEl.classList.remove('drag');
      cardEl.classList.add(ok ? 'good' : 'bad');
      cardEl.append(el('div', { class: 'rf-mark', style: { background: ok ? 'var(--bf-success)' : 'var(--bf-danger)' } }, ok ? '✓' : '✗'));
      if (ok) {
        correct++; streak++; streakInRule++;
        const pts = 10 + Math.min(streak, 5) * 2;
        score += pts;
        ctx.hud.setScore(score);
        sfx.correct();
        floatText(root, '+' + pts, { x: side === 0 ? '30%' : '70%', y: '45%' });
        (justSwitched ? rtSwitch : rtOther).push(rt);
      } else {
        wrong++; streak = 0; streakInRule = 0;
        sfx.wrong();
        flash(cardEl, 'bad');
      }
      ctx.hud.setInfo(streak >= 3 ? `Streak ${streak}` : '');
      justSwitched = false;
      const el0 = cardEl;
      const flyDelay = ok ? 60 : 300;
      clock.after(flyDelay, () => {
        el0.style.transform = `translateX(${side === 0 ? -120 : 120}%) rotate(${side === 0 ? -14 : 14}deg)`;
        el0.style.opacity = '0';
      });
      clock.after(flyDelay + 170, () => {
        if (done) return;
        runLeft--;
        let old = null;
        if (mode === 'hidden' ? streakInRule >= hiddenStreak : runLeft <= 0) old = switchRule();
        showCard(old);
      });
    }

    // ---- swipe ----
    let drag = null;
    const onDown = (e) => {
      if (busy || done || !cardEl || ctx.isPaused()) return;
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
      cardEl.classList.add('drag');
      try { stage.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    };
    const onMove = (e) => {
      if (!drag || e.pointerId !== drag.id || !cardEl) return;
      const dx = e.clientX - drag.x;
      cardEl.style.transform = `translateX(${dx}px) rotate(${dx / 20}deg)`;
    };
    const onUp = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      drag = null;
      if (!cardEl) return;
      if (Math.abs(dx) > 50 && !busy) answer(dx < 0 ? 0 : 1);
      else { cardEl.classList.remove('drag'); cardEl.style.transform = ''; }
    };
    stage.addEventListener('pointerdown', onDown);
    stage.addEventListener('pointermove', onMove);
    stage.addEventListener('pointerup', onUp);
    stage.addEventListener('pointercancel', onUp);

    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const k = e.key.toLowerCase();
      if (e.key === 'ArrowLeft' || k === 'a') answer(0);
      else if (e.key === 'ArrowRight' || k === 'd' || k === 'l') answer(1);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);

    const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
    function end() {
      if (done) return;
      done = true;
      const total = correct + wrong;
      const all = rtSwitch.concat(rtOther);
      ctx.finish({
        score,
        accuracy: total ? correct / total : 0,
        stats: {
          correct, wrong, switches,
          avgRtMs: Math.round(mean(all)),
          switchCostMs: rtSwitch.length && rtOther.length ? Math.round(mean(rtSwitch) - mean(rtOther)) : 0,
        },
      });
    }

    newRun();
    ctx.hud.setScore(0);
    showCard(null);
    const timer = ctx.startTimer(60, end);

    return {
      destroy() {
        done = true;
        clock.destroy();
        timer.stop();
        window.removeEventListener('keydown', onKey);
      },
    };
  },
};
