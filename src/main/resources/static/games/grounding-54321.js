// 5-4-3-2-1 Grounding: a guided senses exercise to come back to the present. Unscored.
import { el, sfx } from '../js/game-kit.js';

const KIND = 'grounding-54321';
const HELPLINE = 'Need to talk to someone? India: Tele-MANAS 14416 (free, 24x7)';

// DOM append/replace that skips null/false children (plain DOM APIs would print them as text)
const put = (node, ...kids) => node.replaceChildren(...kids.flat().filter((k) => k != null && k !== false));
const add = (node, ...kids) => node.append(...kids.flat().filter((k) => k != null && k !== false));

const SENSES = [
  { n: 5, key: 'see', verb: 'see', title: '5 things you can see', hint: 'Look around slowly. A colour, a shadow, the fan, a plant, light on the wall.',
    stuck: 'Notice small details: the texture of the ceiling, a corner of the window.' },
  { n: 4, key: 'touch', verb: 'touch', title: '4 things you can touch', hint: 'Feel them: your feet on the floor, the chair, your sleeve, a cool glass.',
    stuck: 'Press your palms together, or notice where your body meets the seat.' },
  { n: 3, key: 'hear', verb: 'hear', title: '3 things you can hear', hint: 'Listen near and far: a pressure cooker whistle, traffic, birds, your own breath.',
    stuck: 'Even quiet has sounds: the hum of a fridge, the fan, your breathing.' },
  { n: 2, key: 'smell', verb: 'smell', title: '2 things you can smell', hint: 'Tea, soap, a book, the air after rain. Bring something close if you like.',
    stuck: 'Nothing nearby? Remember a favourite smell, like fresh chai or mitti after rain.' },
  { n: 1, key: 'taste', verb: 'taste', title: '1 thing you can taste', hint: 'Notice the taste in your mouth right now, or take a sip of water.',
    stuck: 'Imagine a taste you love: a bite of mango, a little jaggery.' },
];

// calm line illustrations, drawn with token colours
const ART = {
  see: `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="56" fill="var(--bf-accent-soft)"/>
    <path d="M18 60c10-18 25-28 42-28s32 10 42 28c-10 18-25 28-42 28S28 78 18 60z" fill="var(--bf-surface)" stroke="var(--bf-accent)" stroke-width="4" stroke-linejoin="round"/>
    <circle cx="60" cy="60" r="15" fill="var(--bf-accent)"/><circle cx="60" cy="60" r="6" fill="var(--bf-text)"/><circle cx="65" cy="55" r="3" fill="var(--bf-surface)"/></svg>`,
  touch: `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="56" fill="var(--bf-accent-soft)"/>
    <g fill="var(--bf-surface)" stroke="var(--bf-accent)" stroke-width="4" stroke-linejoin="round">
      <rect x="26" y="56" width="11" height="30" rx="5.5" transform="rotate(-38 31.5 71)"/>
      <rect x="39" y="34" width="11" height="40" rx="5.5"/><rect x="51.5" y="26" width="11" height="48" rx="5.5"/>
      <rect x="64" y="29" width="11" height="45" rx="5.5"/><rect x="76.5" y="38" width="11" height="36" rx="5.5"/>
      <rect x="37" y="58" width="52" height="40" rx="18"/>
    </g>
    <rect x="41" y="54" width="44" height="14" fill="var(--bf-surface)"/>
    <path d="M22 30l6 6M60 12v8M98 30l-6 6" stroke="var(--bf-accent)" stroke-width="4" stroke-linecap="round" opacity=".6"/></svg>`,
  hear: `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="56" fill="var(--bf-accent-soft)"/>
    <path d="M42 52c0-14 10-24 22-24s21 10 21 22c0 10-6 14-10 18-4 4-4 8-4 12 0 7-6 12-12 12s-10-4-11-9" fill="var(--bf-surface)" stroke="var(--bf-accent)" stroke-width="4" stroke-linecap="round"/>
    <path d="M54 52c0-6 4-10 10-10s10 4 10 9" fill="none" stroke="var(--bf-accent)" stroke-width="4" stroke-linecap="round"/>
    <path d="M24 46c-4 9-4 19 0 28M15 40c-6 13-6 27 0 40" fill="none" stroke="var(--bf-accent)" stroke-width="4" stroke-linecap="round" opacity=".55"/></svg>`,
  smell: `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="56" fill="var(--bf-accent-soft)"/>
    <path d="M34 66h46v8a20 20 0 0 1-20 20h-6a20 20 0 0 1-20-20z" fill="var(--bf-surface)" stroke="var(--bf-accent)" stroke-width="4" stroke-linejoin="round"/>
    <path d="M80 70h4a8 8 0 0 1 0 16h-6" fill="none" stroke="var(--bf-accent)" stroke-width="4" stroke-linecap="round"/>
    <path d="M30 98h56" stroke="var(--bf-text-muted)" stroke-width="4" stroke-linecap="round"/>
    <path d="M46 56c-6-6 6-10 0-18M58 56c-6-6 6-10 0-18M70 56c-6-6 6-10 0-18" fill="none" stroke="var(--bf-accent)" stroke-width="3.5" stroke-linecap="round" opacity=".6"/></svg>`,
  taste: `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="56" fill="var(--bf-accent-soft)"/>
    <path d="M60 26c16 10 28 26 28 42a28 28 0 0 1-56 0c0-16 12-32 28-42z" fill="var(--bf-surface)" stroke="var(--bf-accent)" stroke-width="4" stroke-linejoin="round"/>
    <path d="M60 26c-2-6 0-10 4-14" fill="none" stroke="var(--bf-accent)" stroke-width="4" stroke-linecap="round"/>
    <path d="M64 18c6-4 12-3 16 0-5 4-11 4-16 0z" fill="var(--bf-accent)"/>
    <path d="M46 70c2 8 8 13 14 13" fill="none" stroke="var(--bf-accent)" stroke-width="4" stroke-linecap="round" opacity=".55"/></svg>`,
  done: `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="56" fill="var(--bf-accent-soft)"/>
    <path d="M60 96V58" stroke="var(--bf-accent)" stroke-width="4" stroke-linecap="round"/>
    <path d="M60 70c-16 0-24-10-24-24 14 0 24 8 24 24zM60 62c0-16 10-26 26-26 0 16-10 26-26 26z" fill="var(--bf-accent)" opacity=".8"/>
    <path d="M36 96h48" stroke="var(--bf-text-muted)" stroke-width="4" stroke-linecap="round"/></svg>`,
};

