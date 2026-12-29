// Bheja Fry game kit — small helpers every game can import.
//   import { el, createRng, keypad, keyboard, sfx, flash, floatText } from '../js/game-kit.js';

/** Seeded PRNG (mulberry32). Returns a function giving floats in [0, 1). */
export function createRng(seed = Date.now()) {
  let a = seed >>> 0;
  const rng = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  rng.int = (min, max) => Math.floor(rng() * (max - min + 1)) + min;   // inclusive
  rng.pick = (arr) => arr[Math.floor(rng() * arr.length)];
  rng.shuffle = (arr) => {
    const a2 = arr.slice();
    for (let i = a2.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a2[i], a2[j]] = [a2[j], a2[i]]; }
    return a2;
  };
  rng.chance = (p) => rng() < p;
  return rng;
}

/** Tiny element builder: el('div', { class: 'x', onclick: fn, style: {...}, dataset: {...} }, 'text', child, [children]) */
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
    else if (k === 'dataset') Object.assign(node.dataset, v);
    else if (k === 'html') node.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return node;
}

/** Clamp level-driven parameters: lerp(level, 1, 10, from, to) */
export function byLevel(level, from, to, maxLevel = 10) {
  const t = Math.min(1, Math.max(0, (level - 1) / (maxLevel - 1)));
  return from + (to - from) * t;
}

// ---------------- sound + haptics ----------------
let audioCtx = null;
let muted = false;
try { muted = localStorage.getItem('bf_muted') === '1'; } catch (_) { /* storage blocked */ }
function tone(freq, dur = 0.08, type = 'sine', gain = 0.06, when = 0) {
  if (muted) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const t0 = audioCtx.currentTime + when;
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(audioCtx.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  } catch (_) { /* audio unavailable */ }
}
function buzz(ms) {
  try { if (navigator.vibrate && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate(ms); } catch (_) { /* no haptics */ }
}

export const sfx = {
  correct() { tone(660, 0.07, 'triangle'); tone(990, 0.09, 'triangle', 0.05, 0.06); },
  wrong() { tone(180, 0.18, 'sawtooth', 0.04); buzz(40); },
  tap() { tone(520, 0.03, 'sine', 0.03); },
  tick() { tone(880, 0.03, 'square', 0.02); },
  levelUp() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.12, 'triangle', 0.05, i * 0.08)); },
  finish() { [784, 659, 523].forEach((f, i) => tone(f, 0.14, 'triangle', 0.05, i * 0.1)); },
  get muted() { return muted; },
  setMuted(m) { muted = !!m; try { localStorage.setItem('bf_muted', m ? '1' : '0'); } catch (_) { /* ignore */ } },
};

// ---------------- feedback ----------------
/** Flash an element green (good) or shake it red (bad). */
export function flash(node, kind = 'good') {
  const cls = kind === 'good' ? 'bf-good-flash' : 'bf-bad-flash';
  node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls);
  setTimeout(() => node.classList.remove(cls), 400);
}

/** Floating "+10" style text inside `container` (which must be position:relative) */
export function floatText(container, text, { x = '50%', y = '40%', color = 'var(--bf-success)' } = {}) {
  const f = el('div', { class: 'bf-float', style: { left: x, top: y, color, transform: 'translateX(-50%)' } }, text);
  container.append(f);
  setTimeout(() => f.remove(), 850);
}

// ---------------- input widgets ----------------
/**
 * On-screen numeric keypad (no soft keyboard on phones). Also listens to the physical keyboard.
 * keypad(container, { onChange(value), onSubmit(value), allowNegative, allowDecimal, maxLength, submitLabel })
 * returns { get value, set value, clear(), destroy() }
 */
const hostPaused = () => document.body.dataset.paused === '1';   // set by the host while the pause overlay is up

