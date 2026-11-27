// Focus Sprint: a gentle, ADHD-friendly focus timer with a chai-cooling or plant-growing visual. Unscored.
import { el, sfx } from '../js/game-kit.js';

const KIND = 'focus-sprint';
const MINUTES = [5, 10, 15, 25];
const QUICK_TASKS = ['Study', 'Emails', 'Tidy up', 'Reading', 'Deep work'];
const NOTICE = [
  'Noticing is the skill!', 'Caught it. Back you go.', 'Brains wander. You came back.', 'Nice catch. No guilt.',
  'That’s a rep for your focus muscle.', 'Gently, back to it.', 'Every return counts.',
];
const BREAKS = [
  'Stand up and reach both arms to the ceiling. Hold for 5 breaths.',
  'Roll your shoulders back slowly, 5 times. Then forwards, 5 times.',
  'Walk to the kitchen, drink a glass of water, walk back.',
  'Gently tilt your head ear to shoulder, each side for 3 breaths.',
  'Look out of the window at something far away for 20 seconds.',
  'Shake out your hands and feet like you’re drying them off.',
  'Stand and do 10 slow heel raises, holding the chair if needed.',
  'Interlock your fingers and stretch your arms forward, back rounded.',
];
const BREAK_SEC = 60;

const CSS = `
.fs-wrap { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 12px; padding: 2px 2px 10px; }
.fs-h { font-family: var(--bf-font-display); font-size: clamp(22px, 6vw, 28px); font-weight: 700; margin: 0; line-height: 1.15; text-align: center; }
.fs-p { margin: 0; color: var(--bf-text-muted); font-size: 15px; line-height: 1.45; text-align: center; }
.fs-small { margin: 0; font-size: 12px; color: var(--bf-text-muted); text-align: center; line-height: 1.4; }
.fs-label { font-size: 12px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--bf-text-muted); margin-bottom: -4px; }
.fs-today { display: flex; align-items: center; justify-content: center; gap: 8px; padding: 10px 14px; border-radius: var(--bf-radius); background: var(--bf-accent-soft);
  font-size: 14px; font-weight: 600; }
.fs-today b { font-family: var(--bf-font-display); font-size: 20px; color: var(--bf-accent); font-variant-numeric: tabular-nums; }
.fs-in { width: 100%; font: inherit; font-size: 16px; color: var(--bf-text); background: var(--bf-surface); border: 2px solid var(--bf-border);
  border-radius: var(--bf-radius); padding: 12px 14px; outline: none; transition: border-color .15s; }
.fs-in::placeholder { color: var(--bf-text-muted); opacity: .8; }
.fs-in:focus { border-color: var(--bf-accent); }
.fs-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.fs-chip { min-height: 40px; padding: 6px 12px; border-radius: 99px; border: 2px solid var(--bf-border); background: var(--bf-surface); cursor: pointer;
  font-size: 13px; font-weight: 600; }
.fs-chip[aria-pressed="true"] { border-color: var(--bf-accent); background: var(--bf-accent-soft); }
.fs-seg { display: grid; gap: 8px; }
.fs-seg.four { grid-template-columns: repeat(4, 1fr); }
.fs-seg.two { grid-template-columns: 1fr 1fr; }
.fs-opt { min-height: 52px; border-radius: var(--bf-radius); border: 2px solid var(--bf-border); background: var(--bf-surface); cursor: pointer; padding: 8px 6px;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; transition: border-color .15s, background .15s; }
.fs-opt b { font-size: 17px; font-variant-numeric: tabular-nums; }
.fs-opt small { font-size: 11px; color: var(--bf-text-muted); }
.fs-opt[aria-checked="true"] { border-color: var(--bf-accent); background: var(--bf-accent-soft); }
.fs-opt:focus-visible, .fs-chip:focus-visible, .fs-row .bf-btn:focus-visible, .fs-distract:focus-visible { outline: 3px solid var(--bf-accent); outline-offset: 2px; }
.fs-task { text-align: center; font-weight: 700; font-size: 16px; overflow-wrap: anywhere; }
.fs-task small { display: block; font-weight: 600; font-size: 11px; letter-spacing: .06em; text-transform: uppercase; color: var(--bf-text-muted); }
.fs-viz { align-self: center; width: min(62vw, 240px, 34dvh); aspect-ratio: 1; position: relative; }
.fs-viz svg { width: 100%; height: 100%; display: block; overflow: visible; }
.fs-caption { text-align: center; font-size: 13px; font-weight: 600; color: var(--bf-text-muted); margin-top: -6px; }
.fs-time { text-align: center; font-family: var(--bf-font-display); font-weight: 800; font-size: clamp(40px, 12vw, 56px); line-height: 1;
  font-variant-numeric: tabular-nums; color: var(--bf-text); }
.fs-bar { height: 8px; border-radius: 99px; background: var(--bf-surface-2); overflow: hidden; }
.fs-bar i { display: block; height: 100%; width: 100%; background: var(--bf-accent); transform-origin: left; transform: scaleX(0); border-radius: inherit; }
.fs-distract { min-height: 60px; border-radius: var(--bf-radius-lg); border: 2px dashed var(--bf-border); background: var(--bf-surface); cursor: pointer;
  display: flex; align-items: center; justify-content: center; gap: 10px; font-weight: 700; font-size: 16px; transition: transform .08s, border-color .2s; }
.fs-distract:active { transform: translateY(2px); }
.fs-distract .fs-tally { min-width: 30px; height: 30px; padding: 0 8px; border-radius: 99px; display: grid; place-items: center; background: var(--bf-accent-soft);
  color: var(--bf-accent); font-variant-numeric: tabular-nums; }
.fs-distract kbd { font: 600 11px var(--bf-font-body); color: var(--bf-text-muted); border: 1px solid var(--bf-border); border-radius: 6px; padding: 1px 6px; }
.fs-msg { min-height: 20px; text-align: center; font-size: 14px; font-weight: 600; color: var(--bf-accent); }
.fs-msg.pop { animation: bf-fade .4s var(--bf-ease); }
.fs-row { display: flex; gap: 10px; margin-top: auto; padding-top: 4px; }
.fs-row .bf-btn { flex: 1; }
.fs-break { padding: 16px; border-radius: var(--bf-radius-lg); background: var(--bf-surface); box-shadow: var(--bf-shadow); text-align: center;
  font-size: 17px; line-height: 1.45; font-weight: 600; }
.fs-break small { display: block; font-size: 11px; letter-spacing: .06em; text-transform: uppercase; color: var(--bf-accent); margin-bottom: 6px; font-weight: 700; }
.fs-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.fs-stats div { background: var(--bf-surface); border-radius: var(--bf-radius); padding: 10px 6px; text-align: center; box-shadow: var(--bf-shadow); }
.fs-stats b { display: block; font-size: 20px; font-variant-numeric: tabular-nums; }
.fs-stats small { font-size: 11px; color: var(--bf-text-muted); }
.fs-err { margin: 0; color: var(--bf-danger); font-size: 13px; text-align: center; }
.fs-steam path { animation: fs-rise 3.2s ease-in-out infinite; transform-box: fill-box; transform-origin: bottom; }
.fs-steam path:nth-child(2) { animation-delay: .9s; }
.fs-steam path:nth-child(3) { animation-delay: 1.8s; }
@keyframes fs-rise { 0% { transform: translateY(6px) scaleY(.8); opacity: 0; } 40% { opacity: 1; } 100% { transform: translateY(-8px) scaleY(1.05); opacity: 0; } }
.fs-leaf { transform-box: fill-box; transition: transform .8s var(--bf-ease), opacity .8s; }
.fs-paused .fs-steam path { animation-play-state: paused; }
@media (prefers-reduced-motion: reduce) { .fs-steam path { animation: none; opacity: .8; } }
`;