const CSS = `
.gr-wrap { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 12px; padding: 2px 2px 10px; }
.gr-prog { display: flex; gap: 6px; justify-content: center; }
.gr-prog span { min-width: 34px; height: 28px; padding: 0 8px; border-radius: 99px; display: grid; place-items: center; font-size: 13px; font-weight: 700;
  background: var(--bf-surface-2); color: var(--bf-text-muted); transition: background .3s, color .3s; }
.gr-prog span.on { background: var(--bf-accent); color: #fff; }
.gr-prog span.done { background: var(--bf-accent-soft); color: var(--bf-accent); }
.gr-art { width: clamp(84px, 26vw, 120px); align-self: center; animation: gr-breathe 6s ease-in-out infinite; }
.gr-art svg { width: 100%; height: auto; display: block; }
@keyframes gr-breathe { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.05); } }
.gr-h { font-family: var(--bf-font-display); font-size: clamp(22px, 6vw, 28px); font-weight: 700; margin: 0; line-height: 1.15; text-align: center; }
.gr-p { margin: 0; color: var(--bf-text-muted); font-size: 15px; line-height: 1.45; text-align: center; }
.gr-small { margin: 0; font-size: 12px; color: var(--bf-text-muted); text-align: center; line-height: 1.4; }
.gr-help { margin: 0; font-size: 12px; text-align: center; }
.gr-help a { color: var(--bf-accent); font-weight: 600; text-decoration: none; }
.gr-help a:hover, .gr-help a:focus-visible { text-decoration: underline; }
.gr-dots { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; }
.gr-dot { width: 40px; height: 40px; border-radius: 50%; border: 2px dashed var(--bf-border); display: grid; place-items: center; font-weight: 700;
  color: var(--bf-text-muted); transition: background .25s, border-color .25s, transform .25s; }
.gr-dot.on { background: var(--bf-accent); border: 2px solid var(--bf-accent); color: #fff; animation: gr-pop .35s var(--bf-ease); }
@keyframes gr-pop { 0% { transform: scale(.7); } 60% { transform: scale(1.12); } 100% { transform: scale(1); } }
.gr-tap { min-height: 64px; border-radius: var(--bf-radius-lg); border: 2px solid var(--bf-accent); background: var(--bf-accent-soft); color: var(--bf-text);
  font-weight: 700; font-size: 17px; cursor: pointer; box-shadow: 0 4px 0 color-mix(in srgb, var(--bf-accent) 35%, transparent); transition: transform .08s, box-shadow .08s; }
.gr-tap:active { transform: translateY(3px); box-shadow: 0 1px 0 color-mix(in srgb, var(--bf-accent) 35%, transparent); }
.gr-tap:disabled { opacity: .5; pointer-events: none; }
.gr-or { text-align: center; font-size: 12px; color: var(--bf-text-muted); }
.gr-addrow { display: flex; gap: 8px; }
.gr-in, .gr-ta { width: 100%; font: inherit; font-size: 16px; color: var(--bf-text); background: var(--bf-surface); border: 2px solid var(--bf-border);
  border-radius: var(--bf-radius); padding: 10px 12px; outline: none; transition: border-color .15s; }
.gr-in { flex: 1; min-width: 0; }
.gr-ta { min-height: 96px; resize: vertical; line-height: 1.45; }
.gr-in::placeholder, .gr-ta::placeholder { color: var(--bf-text-muted); opacity: .8; }
.gr-in:focus, .gr-ta:focus { border-color: var(--bf-accent); }
.gr-addrow .bf-btn { padding: 10px 16px; flex: none; }
.gr-notes { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; min-height: 0; }
.gr-notes span { padding: 6px 12px; border-radius: 99px; background: var(--bf-surface); box-shadow: var(--bf-shadow); font-size: 14px; max-width: 100%;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap; animation: bf-fade .3s var(--bf-ease); }
.gr-stuck { margin: 0; font-size: 13px; color: var(--bf-text-muted); text-align: center; font-style: italic; }
.gr-row { display: flex; gap: 10px; margin-top: auto; padding-top: 4px; }
.gr-row .bf-btn { flex: 1; }
.gr-tap:focus-visible, .gr-row .bf-btn:focus-visible, .gr-mood:focus-visible { outline: 3px solid var(--bf-accent); outline-offset: 2px; }
.gr-count { align-self: flex-end; font-size: 11px; color: var(--bf-text-muted); margin-top: -6px; }
.gr-err { margin: 0; color: var(--bf-danger); font-size: 14px; text-align: center; }
@media (prefers-reduced-motion: reduce) { .gr-art { animation: none; } }
`;