export function keypad(container, opts = {}) {
  const { onChange = () => {}, onSubmit = () => {}, allowNegative = false, allowDecimal = false, maxLength = 7, submitLabel = 'OK' } = opts;
  let value = '';
  const display = el('div', { class: 'bf-display' }, ' ');
  const set = (v) => { value = v; display.textContent = value || ' '; onChange(value); };
  const press = (k) => {
    sfx.tap();
    if (k === 'del') return set(value.slice(0, -1));
    if (k === 'ok') { if (value !== '' && value !== '-') onSubmit(value); return; }
    if (k === '-') return set(value.startsWith('-') ? value.slice(1) : '-' + value);
    if (k === '.') { if (!value.includes('.')) set(value + (value === '' || value === '-' ? '0.' : '.')); return; }
    if (value.replace('-', '').length >= maxLength) return;
    set(value + k);
  };
  const extra = allowNegative ? '-' : allowDecimal ? '.' : 'del';
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', extra, '0', 'ok'];
  const grid = el('div', { class: 'bf-keypad' }, keys.map((k) => el('button', {
    class: 'bf-key' + (k === 'ok' ? ' enter' : ''), type: 'button',
    onpointerdown: (e) => { e.preventDefault(); press(k); },
  }, k === 'del' ? '⌫' : k === 'ok' ? submitLabel : k === '-' ? '±' : k)));
  // when '-' or '.' takes the bottom-left slot, offer delete as a full-width row below
  const delRow = extra !== 'del' ? el('button', { class: 'bf-key', type: 'button', style: { width: '100%' },
    onpointerdown: (e) => { e.preventDefault(); press('del'); } }, '⌫ Delete') : null;
  const wrap = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } }, display, grid, delRow);
  container.append(wrap);
  const onKey = (e) => {
    if (hostPaused()) return;
    if (/^[0-9]$/.test(e.key)) press(e.key);
    else if (e.key === 'Backspace') press('del');
    else if (e.key === 'Enter') press('ok');
    else if (e.key === '-' && allowNegative) press('-');
    else if (e.key === '.' && allowDecimal) press('.');
    else return;
    e.preventDefault();
  };
  window.addEventListener('keydown', onKey);
  return {
    get value() { return value; }, set value(v) { set(String(v)); },
    clear() { set(''); }, display,
    destroy() { window.removeEventListener('keydown', onKey); wrap.remove(); },
  };
}

/**
 * On-screen QWERTY keyboard. Also listens to the physical keyboard.
 * keyboard(container, { onKey(letter), onBackspace(), onEnter(), enterLabel, showEnter })
 * returns { mark(letter, cls), reset(), destroy() }  — mark() adds a class like 'used' to a key.
 */
export function keyboard(container, opts = {}) {
  const { onKey = () => {}, onBackspace = () => {}, onEnter = () => {}, enterLabel = 'Enter', showEnter = true } = opts;
  const rows = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
  const keyEls = {};
  const mk = (label, fn, cls = '') => el('button', { class: 'bf-key ' + cls, type: 'button',
    onpointerdown: (e) => { e.preventDefault(); sfx.tap(); fn(); } }, label);
  const wrap = el('div', { class: 'bf-keyboard' }, rows.map((r, i) => {
    const row = el('div', { class: 'row' });
    if (i === 2 && showEnter) row.append(mk(enterLabel, onEnter, 'wide enter'));
    for (const ch of r) { const k = mk(ch, () => onKey(ch)); keyEls[ch] = k; row.append(k); }
    if (i === 2) row.append(mk('⌫', onBackspace, 'wide'));
    return row;
  }));
  container.append(wrap);
  const onPhys = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || hostPaused()) return;
    if (/^[a-zA-Z]$/.test(e.key)) onKey(e.key.toUpperCase());
    else if (e.key === 'Backspace') onBackspace();
    else if (e.key === 'Enter') onEnter();
    else return;
    e.preventDefault();
  };
  window.addEventListener('keydown', onPhys);
  return {
    mark(letter, cls) { keyEls[letter]?.classList.add(cls); },
    reset() { Object.values(keyEls).forEach((k) => (k.className = 'bf-key')); },
    destroy() { window.removeEventListener('keydown', onPhys); wrap.remove(); },
  };
}

