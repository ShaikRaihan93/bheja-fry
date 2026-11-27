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
