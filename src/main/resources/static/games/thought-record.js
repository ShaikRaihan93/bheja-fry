// Thought Record: a gentle, step-by-step CBT thought record. Unscored, no timer, saves privately via ctx.save.
import { el, sfx } from '../js/game-kit.js';
import { TRAPS } from './data/thinking-traps.js';

const KIND = 'thought-record';
const EMOTIONS = ['Anxious', 'Sad', 'Angry', 'Ashamed', 'Guilty', 'Frustrated', 'Hurt', 'Lonely', 'Embarrassed', 'Worried', 'Overwhelmed', 'Jealous'];
const MAX_EMOTIONS = 4;
const HELPLINE = 'Need to talk to someone? India: Tele-MANAS 14416 (free, 24x7)';

// DOM append/replace that skips null/false children (plain DOM APIs would print them as text)
const put = (node, ...kids) => node.replaceChildren(...kids.flat().filter((k) => k != null && k !== false));
const add = (node, ...kids) => node.append(...kids.flat().filter((k) => k != null && k !== false));

const STEPS = [
  { key: 'situation', title: 'What happened?', hint: 'Just the facts: where, when, who. A sentence or two is plenty.' },
  { key: 'thought', title: 'What went through your mind?', hint: 'The automatic thought, in the words your mind used.' },
  { key: 'emotions', title: 'How did it feel?', hint: 'Pick up to 4 feelings and how strong each one was.' },
  { key: 'traps', title: 'Any thinking traps?', hint: 'Tap any that fit. None? That is completely fine.' },
  { key: 'evidence', title: 'Look at the evidence', hint: 'Like a fair friend: what supports the thought, and what doesn’t?' },
  { key: 'balanced', title: 'A more balanced thought', hint: 'Not forced positivity. Something kinder and more complete that you can believe.' },
  { key: 'rerate', title: 'How strong is it now?', hint: 'Re-rate each feeling. Any change, even small, counts.' },
];