export default {
  id: 'grounding-54321',
  title: '5-4-3-2-1 Grounding',
  category: 'MIND',
  unscored: true,
  durationSec: 180,
  howTo: [
    'When your mind is racing, your senses can bring you back to right now.',
    'Notice 5 things you see, 4 you touch, 3 you hear, 2 you smell, 1 you taste. Tap to count, or jot a word.',
    'For practice and wellbeing, not a medical treatment.',
  ],
  mount(root, ctx) {
    let destroyed = false, idx = -1, found = 0, total = 0, saving = false;
    const timeouts = new Set();
    const later = (fn, ms) => { const id = setTimeout(() => { timeouts.delete(id); if (!destroyed) fn(); }, ms); timeouts.add(id); };

    root.append(el('style', {}, CSS));
    const wrap = el('div', { class: 'gr-wrap' });
    root.append(wrap);

    const helpLine = () => el('p', { class: 'gr-help' },
      el('a', { href: 'tel:14416', 'aria-label': 'Call Tele-MANAS on 14416, free, 24 by 7' }, HELPLINE));
    const art = (k) => el('div', { class: 'gr-art', html: ART[k] });

    function welcome() {
      ctx.hud.setInfo('');
      put(wrap,
        art('done'),
        el('h2', { class: 'gr-h' }, 'Come back to right now'),
        el('p', { class: 'gr-p' }, 'Take one slow breath. We’ll gently move through your five senses, one at a time. There’s no wrong answer and no hurry.'),
        el('button', { class: 'bf-btn', type: 'button', onclick: () => step(0) }, 'Start with what you see'),
        el('p', { class: 'gr-small' }, 'For practice and wellbeing, not a medical treatment.'),
        helpLine(),
      );
    }

    let tapBtn = null, nextBtn = null;
    function step(i) {
      idx = i; found = 0;
      const s = SENSES[i];
      ctx.hud.setInfo(`${s.n} · ${s.verb}`);
      const dots = el('div', { class: 'gr-dots', role: 'img', 'aria-label': `0 of ${s.n} found` },
        Array.from({ length: s.n }, (_, k) => el('span', { class: 'gr-dot' }, k + 1)));
      const notes = el('div', { class: 'gr-notes', 'aria-live': 'polite' });
      const input = el('input', { class: 'gr-in', type: 'text', maxlength: 40, placeholder: `Something I ${s.verb}…`, 'aria-label': `Something you can ${s.verb}` });
      const addBtn = el('button', { class: 'bf-btn secondary', type: 'button' }, 'Add');
      const stuck = el('p', { class: 'gr-stuck', hidden: true }, s.stuck);
      tapBtn = el('button', { class: 'gr-tap', type: 'button' }, `I noticed one`);
      nextBtn = el('button', { class: 'bf-btn', type: 'button', disabled: true }, i === SENSES.length - 1 ? 'Finish' : 'Next sense');
      const skipBtn = el('button', { class: 'bf-btn secondary', type: 'button' }, 'Skip');

      const mark = (note) => {
        if (found >= s.n || ctx.isPaused()) return;
        found++; total++;
        sfx.tap();
        dots.children[found - 1].classList.add('on');
        dots.setAttribute('aria-label', `${found} of ${s.n} found`);
        if (note) notes.append(el('span', {}, note));
        if (found >= s.n) {
          tapBtn.disabled = true; input.disabled = true; addBtn.disabled = true;
          nextBtn.disabled = false; skipBtn.hidden = true; stuck.hidden = true;
          tapBtn.textContent = 'All noticed. Nicely done';
          sfx.correct();
          later(() => nextBtn.focus({ preventScroll: true }), 50);
        }
      };
      const addNote = () => { const v = input.value.trim().replace(/\s+/g, ' '); input.value = ''; mark(v); };
      tapBtn.addEventListener('click', () => mark(''));
      addBtn.addEventListener('click', addNote);
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addNote(); } });
      nextBtn.addEventListener('click', () => advance());
      skipBtn.addEventListener('click', () => { if (stuck.hidden && found < s.n) { stuck.hidden = false; skipBtn.textContent = 'Skip anyway'; } else advance(); });

      put(wrap,
        el('div', { class: 'gr-prog', 'aria-hidden': 'true' }, SENSES.map((x, k) => el('span', { class: k < i ? 'done' : k === i ? 'on' : '' }, x.n))),
        art(s.key),
        el('h2', { class: 'gr-h' }, s.title),
        el('p', { class: 'gr-p' }, s.hint),
        dots,
        tapBtn,
        el('div', { class: 'gr-or' }, 'or jot a word'),
        el('div', { class: 'gr-addrow' }, input, addBtn),
        notes,
        stuck,
        el('div', { class: 'gr-row' }, skipBtn, nextBtn),
        i === 0 ? helpLine() : null,
      );
      wrap.scrollTop = 0;
      if (window.matchMedia('(pointer: fine)').matches) tapBtn.focus({ preventScroll: true });
    }

    function advance() {
      if (ctx.isPaused()) return;
      if (idx < SENSES.length - 1) step(idx + 1);
      else finishScreen();
    }

    function finishScreen() {
      idx = SENSES.length;
      ctx.hud.setInfo('Done');
      sfx.tap();
      const max = 280;
      const ta = el('textarea', { class: 'gr-ta', id: 'gr-note', maxlength: max, rows: 3, placeholder: 'e.g. Felt calmer after noticing the birds outside.', 'aria-label': 'A short note for yourself' });
      const count = el('span', { class: 'gr-count' }, `0/${max}`);
      const err = el('p', { class: 'gr-err', role: 'alert', hidden: true });
      const saveBtn = el('button', { class: 'bf-btn', type: 'button', disabled: true }, 'Save note');
      ta.addEventListener('input', () => { count.textContent = `${ta.value.length}/${max}`; saveBtn.disabled = saving || !ta.value.trim(); });
      saveBtn.addEventListener('click', async () => {
        const note = ta.value.trim();
        if (!note || saving) return;
        saving = true; saveBtn.disabled = true; saveBtn.textContent = 'Saving…'; err.hidden = true;
        try { await ctx.save(KIND, { note, noticed: total }); } catch (e) {
          if (destroyed) return;
          saving = false; saveBtn.disabled = false; saveBtn.textContent = 'Try again';
          err.hidden = false; err.textContent = 'Couldn’t save just now. You can try again or finish without saving.';
          return;
        }
        if (!destroyed) done(true);
      });
      put(wrap,
        art('done'),
        el('h2', { class: 'gr-h' }, 'Welcome back'),
        el('p', { class: 'gr-p' }, `You noticed ${total} thing${total === 1 ? '' : 's'} around you. Take one more slow breath and notice how you feel now.`),
        el('label', { class: 'gr-small', for: 'gr-note', style: { textAlign: 'left' } }, 'A short note for yourself (optional, private)'),
        ta, count, err,
        el('div', { class: 'gr-row' },
          el('button', { class: 'bf-btn secondary', type: 'button', onclick: () => done(false) }, 'Finish'),
          saveBtn),
        helpLine(),
      );
      wrap.scrollTop = 0;
    }

    function done(saved) {
      ctx.finish({
        score: 0, accuracy: 1,
        title: 'Grounded',
        summary: `${total} thing${total === 1 ? '' : 's'} noticed across your senses.` + (saved ? ' Your note is saved privately.' : ' Come back whenever you need an anchor.'),
      });
    }

    welcome();

    return {
      destroy() { destroyed = true; timeouts.forEach(clearTimeout); timeouts.clear(); wrap.replaceChildren(); },
    };
  },
};