export function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

// ---------------- custom dropdown ----------------
let ddSeq = 0;
const svgIcon = (d) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '2.5'); s.setAttribute('stroke-linecap', 'round');
  s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', d); s.append(p); return s; };

/**
 * Styled, accessible dropdown. Use this instead of a native <select> everywhere (web app and games).
 * dropdown({ options: [{ value, label, icon?, hint?, disabled? }], value, onChange(value, option), placeholder, ariaLabel, block, align: 'right' })
 * returns { el, value (get/set), setOptions(options), open(), close(), destroy() }
 * Keyboard: Enter/Space/↓ open · ↑/↓ move · Home/End · type a letter to jump · Enter/Space choose · Esc/Tab close.
 */
export function dropdown(opts = {}) {
  const id = `bf-dd-${++ddSeq}`;
  let options = opts.options || [];
  let value = opts.value ?? null;
  let active = -1;
  let typed = '', typedAt = 0;
  const onChange = opts.onChange || (() => {});

  const labelEl = el('span', { class: 'bf-dd-label' });
  const icoEl = el('span', { class: 'bf-dd-ico', 'aria-hidden': 'true' });
  const btn = el('button', { type: 'button', class: 'bf-dd-btn', id: `${id}-btn`, 'aria-haspopup': 'listbox', 'aria-expanded': 'false',
    'aria-controls': `${id}-menu`, 'aria-label': opts.ariaLabel || null }, icoEl, labelEl, svgIcon('M6 9l6 6 6-6'));
  btn.lastChild.classList.add('bf-dd-chev');
  const menu = el('ul', { class: 'bf-dd-menu', id: `${id}-menu`, role: 'listbox', tabindex: '-1', hidden: true, 'aria-labelledby': `${id}-btn` });
  const root = el('div', { class: 'bf-dd' + (opts.block ? ' block' : '') + (opts.align === 'right' ? ' align-right' : '') }, btn, menu);

  const selectedIndex = () => options.findIndex((o) => o.value === value);
  function renderButton() {
    const o = options[selectedIndex()];
    icoEl.textContent = o?.icon || '';
    icoEl.hidden = !o?.icon;
    labelEl.replaceChildren(o ? o.label : el('span', { class: 'bf-dd-placeholder' }, opts.placeholder || 'Select…'));
  }
  function renderMenu() {
    menu.replaceChildren(...options.map((o, i) => el('li', {
      class: 'bf-dd-opt' + (i === active ? ' active' : ''), id: `${id}-opt-${i}`, role: 'option',
      'aria-selected': String(o.value === value), 'aria-disabled': o.disabled ? 'true' : null,
      onpointerdown: (e) => e.preventDefault(),            // keep focus on the button
      onclick: () => choose(i), onpointermove: () => setActive(i, false),
    }, o.icon ? el('span', { class: 'bf-dd-ico', 'aria-hidden': 'true' }, o.icon) : null,
      el('span', { class: 'bf-dd-text' }, o.label, o.hint ? el('small', {}, o.hint) : null),
      (() => { const c = svgIcon('M5 12l5 5L20 7'); c.classList.add('bf-dd-check'); return c; })())));
  }
  function setActive(i, scroll = true) {
    if (i < 0 || i >= options.length) return;
    active = i;
    menu.querySelectorAll('.bf-dd-opt').forEach((n, k) => n.classList.toggle('active', k === i));
    btn.setAttribute('aria-activedescendant', `${id}-opt-${i}`);
    if (scroll) menu.children[i]?.scrollIntoView({ block: 'nearest' });
  }
  const isOpen = () => !menu.hidden;
  function open() {
    if (isOpen()) return;
    active = Math.max(0, selectedIndex());
    renderMenu();
    menu.hidden = false;
    root.classList.add('open');
    btn.setAttribute('aria-expanded', 'true');
    // open upwards when there isn't room below
    const r = btn.getBoundingClientRect();
    // fixed bottom bars (e.g. the mobile tab bar) mark themselves with data-bf-bottom-bar; don't open behind them
    const bar = [...document.querySelectorAll('[data-bf-bottom-bar]')].find((b) => b.offsetHeight && getComputedStyle(b).display !== 'none');
    const bottomEdge = bar ? Math.min(window.innerHeight, bar.getBoundingClientRect().top) : window.innerHeight;
    const below = bottomEdge - r.bottom, needed = Math.min(280, menu.scrollHeight) + 12;
    root.classList.toggle('up', below < needed && r.top > below);
    setActive(active);
    document.addEventListener('pointerdown', onOutside, true);
  }
  function close() {
    if (!isOpen()) return;
    menu.hidden = true;
    root.classList.remove('open', 'up');
    btn.setAttribute('aria-expanded', 'false');
    btn.removeAttribute('aria-activedescendant');
    document.removeEventListener('pointerdown', onOutside, true);
  }
  function choose(i) {
    const o = options[i];
    if (!o || o.disabled) return;
    const changed = o.value !== value;
    value = o.value;
    renderButton();
    close();
    btn.focus();
    if (changed) onChange(value, o);
  }
  function move(delta) {
    if (!options.length) return;
    let i = active;
    for (let n = 0; n < options.length; n++) {
      i = (i + delta + options.length) % options.length;
      if (!options[i].disabled) break;
    }
    setActive(i);
  }
  const onOutside = (e) => { if (!root.contains(e.target)) close(); };

  btn.addEventListener('click', () => (isOpen() ? close() : open()));
  btn.addEventListener('keydown', (e) => {
    const k = e.key;
    if (!isOpen()) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(k)) { e.preventDefault(); open(); }
      return;
    }
    if (k === 'ArrowDown') { e.preventDefault(); move(1); }
    else if (k === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (k === 'Home') { e.preventDefault(); setActive(0); }
    else if (k === 'End') { e.preventDefault(); setActive(options.length - 1); }
    else if (k === 'Enter' || k === ' ') { e.preventDefault(); choose(active); }
    else if (k === 'Escape') { e.preventDefault(); close(); }
    else if (k === 'Tab') close();
    else if (k.length === 1 && /\S/.test(k)) {
      const now = Date.now();
      typed = (now - typedAt > 700 ? '' : typed) + k.toLowerCase();
      typedAt = now;
      const i = options.findIndex((o) => !o.disabled && String(o.label).toLowerCase().startsWith(typed));
      if (i >= 0) setActive(i);
    }
  });

  renderButton();
  return {
    el: root,
    get value() { return value; },
    set value(v) { value = v; renderButton(); if (isOpen()) renderMenu(); },
    setOptions(next) { options = next || []; renderButton(); if (isOpen()) renderMenu(); },
    open, close,
    destroy() { close(); root.remove(); },
  };
}

/**
 * Pausable scheduler: jobs don't advance while the host is paused.
 * const clock = createClock(ctx); clock.after(800, fn); … clock.destroy() in the game's destroy().
 */
export function createClock(ctx) {
  let t = 0, last = performance.now(), raf = 0, dead = false;
  let jobs = [];
  const loop = (now) => {
    if (dead) return;
    const dt = Math.min(250, now - last); last = now;
    if (!ctx.isPaused()) {
      t += dt;
      const due = jobs.filter((j) => j.at <= t);
      jobs = jobs.filter((j) => j.at > t);
      due.forEach((j) => { if (!dead) j.fn(); });
    }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return {
    now: () => t,
    after(ms, fn) { jobs.push({ at: t + ms, fn }); },
    destroy() { dead = true; cancelAnimationFrame(raf); jobs = []; },
  };
}