const CHAI_SVG = `<svg viewBox="0 0 200 200" aria-hidden="true">
  <g class="fs-steam" fill="none" stroke="var(--bf-text-muted)" stroke-width="5" stroke-linecap="round">
    <path d="M78 70c-10-12 10-18 0-32"/><path d="M100 66c-10-12 10-18 0-32"/><path d="M122 70c-10-12 10-18 0-32"/>
  </g>
  <ellipse cx="100" cy="176" rx="70" ry="10" fill="var(--bf-surface-2)"/>
  <path d="M146 104h8a20 20 0 0 1 0 40h-12" fill="none" stroke="var(--bf-text-muted)" stroke-width="8" stroke-linecap="round"/>
  <path d="M46 88h108l-10 70a14 14 0 0 1-14 12H70a14 14 0 0 1-14-12z" fill="var(--bf-surface)" stroke="var(--bf-text-muted)" stroke-width="5" stroke-linejoin="round"/>
  <clipPath id="fs-cup"><path d="M49 92h102l-9.5 65.5a12 12 0 0 1-12 10.5H70.5a12 12 0 0 1-12-10.5z"/></clipPath>
  <g clip-path="url(#fs-cup)"><rect class="fs-tea" x="40" y="100" width="120" height="80"/>
    <path class="fs-foam" d="M40 100q15-6 30 0t30 0 30 0 30 0v6H40z"/></g>
  <path d="M46 88h108" stroke="var(--bf-text-muted)" stroke-width="5" stroke-linecap="round"/>
</svg>`;