const CSS = `
.tr-wrap { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 14px; padding: 2px 2px 10px; }
.tr-h { font-family: var(--bf-font-display); font-size: clamp(22px, 6vw, 28px); font-weight: 700; line-height: 1.15; margin: 0; }
.tr-p { margin: 0; color: var(--bf-text-muted); font-size: 15px; line-height: 1.45; }
.tr-small { margin: 0; font-size: 12px; color: var(--bf-text-muted); text-align: center; line-height: 1.4; }
.tr-help { margin: 0; font-size: 12px; text-align: center; color: var(--bf-text-muted); }
.tr-help a { color: var(--bf-accent); font-weight: 600; text-decoration: none; }
.tr-help a:focus-visible, .tr-help a:hover { text-decoration: underline; }
.tr-hero { display: flex; gap: 14px; align-items: center; }
.tr-hero svg { flex: none; width: 64px; height: 64px; }
.tr-section { font-size: 12px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--bf-text-muted); margin: 6px 0 -4px; }
.tr-past { display: flex; flex-direction: column; gap: 8px; }
.tr-past details { background: var(--bf-surface); border-radius: var(--bf-radius); box-shadow: var(--bf-shadow); overflow: hidden; }
.tr-past summary { list-style: none; cursor: pointer; padding: 12px 14px; display: flex; gap: 10px; align-items: center; min-height: 48px; }
.tr-past summary::-webkit-details-marker { display: none; }
.tr-past summary:focus-visible { outline: 3px solid var(--bf-accent); outline-offset: -3px; border-radius: var(--bf-radius); }
.tr-past .tr-date { flex: none; font-size: 12px; color: var(--bf-text-muted); width: 56px; }
.tr-past .tr-sum { flex: 1; min-width: 0; font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tr-past .tr-delta { flex: none; font-size: 12px; font-weight: 700; color: var(--bf-accent); font-variant-numeric: tabular-nums; }
.tr-past .tr-chev { flex: none; transition: transform .2s; color: var(--bf-text-muted); }
.tr-past details[open] .tr-chev { transform: rotate(90deg); }
.tr-past dl { margin: 0; padding: 0 14px 14px; display: grid; gap: 8px; font-size: 14px; }
.tr-past dt { font-size: 11px; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; color: var(--bf-text-muted); }
.tr-past dd { margin: 0; line-height: 1.4; white-space: pre-wrap; overflow-wrap: anywhere; }
.tr-empty { padding: 14px; border-radius: var(--bf-radius); border: 2px dashed var(--bf-border); color: var(--bf-text-muted); font-size: 14px; text-align: center; }
.tr-prog { display: flex; gap: 5px; }
.tr-prog i { flex: 1; height: 5px; border-radius: 99px; background: var(--bf-surface-2); transition: background .3s; }
.tr-prog i.on { background: var(--bf-accent); }
.tr-stepno { font-size: 12px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--bf-accent); }
.tr-field { display: flex; flex-direction: column; gap: 6px; }
.tr-field label { font-weight: 600; font-size: 14px; }
.tr-ta, .tr-in { width: 100%; font: inherit; font-size: 16px; line-height: 1.45; color: var(--bf-text); background: var(--bf-surface);
  border: 2px solid var(--bf-border); border-radius: var(--bf-radius); padding: 12px 14px; resize: vertical; outline: none; transition: border-color .15s; }
.tr-ta { min-height: 110px; }
.tr-ta::placeholder, .tr-in::placeholder { color: var(--bf-text-muted); opacity: .8; }
.tr-ta:focus, .tr-in:focus { border-color: var(--bf-accent); }
.tr-count { align-self: flex-end; font-size: 11px; color: var(--bf-text-muted); font-variant-numeric: tabular-nums; }
.tr-quote { margin: 0; padding: 10px 14px; border-radius: var(--bf-radius); background: var(--bf-accent-soft); font-size: 15px; line-height: 1.4; }
.tr-quote b { display: block; font-size: 11px; letter-spacing: .06em; text-transform: uppercase; color: var(--bf-accent); margin-bottom: 2px; }
.tr-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.tr-chip { min-height: 44px; padding: 8px 14px; border-radius: 99px; border: 2px solid var(--bf-border); background: var(--bf-surface); font-weight: 600;
  font-size: 14px; cursor: pointer; transition: background .15s, border-color .15s; }
.tr-chip[aria-pressed="true"] { background: var(--bf-accent-soft); border-color: var(--bf-accent); color: var(--bf-text); }
.tr-chip:focus-visible, .tr-trap:focus-visible, .tr-btn-row .bf-btn:focus-visible { outline: 3px solid var(--bf-accent); outline-offset: 2px; }
.tr-addrow { display: flex; gap: 8px; }
.tr-addrow .tr-in { flex: 1; min-width: 0; padding: 10px 12px; }
.tr-addrow .bf-btn { padding: 10px 16px; flex: none; }
.tr-sliders { display: flex; flex-direction: column; gap: 10px; }
.tr-slider { background: var(--bf-surface); border-radius: var(--bf-radius); padding: 12px 14px; box-shadow: var(--bf-shadow); display: grid;
  grid-template-columns: 1fr auto; gap: 6px 10px; align-items: center; }
.tr-slider label { font-weight: 600; }
.tr-slider output { font-variant-numeric: tabular-nums; font-weight: 700; color: var(--bf-accent); min-width: 3ch; text-align: right; }
.tr-slider input[type=range] { grid-column: 1 / -1; width: 100%; height: 32px; accent-color: var(--bf-accent); cursor: pointer; margin: 0; }
.tr-slider .tr-was { grid-column: 1 / -1; font-size: 12px; color: var(--bf-text-muted); margin-top: -4px; }
.tr-traps { display: flex; flex-direction: column; gap: 8px; }
.tr-trap { display: flex; gap: 12px; align-items: flex-start; text-align: left; width: 100%; padding: 12px 14px; border-radius: var(--bf-radius);
  border: 2px solid var(--bf-border); background: var(--bf-surface); cursor: pointer; transition: background .15s, border-color .15s; min-height: 48px; }
.tr-trap[aria-pressed="true"] { background: var(--bf-accent-soft); border-color: var(--bf-accent); }
.tr-trap .tr-tick { flex: none; width: 22px; height: 22px; border-radius: 6px; border: 2px solid var(--bf-border); display: grid; place-items: center;
  margin-top: 1px; color: #fff; }
.tr-trap[aria-pressed="true"] .tr-tick { background: var(--bf-accent); border-color: var(--bf-accent); }
.tr-trap .tr-tick svg { width: 14px; height: 14px; opacity: 0; }
.tr-trap[aria-pressed="true"] .tr-tick svg { opacity: 1; }
.tr-trap b { display: block; font-size: 15px; }
.tr-trap span.tr-ex { display: block; font-size: 13px; color: var(--bf-text-muted); line-height: 1.35; margin-top: 2px; }
.tr-btn-row { display: flex; gap: 10px; margin-top: auto; padding-top: 6px; }
.tr-btn-row .bf-btn { flex: 1; }
.tr-review { display: grid; gap: 10px; }
.tr-review div { background: var(--bf-surface); border-radius: var(--bf-radius); padding: 12px 14px; box-shadow: var(--bf-shadow); }
.tr-review dt { font-size: 11px; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; color: var(--bf-text-muted); margin-bottom: 2px; }
.tr-review dd { margin: 0; line-height: 1.4; white-space: pre-wrap; overflow-wrap: anywhere; }
.tr-err { margin: 0; color: var(--bf-danger); font-size: 14px; text-align: center; }
.tr-gentle { text-align: center; font-size: 14px; color: var(--bf-text-muted); margin: 0; }
`;

const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const CHEV = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg>';
const HERO = `<svg viewBox="0 0 64 64" aria-hidden="true">
  <circle cx="32" cy="32" r="30" fill="var(--bf-accent-soft)"/>
  <path d="M18 40c0-9 6-16 14-16s14 7 14 16" fill="none" stroke="var(--bf-accent)" stroke-width="3" stroke-linecap="round"/>
  <circle cx="24" cy="21" r="4" fill="var(--bf-accent)" opacity=".55"/><circle cx="34" cy="16" r="5.5" fill="var(--bf-accent)" opacity=".75"/>
  <circle cx="44" cy="22" r="3.5" fill="var(--bf-accent)" opacity=".45"/>
  <path d="M24 46h16" stroke="var(--bf-text-muted)" stroke-width="3" stroke-linecap="round"/></svg>`;

const clampInt = (v, a, b) => Math.max(a, Math.min(b, Math.round(Number(v) || 0)));
const avg = (arr) => (arr.length ? Math.round(arr.reduce((s, x) => s + x, 0) / arr.length) : 0);
const str = (v, n = 1000) => (typeof v === 'string' ? v.slice(0, n) : '');

export default {
  id: 'thought-record',
  title: 'Thought Record',
  category: 'MIND',
  unscored: true,
  durationSec: 300,
  howTo: [
    'Write down a moment that bothered you and the thought behind it.',
    'Check it for thinking traps and look at the evidence, gently.',
    'For practice and wellbeing, not a medical treatment.',
  ],
  mount(root, ctx) {
    let destroyed = false;
    let step = -1;           // -1 = home
    let saving = false;
    const rec = { situation: '', thought: '', emotions: [], traps: [], evidenceFor: '', evidenceAgainst: '', balanced: '' };

    root.append(el('style', {}, CSS));
    const wrap = el('div', { class: 'tr-wrap' });
    root.append(wrap);
    ctx.hud.setInfo('');

    const helpLine = () => el('p', { class: 'tr-help' },
      el('a', { href: 'tel:14416', 'aria-label': 'Call Tele-MANAS on 14416, free, 24 by 7' }, HELPLINE));
    const disclaimer = () => el('p', { class: 'tr-small' }, 'For practice and wellbeing, not a medical treatment.');

    // ---------------- home ----------------
    let pastBox = null;
    function home() {
      step = -1;
      ctx.hud.setInfo('');
      pastBox = el('div', { class: 'tr-past', 'aria-live': 'polite' }, el('div', { class: 'tr-empty' }, 'Loading your past records…'));
      put(wrap,
        el('div', { class: 'tr-hero' }, el('span', { html: HERO, style: { display: 'contents' } }),
          el('div', {}, el('h2', { class: 'tr-h' }, 'Untangle a thought'),
            el('p', { class: 'tr-p', style: { fontSize: '13px', marginTop: '4px' } }, 'Private to you. Only what you type here is saved.'))),
        el('p', { class: 'tr-p' }, 'When a moment keeps replaying in your head, writing it out can loosen its grip. Seven small steps, about five minutes. No right answers.'),
        el('button', { class: 'bf-btn', type: 'button', onclick: () => go(0) }, 'Start a new record'),
        el('div', { class: 'tr-section' }, 'Your recent records'),
        pastBox,
        el('button', { class: 'bf-btn secondary', type: 'button', onclick: closeEmpty }, 'Not today, close'),
        disclaimer(),
        helpLine(),
      );
      wrap.scrollTop = 0;
      loadPast();
    }

    async function loadPast() {
      let items = [];
      try { items = await ctx.list(KIND); } catch (e) { items = null; }
      if (destroyed || step !== -1 || !pastBox) return;
      if (items === null) { pastBox.replaceChildren(el('div', { class: 'tr-empty' }, 'Couldn’t load past records right now.')); return; }
      const last = (Array.isArray(items) ? items : []).slice(0, 5);
      if (!last.length) { pastBox.replaceChildren(el('div', { class: 'tr-empty' }, 'Your saved records will appear here.')); return; }
      pastBox.replaceChildren(...last.map(pastCard));
    }

    function pastCard(item) {
      const d = item?.data || {};
      const ems = Array.isArray(d.emotions) ? d.emotions : [];
      const before = avg(ems.map((e) => clampInt(e?.before, 0, 100)));
      const after = avg(ems.map((e) => clampInt(e?.after ?? e?.before, 0, 100)));
      const date = item?.createdAt ? new Date(item.createdAt) : null;
      const dateTxt = date && !isNaN(date) ? date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '';
      const traps = (Array.isArray(d.traps) ? d.traps : []).map((id) => TRAPS.find((t) => t.id === id)?.name).filter(Boolean);
      const row = (k, v) => (v ? [el('dt', {}, k), el('dd', {}, v)] : null);
      return el('details', {},
        el('summary', {},
          el('span', { class: 'tr-date' }, dateTxt),
          el('span', { class: 'tr-sum' }, str(d.thought, 200) || str(d.situation, 200) || 'Thought record'),
          ems.length ? el('span', { class: 'tr-delta' }, `${before}→${after}`) : null,
          el('span', { class: 'tr-chev', html: CHEV })),
        el('dl', {},
          row('Situation', str(d.situation)),
          row('Thought', str(d.thought)),
          row('Feelings', ems.map((e) => `${str(e?.name, 40)} ${clampInt(e?.before, 0, 100)} → ${clampInt(e?.after ?? e?.before, 0, 100)}`).join(', ')),
          row('Thinking traps', traps.join(', ')),
          row('Evidence for', str(d.evidenceFor)),
          row('Evidence against', str(d.evidenceAgainst)),
          row('Balanced thought', str(d.balanced))));
    }

    function closeEmpty() {
      ctx.finish({ score: 0, accuracy: 1, title: 'See you soon', summary: 'No record today, and that’s okay. Come back whenever a thought needs untangling.' });
    }

    // ---------------- steps ----------------
    function go(n) {
      step = n;
      sfx.tap();
      if (n >= STEPS.length) return review();
      const s = STEPS[n];
      ctx.hud.setInfo(`Step ${n + 1}/${STEPS.length}`);
      const body = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } });
      const nextBtn = el('button', { class: 'bf-btn', type: 'button', onclick: () => { if (valid()) go(n + 1); } },
        n === STEPS.length - 1 ? 'Review' : 'Next');
      const valid = () => {
        if (s.key === 'situation') return rec.situation.trim().length > 0;
        if (s.key === 'thought') return rec.thought.trim().length > 0;
        if (s.key === 'emotions') return rec.emotions.length > 0;
        if (s.key === 'balanced') return rec.balanced.trim().length > 0;
        return true;
      };
      const refresh = () => { nextBtn.disabled = !valid(); };
      buildStep(s.key, body, refresh);
      put(wrap,
        el('div', { class: 'tr-prog', 'aria-hidden': 'true' }, STEPS.map((_, i) => el('i', { class: i <= n ? 'on' : '' }))),
        el('div', { class: 'tr-stepno' }, `Step ${n + 1} of ${STEPS.length}`),
        el('h2', { class: 'tr-h' }, s.title),
        el('p', { class: 'tr-p' }, s.hint),
        body,
        el('div', { class: 'tr-btn-row' },
          el('button', { class: 'bf-btn secondary', type: 'button', onclick: () => (n === 0 ? home() : go(n - 1)) }, n === 0 ? 'Cancel' : 'Back'),
          nextBtn),
        n === 0 || n === STEPS.length - 1 ? helpLine() : null,
      );
      refresh();
      wrap.scrollTop = 0;
      const first = body.querySelector('textarea');
      if (first && window.matchMedia('(pointer: fine)').matches) first.focus({ preventScroll: true });
    }

    function textField(label, key, placeholder, refresh, max = 600) {
      const id = 'tr-' + key;
      const count = el('span', { class: 'tr-count' }, `${rec[key].length}/${max}`);
      const ta = el('textarea', { class: 'tr-ta', id, maxlength: max, placeholder, rows: 4 });
      ta.value = rec[key];
      ta.addEventListener('input', () => { rec[key] = ta.value; count.textContent = `${ta.value.length}/${max}`; refresh(); });
      return el('div', { class: 'tr-field' }, label ? el('label', { for: id }, label) : null, ta, count);
    }

    function slider(name, value, onInput, was) {
      const id = 'tr-sl-' + name.replace(/\W+/g, '-').toLowerCase();
      const out = el('output', { for: id }, value);
      const input = el('input', { type: 'range', id, min: 0, max: 100, step: 5, value, 'aria-label': `${name} intensity, 0 to 100` });
      input.addEventListener('input', () => { out.textContent = input.value; onInput(Number(input.value)); });
      return el('div', { class: 'tr-slider' }, el('label', { for: id }, name), out, input,
        was != null ? el('div', { class: 'tr-was' }, `Before: ${was}`) : null);
    }

    function buildStep(key, body, refresh) {
      if (key === 'situation') {
        add(body, textField('', 'situation', 'e.g. In the team call, my manager asked why the report was late.', refresh, 400));
        body.firstChild.querySelector('textarea').setAttribute('aria-label', 'Situation');
      } else if (key === 'thought') {
        add(body, 
          rec.situation ? el('p', { class: 'tr-quote' }, el('b', {}, 'The moment'), rec.situation) : null,
          textField('', 'thought', 'e.g. Everyone thinks I’m careless. I’m going to lose this job.', refresh, 400));
        body.querySelector('textarea').setAttribute('aria-label', 'Automatic thought');
      } else if (key === 'emotions') {
        const sliders = el('div', { class: 'tr-sliders' });
        const chips = el('div', { class: 'tr-chips', role: 'group', 'aria-label': 'Feelings' });
        const custom = el('input', { class: 'tr-in', type: 'text', maxlength: 24, placeholder: 'Another feeling…', 'aria-label': 'Add another feeling' });
        const addBtn = el('button', { class: 'bf-btn secondary', type: 'button' }, 'Add');
        const has = (name) => rec.emotions.some((e) => e.name.toLowerCase() === name.toLowerCase());
        const toggle = (name) => {
          if (has(name)) rec.emotions = rec.emotions.filter((e) => e.name.toLowerCase() !== name.toLowerCase());
          else if (rec.emotions.length < MAX_EMOTIONS) rec.emotions.push({ name, before: 60, after: 60 });
          draw(); refresh();
        };
        const addCustom = () => {
          const name = custom.value.trim().replace(/\s+/g, ' ');
          if (!name) return;
          const nice = name.charAt(0).toUpperCase() + name.slice(1);
          if (!has(nice) && rec.emotions.length < MAX_EMOTIONS) { rec.emotions.push({ name: nice, before: 60, after: 60 }); sfx.tap(); }
          custom.value = '';
          draw(); refresh();
        };
        addBtn.addEventListener('click', addCustom);
        custom.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addCustom(); } });
        const draw = () => {
          const names = [...EMOTIONS, ...rec.emotions.map((e) => e.name).filter((n) => !EMOTIONS.includes(n))];
          chips.replaceChildren(...names.map((n) => el('button', {
            class: 'tr-chip', type: 'button', 'aria-pressed': String(has(n)),
            disabled: !has(n) && rec.emotions.length >= MAX_EMOTIONS ? true : null,
            onclick: () => { sfx.tap(); toggle(n); [...chips.children].find((c) => c.textContent === n)?.focus({ preventScroll: true }); },
          }, n)));
          sliders.replaceChildren(...rec.emotions.map((e) => slider(e.name, e.before, (v) => { e.before = v; e.after = v; }, null)));
          custom.disabled = rec.emotions.length >= MAX_EMOTIONS;
        };
        draw();
        add(body, chips, el('div', { class: 'tr-addrow' }, custom, addBtn), sliders);
      } else if (key === 'traps') {
        add(body, 
          el('p', { class: 'tr-quote' }, el('b', {}, 'Your thought'), rec.thought),
          el('div', { class: 'tr-traps', role: 'group', 'aria-label': 'Thinking traps' }, TRAPS.map((t) => {
            const btn = el('button', { class: 'tr-trap', type: 'button', 'aria-pressed': String(rec.traps.includes(t.id)) },
              el('span', { class: 'tr-tick', html: CHECK }),
              el('span', {}, el('b', {}, t.name), el('span', { class: 'tr-ex' }, t.explain)));
            btn.addEventListener('click', () => {
              sfx.tap();
              rec.traps = rec.traps.includes(t.id) ? rec.traps.filter((x) => x !== t.id) : [...rec.traps, t.id];
              btn.setAttribute('aria-pressed', String(rec.traps.includes(t.id)));
            });
            return btn;
          })));
      } else if (key === 'evidence') {
        add(body, 
          el('p', { class: 'tr-quote' }, el('b', {}, 'Your thought'), rec.thought),
          textField('Evidence that supports it', 'evidenceFor', 'Facts only, not feelings.', refresh, 500),
          textField('Evidence that doesn’t fit', 'evidenceAgainst', 'Other explanations? Times it wasn’t true? What would a friend say?', refresh, 500));
      } else if (key === 'balanced') {
        const traps = rec.traps.map((id) => TRAPS.find((t) => t.id === id)?.name).filter(Boolean);
        add(body, 
          el('p', { class: 'tr-quote' }, el('b', {}, 'Your thought'), rec.thought),
          traps.length ? el('p', { class: 'tr-p', style: { fontSize: '14px' } }, `Traps you spotted: ${traps.join(', ')}.`) : null,
          textField('', 'balanced', 'e.g. The report was late this once. I can explain what happened and plan better. One delay doesn’t define my work.', refresh, 500));
        body.querySelector('textarea').setAttribute('aria-label', 'Balanced thought');
      } else if (key === 'rerate') {
        add(body, 
          el('p', { class: 'tr-quote' }, el('b', {}, 'Your balanced thought'), rec.balanced),
          el('div', { class: 'tr-sliders' }, rec.emotions.map((e) => slider(e.name, e.after, (v) => { e.after = v; }, e.before))),
          el('p', { class: 'tr-gentle' }, 'No change is okay too. You still practised a useful skill.'));
      }
    }

    // ---------------- review + save ----------------
    function review() {
      ctx.hud.setInfo('Review');
      const before = avg(rec.emotions.map((e) => e.before));
      const after = avg(rec.emotions.map((e) => e.after));
      const traps = rec.traps.map((id) => TRAPS.find((t) => t.id === id)?.name).filter(Boolean);
      const err = el('p', { class: 'tr-err', role: 'alert', hidden: true });
      const saveBtn = el('button', { class: 'bf-btn', type: 'button' }, 'Save record');
      const row = (k, v) => (v ? el('div', {}, el('dt', {}, k), el('dd', {}, v)) : null);
      saveBtn.addEventListener('click', async () => {
        if (saving) return;
        saving = true; saveBtn.disabled = true; saveBtn.textContent = 'Saving…'; err.hidden = true;
        const data = {
          situation: rec.situation.trim(),
          thought: rec.thought.trim(),
          emotions: rec.emotions.map((e) => ({ name: e.name, before: e.before, after: e.after })),
          traps: rec.traps.slice(),
          evidenceFor: rec.evidenceFor.trim(),
          evidenceAgainst: rec.evidenceAgainst.trim(),
          balanced: rec.balanced.trim(),
        };
        try {
          await ctx.save(KIND, data);
        } catch (e) {
          if (destroyed) return;
          saving = false; saveBtn.disabled = false; saveBtn.textContent = 'Try saving again';
          err.hidden = false; err.textContent = 'Couldn’t save just now. Check your connection and try again.';
          return;
        }
        if (destroyed) return;
        finishDone(before, after, true);
      });
      put(wrap,
        el('div', { class: 'tr-prog', 'aria-hidden': 'true' }, STEPS.map(() => el('i', { class: 'on' }))),
        el('h2', { class: 'tr-h' }, 'Look what you did'),
        el('p', { class: 'tr-p' }, `Feeling intensity: ${before} → ${after}. You slowed a thought down and looked at it fairly.`),
        el('dl', { class: 'tr-review' },
          row('Situation', rec.situation),
          row('Automatic thought', rec.thought),
          row('Feelings', rec.emotions.map((e) => `${e.name} ${e.before} → ${e.after}`).join(', ')),
          row('Thinking traps', traps.join(', ')),
          row('Evidence for', rec.evidenceFor.trim()),
          row('Evidence against', rec.evidenceAgainst.trim()),
          row('Balanced thought', rec.balanced)),
        err,
        el('div', { class: 'tr-btn-row' },
          el('button', { class: 'bf-btn secondary', type: 'button', onclick: () => go(STEPS.length - 1) }, 'Back'),
          saveBtn),
        el('button', { class: 'bf-btn secondary', type: 'button', onclick: () => finishDone(before, after, false) }, 'Finish without saving'),
        helpLine(),
      );
      wrap.scrollTop = 0;
    }

    function finishDone(before, after, saved) {
      ctx.finish({
        score: 0, accuracy: 1,
        title: after < before ? 'Thought untangled' : 'Thought looked at, kindly',
        summary: `Emotion intensity: ${before} → ${after}.` + (saved ? ' Saved to your private records.' : ' Not saved.'),
      });
    }

    home();

    return {
      destroy() { destroyed = true; wrap.replaceChildren(); },
    };
  },
};