const PLANT_SVG = `<svg viewBox="0 0 200 200" aria-hidden="true">
  <ellipse cx="100" cy="182" rx="60" ry="8" fill="var(--bf-surface-2)"/>
  <g class="fs-plant">
    <path class="fs-stem" d="M100 150V40" stroke="var(--bf-success)" stroke-width="6" stroke-linecap="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100" fill="none"/>
    <path class="fs-leaf" data-at="0.15" d="M100 136c-20 2-32-8-34-24 18-2 32 8 34 24z" fill="var(--bf-success)" opacity="0"/>
    <path class="fs-leaf" data-at="0.32" d="M100 120c20 2 32-8 34-24-18-2-32 8-34 24z" fill="var(--bf-success)" opacity="0"/>
    <path class="fs-leaf" data-at="0.5" d="M100 100c-18 2-28-6-30-20 16-2 28 6 30 20z" fill="var(--bf-success)" opacity="0"/>
    <path class="fs-leaf" data-at="0.68" d="M100 84c18 2 28-6 30-20-16-2-28 6-30 20z" fill="var(--bf-success)" opacity="0"/>
    <g class="fs-leaf fs-flower" data-at="0.98" opacity="0">
      <circle cx="100" cy="30" r="10" fill="var(--bf-gold)"/><circle cx="100" cy="14" r="9" fill="var(--bf-primary)"/>
      <circle cx="115" cy="25" r="9" fill="var(--bf-primary)"/><circle cx="109" cy="43" r="9" fill="var(--bf-primary)"/>
      <circle cx="91" cy="43" r="9" fill="var(--bf-primary)"/><circle cx="85" cy="25" r="9" fill="var(--bf-primary)"/>
      <circle cx="100" cy="30" r="8" fill="var(--bf-gold)"/>
    </g>
  </g>
  <path d="M62 148h76l-8 32H70z" fill="var(--bf-primary-strong)"/>
  <rect x="56" y="140" width="88" height="14" rx="5" fill="var(--bf-primary)"/>
</svg>`;

const fmt = (sec) => { const s = Math.max(0, Math.ceil(sec)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

export default {
  id: 'focus-sprint',
  title: 'Focus Sprint',
  category: 'MIND',
  unscored: true,
  durationSec: 600,
  howTo: [
    'Name one small task and pick 5, 10, 15 or 25 minutes.',
    'Mind wandered? Tap “Got distracted”, no guilt. Noticing is the skill!',
    'For practice and wellbeing, not a medical treatment.',
  ],
  mount(root, ctx) {
    const rng = ctx.rng;
    let destroyed = false;
    let task = '', minutes = 10, visual = 'chai';
    let todayMin = 0, todayLoaded = false;
    // sprint state
    let phase = 'setup', elapsed = 0, last = 0, distractions = 0, tick = 0, wakeLock = null, wantWake = false;
    let breakLeft = BREAK_SEC, breakRunning = false;
    let saveResult = null;
    let ui = {};
    const timeouts = new Set();
    const later = (fn, ms) => { const id = setTimeout(() => { timeouts.delete(id); if (!destroyed) fn(); }, ms); timeouts.add(id); };

    root.append(el('style', {}, CSS));
    const wrap = el('div', { class: 'fs-wrap' });
    root.append(wrap);

    // ---------------- wake lock ----------------
    async function lockScreen() {
      wantWake = true;
      if (!('wakeLock' in navigator) || wakeLock || document.hidden) return;
      try {
        const l = await navigator.wakeLock.request('screen');
        if (destroyed || !wantWake) { l.release().catch(() => {}); return; }
        wakeLock = l;
        l.addEventListener?.('release', () => { if (wakeLock === l) wakeLock = null; });
      } catch (_) { /* not allowed or unsupported: fine */ }
    }
    function unlockScreen() {
      wantWake = false;
      const l = wakeLock; wakeLock = null;
      try { l?.release?.().catch(() => {}); } catch (_) { /* ignore */ }
    }

    // ---------------- today total ----------------
    (async () => {
      try {
        const items = await ctx.list(KIND);
        const now = new Date();
        todayMin = (Array.isArray(items) ? items : []).reduce((sum, it) => {
          const d = new Date(it?.createdAt);
          if (isNaN(d) || !sameDay(d, now)) return sum;
          const m = Number(it?.data?.focusedMinutes ?? (it?.data?.completed ? it?.data?.minutes : 0));
          return sum + (Number.isFinite(m) && m > 0 ? Math.min(m, 180) : 0);
        }, 0);
      } catch (_) { todayMin = 0; }
      todayLoaded = true;
      if (!destroyed && phase === 'setup' && ui.today) ui.today.replaceChildren(...todayContent());
    })();
    const todayContent = () => [el('span', {}, 'Focused today'), el('b', {}, todayLoaded ? Math.round(todayMin) : '…'), el('span', {}, 'min')];

    // ---------------- setup ----------------
    function setup() {
      phase = 'setup';
      ctx.hud.setInfo('');
      const input = el('input', { class: 'fs-in', type: 'text', maxlength: 60, placeholder: 'e.g. Finish chapter 3 notes', 'aria-label': 'Task name', value: task });
      const startBtn = el('button', { class: 'bf-btn', type: 'button' }, 'Start sprint');
      const chips = el('div', { class: 'fs-chips', role: 'group', 'aria-label': 'Quick task names' });
      const drawChips = () => chips.replaceChildren(...QUICK_TASKS.map((q) => el('button', {
        class: 'fs-chip', type: 'button', 'aria-pressed': String(task === q),
        onclick: () => { sfx.tap(); task = q; input.value = q; drawChips(); refresh(); },
      }, q)));
      const refresh = () => { startBtn.disabled = !task.trim(); };
      input.addEventListener('input', () => { task = input.value; drawChips(); refresh(); });
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && task.trim()) { e.preventDefault(); begin(); } });
      startBtn.addEventListener('click', () => begin());
      drawChips(); refresh();
      ui = { today: el('div', { class: 'fs-today', 'aria-live': 'polite' }, ...todayContent()) };
      wrap.replaceChildren(
        el('h2', { class: 'fs-h' }, 'One small thing, for a little while'),
        el('p', { class: 'fs-p' }, 'Short sprints are easier to start. Pick one task and a time that feels doable.'),
        ui.today,
        el('div', { class: 'fs-label' }, 'Task'),
        input, chips,
        el('div', { class: 'fs-label' }, 'Minutes'),
        radio('Minutes', MINUTES.map((m) => ({ v: m, title: String(m), sub: 'min' })), () => minutes, (v) => { minutes = v; }, 'four'),
        el('div', { class: 'fs-label' }, 'Watch it happen'),
        radio('Visual', [{ v: 'chai', title: '☕ Chai', sub: 'cools down' }, { v: 'plant', title: '🌱 Plant', sub: 'grows' }], () => visual, (v) => { visual = v; }, 'two'),
        startBtn,
        el('p', { class: 'fs-small' }, 'Tip: silence notifications for a while. For practice and wellbeing, not a medical treatment.'),
      );
      wrap.scrollTop = 0;
    }

    function radio(label, items, get, set, cls) {
      const box = el('div', { class: 'fs-seg ' + cls, role: 'radiogroup', 'aria-label': label });
      const draw = (focus) => {
        box.replaceChildren(...items.map((it, i) => {
          const on = get() === it.v;
          const b = el('button', { class: 'fs-opt', type: 'button', role: 'radio', 'aria-checked': String(on), tabindex: on ? 0 : -1,
            onclick: () => { sfx.tap(); set(it.v); draw(true); } }, el('b', {}, it.title), el('small', {}, it.sub));
          b.addEventListener('keydown', (e) => {
            const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
            if (!dir) return;
            e.preventDefault(); set(items[(i + dir + items.length) % items.length].v); draw(true);
          });
          return b;
        }));
        if (focus) box.querySelector('[aria-checked="true"]')?.focus();
      };
      draw(false);
      return box;
    }

    // ---------------- sprint ----------------
    function begin() {
      task = task.trim().replace(/\s+/g, ' ').slice(0, 60);
      if (!task) return;
      sfx.tap();
      phase = 'sprint';
      elapsed = 0; distractions = 0;
      buildSprint();
      lockScreen();
      last = performance.now();
      clearInterval(tick);
      tick = setInterval(step, 250);
      step();
    }

    function buildSprint() {
      const viz = el('div', { class: 'fs-viz', html: visual === 'chai' ? CHAI_SVG : PLANT_SVG });
      const time = el('div', { class: 'fs-time', role: 'timer', 'aria-label': 'Time left' }, fmt(minutes * 60));
      const caption = el('div', { class: 'fs-caption' }, '');
      const bar = el('i');
      const tally = el('span', { class: 'fs-tally' }, '0');
      const msg = el('div', { class: 'fs-msg', 'aria-live': 'polite' }, '');
      const distractBtn = el('button', { class: 'fs-distract', type: 'button' }, 'Got distracted', tally,
        window.matchMedia('(pointer: fine)').matches ? el('kbd', {}, 'D') : null);
      distractBtn.addEventListener('click', distracted);
      wrap.replaceChildren(
        el('div', { class: 'fs-task' }, el('small', {}, `${minutes}-minute sprint`), task),
        viz, caption, time,
        el('div', { class: 'fs-bar', role: 'progressbar', 'aria-label': 'Sprint progress', 'aria-valuemin': 0, 'aria-valuemax': 100 }, bar),
        distractBtn, msg,
        el('div', { class: 'fs-row' }, el('button', { class: 'bf-btn secondary', type: 'button', onclick: () => endSprint(false) }, 'End sprint')),
      );
      wrap.scrollTop = 0;
      ui = { viz, caption, time, bar, tally, msg, distractBtn,
        tea: viz.querySelector('.fs-tea'), foam: viz.querySelector('.fs-foam'), steam: viz.querySelector('.fs-steam'),
        stem: viz.querySelector('.fs-stem'), leaves: [...viz.querySelectorAll('.fs-leaf')] };
      if (ui.tea) { ui.tea.style.fill = teaColour(0); ui.foam.style.fill = 'color-mix(in srgb, var(--bf-gold) 30%, var(--bf-surface))'; }
      drawProgress(0);
    }

    // hot chai = saffron-brown; cooling = paler, milkier
    const teaColour = (p) => `color-mix(in srgb, color-mix(in srgb, var(--bf-primary-strong) 50%, var(--bf-text-muted)) ${Math.round(100 - 30 * p)}%, var(--bf-gold))`;

    const CAPTIONS = { chai: ['Piping hot', 'Cooling nicely', 'Almost sip-ready'], plant: ['Seed sprouting', 'Leaves unfolding', 'Nearly blooming'] };
    function drawProgress(p) {
      const cap = CAPTIONS[visual][Math.min(2, Math.floor(p * 3))];
      if (ui.caption.textContent !== cap) ui.caption.textContent = cap;
      ui.bar.style.transform = `scaleX(${p.toFixed(4)})`;
      ui.bar.parentElement.setAttribute('aria-valuenow', Math.round(p * 100));
      if (ui.tea) {
        ui.tea.style.fill = teaColour(p);
        ui.steam.style.opacity = String(Math.max(0, 1 - p * 1.05).toFixed(3));
      }
      if (ui.stem) {
        ui.stem.setAttribute('stroke-dashoffset', String((100 - Math.min(1, p * 1.15) * 100).toFixed(2)));
        ui.leaves.forEach((lf) => {
          const on = p >= Number(lf.dataset.at);
          lf.setAttribute('opacity', on ? '1' : '0');
          lf.style.transform = on ? 'scale(1)' : 'scale(.4)';
          lf.style.transformOrigin = 'center';
        });
      }
    }

    function step() {
      if (destroyed || phase !== 'sprint') return;
      const now = performance.now();
      const dt = now - last; last = now;
      // ignore huge gaps (device asleep / tab frozen) and paused time
      if (!ctx.isPaused() && dt > 0 && dt < 2000) elapsed += dt / 1000;
      const total = minutes * 60;
      const left = total - elapsed;
      ui.time.textContent = fmt(left);
      drawProgress(Math.min(1, elapsed / total));
      ctx.hud.setInfo(`${fmt(left)} left`);
      if (left <= 0) endSprint(true);
    }

    function distracted() {
      if (phase !== 'sprint' || ctx.isPaused()) return;
      distractions++;
      sfx.tap();
      ui.tally.textContent = distractions;
      ui.msg.textContent = NOTICE[(distractions - 1) % NOTICE.length];
      ui.msg.classList.remove('pop'); void ui.msg.offsetWidth; ui.msg.classList.add('pop');
    }

    async function endSprint(completed) {
      if (phase !== 'sprint') return;
      phase = 'break';
      clearInterval(tick); tick = 0;
      unlockScreen();
      ctx.hud.setInfo('');
      const focusedMinutes = Math.round((completed ? minutes : elapsed / 60) * 10) / 10;
      if (completed) sfx.correct(); else sfx.tap();
      const data = { task, minutes, focusedMinutes, distractions, completed };
      todayMin += focusedMinutes;
      breakScreen(completed, focusedMinutes);
      saveResult = 'saving';
      try { await ctx.save(KIND, data); saveResult = 'ok'; } catch (_) { saveResult = 'fail'; }
      if (!destroyed && ui.err && saveResult === 'fail') { ui.err.hidden = false; }
    }

    function breakScreen(completed, focusedMinutes) {
      const tip = rng.pick(BREAKS);
      breakLeft = BREAK_SEC; breakRunning = false;
      const btime = el('b', {}, fmt(breakLeft));
      const startBreak = el('button', { class: 'bf-btn secondary', type: 'button' }, 'Start break');
      const doneBtn = el('button', { class: 'bf-btn', type: 'button', onclick: () => done(completed, focusedMinutes) }, 'Done');
      const err = el('p', { class: 'fs-err', role: 'alert', hidden: true }, 'Couldn’t save this sprint to your log, but the focus still counts.');
      startBreak.addEventListener('click', () => {
        if (breakRunning) return;
        breakRunning = true; startBreak.disabled = true; startBreak.textContent = 'Stretching…';
        last = performance.now();
        clearInterval(tick);
        tick = setInterval(() => {
          if (destroyed) return;
          const now = performance.now(); const dt = now - last; last = now;
          if (!ctx.isPaused() && dt < 2000) breakLeft -= dt / 1000;
          btime.textContent = fmt(breakLeft);
          if (breakLeft <= 0) {
            clearInterval(tick); tick = 0; breakRunning = false;
            startBreak.textContent = 'Break done'; sfx.correct();
            doneBtn.focus({ preventScroll: true });
          }
        }, 250);
      });
      wrap.replaceChildren(
        el('h2', { class: 'fs-h' }, completed ? 'Sprint done!' : 'Sprint ended, and that’s okay'),
        el('p', { class: 'fs-p' }, completed
          ? `You stayed with “${task}” for ${minutes} minutes.`
          : `You gave “${task}” ${fmtMin(focusedMinutes)}. Starting is often the hardest part.`),
        el('div', { class: 'fs-stats' },
          el('div', {}, el('b', {}, fmtMin(focusedMinutes, true)), el('small', {}, 'Focused')),
          el('div', {}, el('b', {}, distractions), el('small', {}, distractions === 1 ? 'Distraction noticed' : 'Distractions noticed')),
          el('div', {}, el('b', {}, Math.round(todayMin)), el('small', {}, 'Min today'))),
        el('div', { class: 'fs-break' }, el('small', {}, 'Micro-break'), tip),
        el('div', { class: 'fs-today' }, el('span', {}, 'Break timer'), btime),
        err,
        el('div', { class: 'fs-row' }, startBreak, doneBtn),
      );
      ui = { err };
      if (saveResult === 'fail') err.hidden = false;
      wrap.scrollTop = 0;
      later(() => doneBtn.focus({ preventScroll: true }), 50);
    }

    const fmtMin = (m, short) => {
      if (m < 1) { const s = Math.round(m * 60); return short ? `${s}s` : `${s} seconds`; }
      const r = Math.round(m * 10) / 10;
      return short ? `${r}m` : `${r} minute${r === 1 ? '' : 's'}`;
    };

    function done(completed, focusedMinutes) {
      phase = 'done';
      clearInterval(tick); tick = 0;
      ctx.finish({
        score: 0, accuracy: 1,
        title: completed ? 'Focus sprint complete' : 'Every minute counts',
        summary: `${fmtMin(focusedMinutes)} on “${task}” · ${distractions} distraction${distractions === 1 ? '' : 's'} noticed. Today: ${Math.round(todayMin)} focus minute${Math.round(todayMin) === 1 ? '' : 's'}.`,
      });
    }

    const onKey = (e) => {
      if (phase !== 'sprint' || ctx.isPaused() || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'd' || e.key === 'D') { e.preventDefault(); distracted(); flashBtn(); }
    };
    const flashBtn = () => { ui.distractBtn?.classList.add('bf-good-flash'); later(() => ui.distractBtn?.classList.remove('bf-good-flash'), 400); };
    window.addEventListener('keydown', onKey);
    // the browser drops a wake lock when the page is hidden; take it again when we come back mid-sprint
    const onVis = () => { if (!document.hidden && phase === 'sprint' && wantWake && !ctx.isPaused()) lockScreen(); };
    document.addEventListener('visibilitychange', onVis);

    setup();

    return {
      pause() {
        wrap.classList.add('fs-paused');
        if (phase === 'sprint') { unlockScreen(); wantWake = true; }
      },
      resume() {
        wrap.classList.remove('fs-paused');
        last = performance.now();
        if (phase === 'sprint') lockScreen();
      },
      destroy() {
        destroyed = true;
        clearInterval(tick); tick = 0;
        timeouts.forEach(clearTimeout); timeouts.clear();
        window.removeEventListener('keydown', onKey);
        document.removeEventListener('visibilitychange', onVis);
        unlockScreen();
      },
    };
  },
};
