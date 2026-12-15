// Bheja Fry web app: hash router + views.
import { api, getToken, setToken } from './api.js';
import { el, dropdown } from './game-kit.js';
import { ring, radar, lineChart } from './charts.js';
import { CARDS } from './wellbeing-cards.js';
import { startMonitoring } from './monitoring.js';
import { specimen } from './specimens.js';

const app = document.getElementById('app');
const state = { user: null, billing: null };

const CATS = {
  FOCUS: { label: 'Focus', ico: '🎯', blurb: 'Attention and impulse control' },
  MEMORY: { label: 'Memory', ico: '🧠', blurb: 'Hold more in your head' },
  MATH: { label: 'Math', ico: '➗', blurb: 'Mental arithmetic and number sense' },
  LANGUAGE: { label: 'Language', ico: '📖', blurb: 'English vocabulary and grammar' },
  EXECUTIVE: { label: 'Executive', ico: '🧩', blurb: 'Planning, switching and working memory' },
  MIND: { label: 'Mind Kitchen', ico: '🌿', blurb: 'Calm, CBT-style wellbeing tools' },
  MOVE: { label: 'Brain Exercises', ico: '🙌', blurb: 'Hand-coordination drills, done away from the screen' },
};
const GLYPH = {
  'stroop-rush': '🎨', 'schulte-table': '🔢', 'signal-hunt': '📡', 'dot-flash': '✨',
  'memory-palace': '🏠', 'running-total': '➕', 'pattern-recall': '🟪',
  'number-rush': '☄️', 'make-24': '🃏', 'target-number': '🎯', 'true-false-blitz': '⚡', 'sequence-sleuth': '🔍', 'estimate-it': '📏', 'fraction-line': '📐',
  'proverb-puzzle': '📜', 'fill-the-blank': '✏️', 'word-forge': '🔨', 'mini-crossword': '🧩', hangman: '🥟', 'synonym-snap': '🫰',
  'dual-n-back': '🔁', 'tower-tadka': '🥞', 'rule-flip': '🔀', 'trail-switch': '🧵', 'symbol-swap': '🔣',
  'thinking-traps': '🪤', 'thought-record': '📝', 'box-breathing': '🫁', 'grounding-54321': '🖐️', 'focus-sprint': '🍵',
  'finger-taps': '👌', 'fist-point': '✊', 'thumb-point': '👍', 'index-pinky': '🤙', 'nose-ear': '👃',
};
function brandLogo(href, cls = '') {
  return el('a', { class: 'brand ' + cls, href, 'aria-label': 'Bheja Fry home' },
    el('img', { class: 'brand-full', src: '/brand/logo-horizontal.png', srcset: '/brand/logo-horizontal.png 1x, /brand/logo-horizontal@2x.png 2x', alt: 'Bheja Fry' }),
    el('span', { class: 'brand-dark' }, el('img', { src: '/brand/symbol.png', srcset: '/brand/symbol.png 1x, /brand/symbol@2x.png 2x', alt: '' }), el('span', {}, 'Bheja ', el('b', {}, 'Fry'))));
}
const WELLBEING = 'Bheja Fry is for practice and wellbeing, not a medical treatment. If you’re struggling, please talk to a professional. India: Tele-MANAS 14416 (free, 24x7).';

// ---------- helpers ----------
function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2600);
}
function go(hash) { location.hash = hash; }
function parseHash() {
  const [path, query] = location.hash.replace(/^#/, '').split('?');
  return { path: path || '/', query: new URLSearchParams(query || '') };
}
function icon(name) {
  const paths = {
    home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z',
    games: 'M7 6h10a4 4 0 0 1 4 4v4a4 4 0 0 1-7 2.6h-4A4 4 0 0 1 3 14v-4a4 4 0 0 1 4-4zm1 4v4m-2-2h4m5-1h.01m2 2h.01',
    stats: 'M4 20V10m6 10V4m6 16v-7m6 7H2',
    mind: 'M12 21c-4-3-8-6-8-11a5 5 0 0 1 8-4 5 5 0 0 1 8 4c0 5-4 8-8 11z',
    moves: 'M8 13V5.5a1.5 1.5 0 0 1 3 0V12m0-1.5v-6a1.5 1.5 0 0 1 3 0V12m0-5.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-.5a6 6 0 0 1-5-2.7L3.6 14.6a1.5 1.5 0 0 1 2.5-1.6L8 15',
    user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 9a8 8 0 0 1 16 0',
  };
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor');
  s.setAttribute('stroke-width', '2'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', paths[name]); s.append(p);
  return s;
}
function playUrl(id, puzzle = false) { return `/play.html?game=${encodeURIComponent(id)}${puzzle ? '&puzzle=1' : ''}`; }
function firstName() { return (state.user?.name || '').split(' ')[0] || 'friend'; }
function greeting() { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; }
function loading() { return el('div', { class: 'boot', style: { minHeight: '40vh' } }, el('img', { src: '/brand/symbol.png', width: 64, height: 64, alt: '' })); }

// ---------- theme ----------
function applyTheme() {
  let t = null; try { t = localStorage.getItem('bf_theme'); } catch (_) { /* ignore */ }
  if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme;
}
applyTheme();

// ---------- shell ----------
function editionLine() {
  const d = new Date();
  const short = innerWidth < 560;
  const date = d.toLocaleDateString('en-IN', short ? { day: 'numeric', month: 'short' } : { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const no = Math.floor((d - new Date(2025, 0, 1)) / 864e5) + 1;
  return short ? `No. ${no} · ${date}` : `No. ${no} · ${date} · Price: five minutes`;
}
function shell(active, content) {
  const links = [['home', '#/home', 'Front page'], ['games', '#/games', 'Games'], ['stats', '#/stats', 'Stats'], ['mind', '#/mind', 'Mind Kitchen'], ['moves', '#/exercises', 'Exercises'], ['user', '#/profile', 'Profile']];
  const tabLabel = { 'Front page': 'Today', 'Mind Kitchen': 'Mind' };
  const u = state.user;
  const navLinks = links.slice(0, 5).concat(u.admin ? [['admin', '#/admin', 'Admin']] : []);
  return el('div', { class: 'shell' },
    el('header', { class: 'masthead' },
      el('div', { class: 'mast-top' },
        el('span', { class: 'mast-edition' }, editionLine()),
        el('span', { class: 'mast-right' },
          el('span', { class: 'mast-streak', title: 'Day streak' }, `Streak ${u.streak}`),
          u.premium ? el('a', { class: 'mast-sub', href: '#/premium' }, 'Subscriber') : el('a', { class: 'mast-sub', href: '#/premium' }, 'Subscribe'),
          el('a', { class: 'mast-avatar', href: '#/profile', title: 'Profile' }, (u.name || '?').charAt(0).toUpperCase()))),
      el('a', { class: 'mast-title', href: '#/home', 'aria-label': 'Bheja Fry home' },
        el('img', { src: '/brand/symbol.png', srcset: '/brand/symbol.png 1x, /brand/symbol@2x.png 2x', alt: '' }),
        el('span', {}, 'The Bheja Fry')),
      el('div', { class: 'mast-motto' }, 'Fresh puzzles, fried daily · Est. 2025'),
      el('nav', { class: 'mast-nav' }, navLinks.map(([k, href, label]) => el('a', { href, class: k === active ? 'active' : '' }, label)),
        el('a', { href: '/arcade.html', class: 'mast-arcade' }, 'Arcade ↗'))),
    el('main', { class: 'page' }, content),
    el('nav', { class: 'tabbar', 'data-bf-bottom-bar': true }, links.map(([k, href, label]) => el('a', { href, class: k === active ? 'active' : '' }, icon(k), tabLabel[label] || label))),
  );
}

function gameCard(g, { big = false, n = null } = {}) {
  const locked = !g.unlocked;
  const open = (e) => {
    e.preventDefault();
    if (locked) { go('#/premium'); toast(`${g.name} is part of the full buffet. Go Premium to unlock it.`); return; }
    location.href = playUrl(g.id);
  };
  return el('a', { class: 'game-card' + (locked ? ' locked' : '') + (big ? ' big' : '') + (g.playedToday ? ' fried' : ''),
    href: locked ? '#/premium' : playUrl(g.id), onclick: open, dataset: { category: g.category } },
    el('div', { class: 'game-art' },
      specimen(g.id),
      g.playedToday ? el('span', { class: 'stamp' }, 'Fried') : null,
      locked ? el('span', { class: 'lock-tag' }, 'Subscribers') : null),
    el('div', { class: 'game-body' },
      el('div', { class: 'kicker' }, n ? el('b', {}, n) : null, CATS[g.category]?.label || g.category, g.todayPick && !big ? ' · today' : ''),
      el('h3', {}, g.name),
      el('p', {}, g.description),
      el('div', { class: 'game-meta' },
        g.unscored ? el('span', {}, 'Unscored') : el('span', {}, `Level ${g.level}`),
        g.best ? el('span', {}, `Best ${g.best.toLocaleString()}`) : null,
        el('span', { class: 'go' }, locked ? 'Unlock →' : g.playedToday ? 'Again →' : 'Play →'))),
  );
}

// ---------- views ----------
async function viewLanding() {
  location.replace('/arcade.html');
}

// ---------- sign in: email, Google, phone OTP ----------
let authConfig = null;
async function getAuthConfig() {
  if (!authConfig) authConfig = await api('/auth/config').catch(() => ({ googleClientId: null, phoneOtp: false }));
  return authConfig;
}

function signedIn(out) {
  setToken(out.token); state.user = out.user;
  const next = parseHash().query.get('next');
  if (next && next.startsWith('/play.html')) { location.href = next; return; }
  go(out.user.onboarded ? '#/home' : '#/welcome');
}

let gisLoading = null;
function loadGoogleScript() {
  if (window.google?.accounts?.id) return Promise.resolve();
  gisLoading = gisLoading || new Promise((resolve, reject) => {
    const sc = document.createElement('script');
    sc.src = 'https://accounts.google.com/gsi/client'; sc.async = true;
    sc.onload = resolve; sc.onerror = () => { gisLoading = null; reject(new Error('Could not load Google sign-in.')); };
    document.head.append(sc);
  });
  return gisLoading;
}

async function mountGoogleButton(slot, err) {
  const cfg = await getAuthConfig();
  if (!cfg.googleClientId) { slot.remove(); return; }
  try {
    await loadGoogleScript();
    window.google.accounts.id.initialize({
      client_id: cfg.googleClientId,
      callback: async ({ credential }) => {
        err.hidden = true;
        try { signedIn(await api('/auth/google', { body: { idToken: credential } })); }
        catch (e) { err.textContent = e.message; err.hidden = false; }
      },
    });
    slot.replaceChildren();
    window.google.accounts.id.renderButton(slot, { theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with', width: Math.min(360, slot.clientWidth || 360) });
  } catch (e) {
    slot.replaceChildren(el('p', { class: 'muted', style: { fontSize: '13px' } }, 'Google sign-in is unavailable right now.'));
  }
}

function phoneFlow(back) {
  const err = el('div', { class: 'form-error', hidden: true });
  const hint = el('p', { class: 'muted', style: { fontSize: '13px', margin: '0 0 12px' } });
  const box = el('div', {});
  let phone = '', code = '', timer = 0;
  const showErr = (m) => { err.textContent = m; err.hidden = !m; };

  const stepPhone = () => {
    clearInterval(timer); showErr('');
    const input = el('input', { id: 'phone', type: 'tel', inputmode: 'numeric', autocomplete: 'tel-national', maxlength: 10, placeholder: '98765 43210', value: phone.replace(/^\+91/, ''),
      style: { flex: '1', border: '0', outline: 'none', font: 'inherit', background: 'transparent', color: 'var(--bf-text)', minWidth: '0' },
      oninput: (e) => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 10); } });
    const btn = el('button', { class: 'btn block', type: 'submit' }, 'Send code');
    const form = el('form', { onsubmit: async (e) => {
      e.preventDefault(); showErr(''); btn.disabled = true;
      try {
        const r = await api('/auth/otp/request', { body: { phone: input.value } });
        phone = r.phone; stepCode(r);
      } catch (ex) { showErr(ex.message); btn.disabled = false; }
    } },
      el('div', { class: 'field' }, el('label', { for: 'phone' }, 'Mobile number'),
        el('div', { class: 'phone-field' }, el('span', { class: 'phone-cc' }, '🇮🇳 +91'), input)),
      btn);
    box.replaceChildren(form);
    setTimeout(() => input.focus(), 50);
  };

  const stepCode = (r) => {
    showErr(''); code = '';
    const boxes = Array.from({ length: 6 }, (_, i) => el('input', { class: 'otp-box', inputmode: 'numeric', autocomplete: i === 0 ? 'one-time-code' : 'off',
      maxlength: 6, 'aria-label': `Digit ${i + 1}` }));
    const fill = (digits) => { digits.split('').slice(0, 6).forEach((d, i) => { boxes[i].value = d; }); refresh(); };
    const verifyBtn = el('button', { class: 'btn block', type: 'button', style: { marginTop: '16px' }, disabled: true, onclick: () => verify() }, 'Verify & continue');
    const refresh = () => { verifyBtn.disabled = boxes.map((b) => b.value).join('').length !== 6; };
    const value = () => boxes.map((b) => b.value).join('');
    const verify = async (name) => {
      showErr('');
      try { signedIn(await api('/auth/otp/verify', { body: { phone, code: value(), ...(name ? { name } : {}) } })); }
      catch (ex) {
        if (ex.code === 'NAME_REQUIRED') return stepName(value());
        showErr(ex.message);
        if (ex.code === 'OTP_INVALID') { boxes.forEach((b) => { b.value = ''; }); refresh(); boxes[0].focus(); }
      }
    };
    boxes.forEach((b, i) => {
      b.addEventListener('input', () => {
        const d = b.value.replace(/\D/g, '');
        if (d.length > 1) { fill(d); } else { b.value = d; if (d && i < 5) boxes[i + 1].focus(); }
        refresh();
        if (value().length === 6) verify();
      });
      b.addEventListener('keydown', (e) => { if (e.key === 'Backspace' && !b.value && i > 0) { boxes[i - 1].focus(); boxes[i - 1].value = ''; } });
    });
    const resend = el('button', { class: 'link-btn', type: 'button', disabled: true });
    let left = r.resendInSec || 30;
    const tick = () => { resend.textContent = left > 0 ? `Resend code in ${left}s` : 'Resend code'; resend.disabled = left > 0; left--; };
    tick(); clearInterval(timer); timer = setInterval(() => { tick(); if (left < -1) clearInterval(timer); }, 1000);
    resend.onclick = async () => {
      try { const again = await api('/auth/otp/request', { body: { phone } }); left = again.resendInSec || 30; tick(); clearInterval(timer);
        timer = setInterval(() => { tick(); if (left < -1) clearInterval(timer); }, 1000);
        hint.textContent = again.devCode ? `🧪 Dev mode code: ${again.devCode}` : 'New code sent.'; if (again.devCode) fill(again.devCode); }
      catch (ex) { showErr(ex.message); }
    };
    hint.textContent = r.devCode ? `🧪 Dev mode code: ${r.devCode}` : '';
    box.replaceChildren(
      el('p', { style: { margin: '0 0 12px' } }, 'Enter the 6-digit code sent to ', el('b', {}, phone)),
      el('div', { class: 'otp-row' }, boxes),
      verifyBtn,
      el('div', { style: { display: 'flex', justifyContent: 'space-between', marginTop: '14px', fontSize: '14px' } },
        el('button', { class: 'link-btn', type: 'button', onclick: stepPhone }, 'Change number'), resend));
    if (r.devCode) fill(r.devCode);
    setTimeout(() => boxes[r.devCode ? 5 : 0].focus(), 50);
  };

  const stepName = (codeVal) => {
    clearInterval(timer); showErr(''); hint.textContent = '';
    const input = el('input', { id: 'pname', type: 'text', autocomplete: 'name', maxlength: 80, required: true });
    const btn = el('button', { class: 'btn block', type: 'submit' }, 'Start frying');
    box.replaceChildren(el('form', { onsubmit: async (e) => {
      e.preventDefault(); if (!input.value.trim()) return showErr('Please tell us your name.');
      btn.disabled = true;
      try { signedIn(await api('/auth/otp/verify', { body: { phone, code: codeVal, name: input.value.trim() } })); }
      catch (ex) { showErr(ex.message); btn.disabled = false; }
    } }, el('p', { style: { margin: '0 0 12px' } }, 'Welcome! What should we call you?'),
      el('div', { class: 'field' }, el('label', { for: 'pname' }, 'Your name'), input), btn));
    setTimeout(() => input.focus(), 50);
  };

  stepPhone();
  return el('div', {}, err, hint, box,
    el('button', { class: 'link-btn', type: 'button', style: { marginTop: '16px' }, onclick: () => { clearInterval(timer); back(); } }, '← Other ways to sign in'));
}

// ---------- sign-in hero: animated background + rotating quote / fact / tip ----------
let heroTimer = 0;
function wellbeingCard() {
  let i = Math.floor(Math.random() * CARDS.length);
  const body = el('div', { class: 'wb-body', 'aria-live': 'polite' });
  const dots = el('div', { class: 'wb-dots', role: 'tablist', 'aria-label': 'More cards' });
  const KIND = { quote: '💬 Food for thought', fact: '📊 Did you know?', tip: '🌿 Bheja tip' };
  const render = () => {
    const c = CARDS[i];
    body.classList.remove('in'); void body.offsetWidth;
    body.replaceChildren(...[
      el('div', { class: 'wb-kind' }, KIND[c.kind]),
      c.big ? el('div', { class: 'wb-big' }, c.big) : null,
      el('p', { class: 'wb-text' + (c.kind === 'quote' ? ' quote' : '') }, c.kind === 'quote' ? `\u201C${c.text}\u201D` : c.text),
      c.by ? el('div', { class: 'wb-by' }, (c.kind === 'fact' ? 'Source: ' : '\u2014 ') + c.by) : null,
    ].filter(Boolean));   // replaceChildren would print a literal "null" for empty slots
    body.classList.add('in');
    dots.replaceChildren(...[-1, 0, 1].map((d) => el('span', { class: 'wb-dot' + (d === 0 ? ' on' : '') })));
  };
  const next = (step = 1) => { i = (i + step + CARDS.length) % CARDS.length; render(); };
  const card = el('div', { class: 'wb-card' }, body,
    el('div', { class: 'wb-nav' },
      el('button', { class: 'wb-btn', type: 'button', 'aria-label': 'Previous card', onclick: () => next(-1) }, '‹'),
      dots,
      el('button', { class: 'wb-btn', type: 'button', 'aria-label': 'Next card', onclick: () => next(1) }, '›')));
  let paused = false;
  card.addEventListener('pointerenter', () => { paused = true; });
  card.addEventListener('pointerleave', () => { paused = false; });
  clearInterval(heroTimer);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) heroTimer = setInterval(() => { if (!paused && document.visibilityState === 'visible') next(1); }, 9000);
  render();
  return card;
}

function authBackdrop() {
  const tiles = ['🎯', '🧠', '➗', '📖', '🧩', '🌿', '🔥', '⚡'];
  return el('div', { class: 'auth-bg', 'aria-hidden': 'true' },
    el('span', { class: 'blob b1' }), el('span', { class: 'blob b2' }), el('span', { class: 'blob b3' }), el('span', { class: 'blob b4' }),
    tiles.map((t, k) => el('span', { class: `float-tile ft${k}` }, t)));
}

function authHero() {
  return el('aside', { class: 'auth-hero' },
    brandLogo('#/', 'hero-brand'),
    el('p', { class: 'tagline' }, 'Thoda bheja lagao.'),
    el('h1', { class: 'hero-title' }, 'Fry your bheja,', el('br'), el('em', {}, 'the healthy way.')),
    el('p', { class: 'hero-sub' }, 'Five minutes of brain games a day, plus calm tools for the days your bheja is already fried.'),
    wellbeingCard(),
    el('div', { class: 'hero-stats' },
      el('div', {}, el('b', {}, '30'), el('span', {}, 'brain games')),
      el('div', {}, el('b', {}, '6'), el('span', {}, 'skills on your map')),
      el('div', {}, el('b', {}, '3'), el('span', {}, 'free games daily'))));
}

function authView(mode) {
  const isReg = mode === 'register';
  const err = el('div', { class: 'form-error', hidden: true });
  const f = (id, label, type, extra = {}) => el('div', { class: 'field' }, el('label', { for: id }, label), el('input', { id, name: id, type, required: true, ...extra }));
  const btn = el('button', { class: 'btn block', type: 'submit' }, isReg ? 'Create my account' : 'Log in');
  const form = el('form', { novalidate: true, onsubmit: async (e) => {
    e.preventDefault();
    err.hidden = true; btn.disabled = true;
    const data = Object.fromEntries(new FormData(form));
    try { signedIn(await api(isReg ? '/auth/register' : '/auth/login', { body: data })); }
    catch (ex) { err.textContent = ex.message; err.hidden = false; }
    finally { btn.disabled = false; }
  } },
    isReg ? f('name', 'Your name', 'text', { autocomplete: 'name', maxlength: 80 }) : null,
    f('email', 'Email', 'email', { autocomplete: 'email' }),
    f('password', isReg ? 'Password (8+ characters)' : 'Password', 'password', { autocomplete: isReg ? 'new-password' : 'current-password', minlength: isReg ? 8 : null }),
    btn);
  const googleSlot = el('div', { class: 'google-slot' });
  const body = el('div', {});
  const showMain = () => {
    body.replaceChildren(err,
      googleSlot,
      el('button', { class: 'btn ghost block sso-btn', type: 'button', onclick: () => body.replaceChildren(phoneFlow(showMain)) }, '📱 Continue with phone'),
      el('div', { class: 'or-divider' }, el('span', {}, isReg ? 'or sign up with email' : 'or use email')),
      form,
      el('p', { class: 'muted', style: { marginTop: '18px', fontSize: '14px' } },
        isReg ? 'Already have an account? ' : 'New here? ',
        el('a', { href: isReg ? '#/login' : '#/register', class: 'link-btn' }, isReg ? 'Log in' : 'Create an account')));
    mountGoogleButton(googleSlot, err);
  };
  showMain();
  app.replaceChildren(el('div', { class: 'auth-wrap auth-split' }, authBackdrop(), authHero(), el('div', { class: 'card auth-card' },
    brandLogo('#/', 'card-brand'),
    el('h2', { style: { margin: '8px 0 4px' } }, isReg ? 'Start frying (healthily)' : 'Welcome back!'),
    el('p', { class: 'muted', style: { margin: '0 0 20px' } }, isReg ? '3 free games every day. No card needed.' : 'Your bheja missed you.'),
    body)));
}

function goalPicker({ onDone, submitLabel }) {
  const chosen = new Set(state.user.goals?.length ? state.user.goals : []);
  let adhd = !!state.user.adhdMode;
  const cats = ['FOCUS', 'MEMORY', 'MATH', 'LANGUAGE', 'EXECUTIVE'];
  const btn = el('button', { class: 'btn', style: { minWidth: '220px' } }, submitLabel);
  const refresh = () => { btn.disabled = chosen.size === 0; };
  const grid = el('div', { class: 'goal-grid' }, cats.map((c) => {
    const b = el('button', { type: 'button', class: 'goal' + (chosen.has(c) ? ' on' : ''), dataset: { category: c }, 'aria-pressed': String(chosen.has(c)),
      onclick: () => { chosen.has(c) ? chosen.delete(c) : chosen.add(c); b.classList.toggle('on'); b.setAttribute('aria-pressed', String(chosen.has(c))); refresh(); } },
      el('span', { class: 'ico' }, CATS[c].ico), el('span', {}, el('b', {}, CATS[c].label), el('small', {}, CATS[c].blurb)));
    return b;
  }));
  const toggle = el('input', { type: 'checkbox', checked: adhd, onchange: (e) => { adhd = e.target.checked; } });
  btn.onclick = async () => {
    btn.disabled = true;
    try { state.user = await api('/me/goals', { body: { goals: [...chosen], adhdMode: adhd } }); onDone(); }
    catch (e) { toast(e.message); btn.disabled = false; }
  };
  refresh();
  return el('div', {}, grid,
    el('label', { class: 'switch-row' },
      el('span', { style: { fontSize: '28px' } }, '⚡'),
      el('div', {}, el('b', {}, 'ADHD-friendly Focus mode'), el('div', { class: 'muted', style: { fontSize: '14px' } }, 'Short sprints, more instant feedback, and picks weighted toward attention and working memory.')),
      el('span', { class: 'switch' }, toggle, el('span', {}))),
    el('div', { style: { textAlign: 'center', marginTop: '24px' } }, btn));
}

function viewWelcome() {
  app.replaceChildren(el('div', { class: 'auth-wrap' }, el('div', { style: { maxWidth: '760px', width: '100%' } },
    el('div', { style: { textAlign: 'center' } },
      el('h1', {}, `Namaste, ${firstName()}! 👋`),
      el('p', { class: 'muted', style: { fontSize: '18px' } }, 'What would you like to train? Pick one or more. We’ll plan your daily thali around it.')),
    goalPicker({ submitLabel: 'Serve my first thali', onDone: () => go('#/home') }),
  )));
}

function headline(u, daily, stats) {
  const left = daily.total - daily.done;
  if (left <= 0) return ['Bheja fully fried; reader rests', 'All three puzzles done today. The presses roll again tomorrow morning.'];
  if (daily.done > 0) return [`${daily.done} down, ${left} to go`, `Halfway through the thali, ${firstName()}. Don’t let it go cold.`];
  if (daily.streak > 0) return [`Streak at ${daily.streak} ${daily.streak === 1 ? 'day' : 'days'}; reader urged to defend it`, `${greeting()}, ${firstName()}. One game keeps the run alive.`];
  if (!stats.totalPlays) return ['Three fresh puzzles arrive; brain reported still raw', `${greeting()}, ${firstName()}. Five minutes is all it takes.`];
  return ['Three fresh puzzles land on your doorstep', `${greeting()}, ${firstName()}. Your thali is ready: about five minutes.`];
}
async function viewHome() {
  app.replaceChildren(shell('home', loading()));
  const [daily, stats, games, puzzle, review] = await Promise.all([api('/daily'), api('/stats'), api('/games'),
    api('/puzzle').catch(() => null), api('/review').catch(() => null)]);
  const u = state.user;
  if (!u) return;   // logged out (e.g. expired token) while loading
  const mind = games.filter((g) => g.category === 'MIND');
  const [head, deck] = headline(u, daily, stats);
  const roman = ['I', 'II', 'III', 'IV', 'V'];
  const notices = [puzzleBanner(puzzle), reviewBanner(review, games), streakNudge(u, daily), weeklyBanner(), exercisesBanner()].filter(Boolean);
  const content = el('div', { class: 'front' },
    el('section', { class: 'lead' },
      el('div', { class: 'lead-kicker' }, u.adhdMode ? 'Today’s focus sprint' : 'Today’s thali'),
      el('h1', { class: 'lead-head' }, head),
      el('p', { class: 'lead-deck' }, deck),
      el('div', { class: 'lead-facts' },
        el('div', { title: freezeText(u) }, el('b', {}, daily.streak), el('small', {}, u.streakFreeze?.usedThisWeek ? 'day streak · frozen' : 'day streak')),
        el('div', {}, el('b', {}, `${daily.done}/${daily.total}`), el('small', {}, 'fried today')),
        el('div', {}, el('b', {}, stats.totalPlays), el('small', {}, 'games played')))),
    el('section', { class: 'thali' }, daily.games.map((g, i) => gameCard(g, { big: true, n: roman[i] }))),
    el('div', { class: 'front-cols' },
      el('aside', { class: 'index-box' },
        el('div', { class: 'box-title' }, 'The Bheja Index'),
        el('div', { class: 'index-num' }, stats.bhejaScore.toLocaleString(), el('small', {}, ' / 1000')),
        el('div', { class: 'index-tier' }, `Grade: ${stats.tier}`),
        stats.insights?.[0] ? el('p', { class: 'index-note' }, stats.insights[0]) : null,
        el('a', { href: '#/stats', class: 'more' }, 'Full market report →')),
      el('section', { class: 'notices' },
        el('div', { class: 'box-title' }, 'Notices'),
        notices.length ? notices : el('p', { class: 'muted' }, 'Nothing new. Quiet day in town.'))),
    u.premium ? null : el('section', { class: 'coupon' },
      el('div', { class: 'coupon-cut' }, '✂ cut along the line'),
      el('div', { class: 'coupon-in' },
        el('div', {}, el('b', {}, 'Hungry for more? Get the full buffet.'), el('span', {}, 'All 30 games every day, plus your full stats.')),
        el('a', { class: 'btn', href: '#/premium' }, 'Subscribe'))),
    el('section', { class: 'section' },
      el('div', { class: 'section-head' }, el('div', {}, el('h2', {}, 'From the Mind Kitchen'), el('p', { class: 'muted' }, 'Calm tools, free for everyone, always.')),
        el('a', { class: 'more', href: '#/mind' }, 'All of them →')),
      el('div', { class: 'games-grid' }, mind.slice(0, 4).map((g) => gameCard(g)))),
  );
  app.replaceChildren(shell('home', content));
}

// ---------- streak freeze + weekly report ----------
function freezeText(u) {
  const f = u.streakFreeze || {};
  return f.usedThisWeek ? 'Streak freeze used this week: one missed day was forgiven. Miss another day this week and the streak resets.'
    : 'Streak freeze ready: miss one day this week and your streak stays safe.';
}
function streakNudge(u, daily) {
  const f = u.streakFreeze || {};
  if (!daily.streak || daily.done > 0) return null;
  if (f.atRisk) {
    return el('div', { class: 'notice' }, el('div', { class: 'banner nudge risk' },
      el('span', { class: 'crown' }, '⏳'),
      el('div', {}, el('b', {}, `Your ${daily.streak}-day streak needs you today`), el('span', {}, 'This week’s streak freeze is already used. One game keeps it alive.')),
      daily.games[0] ? el('a', { class: 'btn', href: playUrl(daily.games[0].id) }, 'Play one now') : null));
  }
  return null;
}
function weeklyBanner() {
  const d = new Date().getDay();   // Sunday = 0, Monday = 1
  if (d !== 0 && d !== 1) return null;
  return el('div', { class: 'notice' }, el('div', { class: 'banner weekly' },
    el('span', { class: 'crown' }, '📊'),
    el('div', {}, el('b', {}, d === 0 ? 'Your weekly report is ready' : 'Last week, plated up'), el('span', {}, 'Minutes trained, skill changes and your best game, as a card you can share.')),
    el('a', { class: 'btn', href: '#/weekly' }, 'See my week')));
}
// ---------- daily puzzle + spaced repetition ----------
function puzzleBanner(p) {
  if (!p) return null;
  const r = p.result;
  return el('div', { class: 'notice' }, el('div', { class: 'banner puzzle' },
    el('span', { class: 'crown' }, '🧩'),
    el('div', {},
      el('b', {}, `Daily Puzzle #${p.number}: ${p.game.name}`),
      el('span', {}, r ? `You’re ranked ${r.rank} of ${r.players} today. Everyone gets the same puzzle.`
        : `Same puzzle for everyone today${p.players ? `, ${p.players} played so far` : ''}. Free for all.`)),
    el('a', { class: 'btn', href: r ? '#/puzzle' : playUrl(p.game.id, true) }, r ? 'Leaderboard' : 'Play puzzle')));
}

function exercisesBanner() {
  return el('div', { class: 'notice' }, el('div', { class: 'banner exercises' },
    el('span', { class: 'crown' }, '🙌'),
    el('div', {},
      el('b', {}, 'Brain Exercises'),
      el('span', {}, 'Give your eyes a break: 30-second hand drills, done away from the screen. No scores, just practice.')),
    el('a', { class: 'btn', href: '#/exercises' }, 'Try one')));
}

const REVIEW_LABEL = { 'proverb-puzzle': ['proverb', 'proverbs'], 'fill-the-blank': ['sentence', 'sentences'], 'synonym-snap': ['word', 'words'] };
function reviewBanner(review, games) {
  if (!review?.totalDue) return null;
  const byId = Object.fromEntries(games.map((g) => [g.id, g]));
  const due = Object.entries(review.games).filter(([id, g]) => g.dueCount && byId[id]);
  if (!due.length) return null;
  const playable = due.find(([id]) => byId[id].unlocked);
  const list = due.map(([id, g]) => `${g.dueCount} ${(REVIEW_LABEL[id] || ['item', 'items'])[g.dueCount === 1 ? 0 : 1]} in ${byId[id].name}`).join(', ');
  return el('div', { class: 'notice' }, el('div', { class: 'banner review' },
    el('span', { class: 'crown' }, '🔁'),
    el('div', {}, el('b', {}, 'Time to revise'), el('span', {}, `Things you missed before are due: ${list}. They’ll come back when you play.`)),
    playable ? el('a', { class: 'btn', href: playUrl(playable[0]) }, `Revise in ${byId[playable[0]].name}`) : null));
}

async function viewPuzzle() {
  app.replaceChildren(shell('home', loading()));
  const p = await api('/puzzle');
  const r = p.result;
  const share = async (e) => {
    const text = `Bheja Fry Daily Puzzle #${p.number} 🧩 ${p.game.name}: ${r.score.toLocaleString()} pts, rank ${r.rank} of ${r.players}`;
    try {
      if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); e.target.textContent = 'Copied!'; }
    } catch (_) { /* cancelled */ }
  };
  const content = el('div', { class: 'puzzle-page' },
    el('a', { href: '#/home', class: 'link-btn', style: { textDecoration: 'none' } }, '← Home'),
    el('div', { class: 'section-head', style: { marginTop: '12px' } },
      el('div', {}, el('h1', {}, `🧩 Daily Puzzle #${p.number}`),
        el('p', { class: 'muted' }, `${p.game.name}, level ${p.level}. Everyone in Bheja Fry gets the same puzzle today, and your first try is ranked. A new one arrives at midnight.`))),
    el('div', { class: 'card pz-me' },
      r ? el('div', {},
        el('small', { class: 'muted' }, 'Your result'),
        el('div', { class: 'pz-rank' }, `Rank ${r.rank}`, el('span', {}, ` of ${r.players}`)),
        el('p', { class: 'muted' }, `${r.score.toLocaleString()} pts · ${Math.round(r.accuracy * 100)}% accuracy · ${r.players > 1 ? `beat ${r.beat}% of players` : 'first on the board'}`))
        : el('div', {}, el('h3', {}, 'You haven’t played yet'), el('p', { class: 'muted' }, p.game.description)),
      el('div', { class: 'btn-row' },
        el('a', { class: 'btn', href: playUrl(p.game.id, true) }, r ? 'Practise again' : 'Play puzzle'),
        r ? el('button', { class: 'btn secondary', onclick: share }, 'Share result') : null)),
    el('h2', { style: { marginTop: '24px' } }, 'Today’s top 10'),
    p.top.length ? el('ol', { class: 'pz-board' }, p.top.map((t) => el('li', { class: t.you ? 'you' : '' },
      el('span', { class: 'pz-pos' }, t.rank), el('span', { class: 'pz-name' }, t.you ? `${t.name} (you)` : t.name),
      el('span', { class: 'pz-score' }, t.score.toLocaleString()))))
      : el('p', { class: 'muted' }, 'No scores yet. Be the first on the board!'));
  app.replaceChildren(shell('home', content));
}

async function viewWeekly() {
  const holder = el('div', {});
  app.replaceChildren(shell('stats', holder));
  const { renderWeekly } = await import('./weekly.js');
  const w = parseInt(parseHash().query.get('w') || '0', 10);
  await renderWeekly(holder, { weeksAgo: Number.isFinite(w) ? w : 0, name: firstName(), toast, go });
}

async function viewGames() {
  app.replaceChildren(shell('games', loading()));
  const games = (await api('/games')).filter((g) => g.category !== 'MOVE');   // Brain Exercises have their own tab
  let filter = parseHash().query.get('c') || 'ALL';
  const grid = el('div', { class: 'games-grid' });
  const chipRow = el('div', { class: 'chips' });
  const render = () => {
    chipRow.replaceChildren(...['ALL', 'FOCUS', 'MEMORY', 'MATH', 'LANGUAGE', 'EXECUTIVE', 'MIND'].map((c) =>
      el('button', { class: 'chip-btn' + (filter === c ? ' active' : ''), dataset: c === 'ALL' ? {} : { category: c }, onclick: () => { filter = c; render(); } },
        c === 'ALL' ? `All (${games.length})` : `${CATS[c].ico} ${CATS[c].label}`)));
    const list = games.filter((g) => filter === 'ALL' || g.category === filter)
      .sort((a, b) => b.todayPick - a.todayPick);   // today's picks first, then catalogue order (Mind Kitchen last)
    grid.replaceChildren(...list.map((g) => gameCard(g)));
  };
  render();
  const unlocked = games.filter((g) => g.unlocked).length;
  app.replaceChildren(shell('games', el('div', {},
    el('div', { class: 'section-head' },
      el('div', {}, el('h1', {}, 'All games'), el('p', { class: 'muted' }, state.user.premium ? 'The full buffet is yours. Enjoy!' : `${unlocked} of ${games.length} unlocked today. Premium unlocks everything.`)),
      state.user.premium ? null : el('a', { class: 'btn gold small', href: '#/premium' }, 'Unlock all')),
    chipRow, grid)));
}

async function viewStats() {
  app.replaceChildren(shell('stats', loading()));
  const s = await api('/stats');
  const content = el('div', {},
    el('div', { class: 'section-head' }, el('div', {}, el('h1', {}, 'Your Bheja Map'), el('p', { class: 'muted' }, 'Scores run from 0 to 1000 and reflect your recent best games.')),
      el('a', { class: 'btn small ghost', href: '#/weekly' }, '📊 Weekly report')),
    el('div', { class: 'kpis' },
      el('div', { class: 'kpi' }, el('b', {}, s.bhejaScore), el('small', {}, `Bheja Score · ${s.tier}`)),
      el('div', { class: 'kpi', title: freezeText(state.user) }, el('b', {}, `🔥 ${s.streak}`), el('small', {}, s.streakFreeze?.usedThisWeek ? 'Current streak · ❄️ freeze used' : 'Current streak · ❄️ freeze ready')),
      el('div', { class: 'kpi' }, el('b', {}, s.bestStreak), el('small', {}, 'Best streak')),
      el('div', { class: 'kpi' }, el('b', {}, s.totalPlays), el('small', {}, 'Games played'))),
    el('div', { class: 'stats-top section', style: { marginTop: '16px' } },
      el('div', { class: 'card' }, el('h3', {}, 'Skills'), radar(s.skills.map((k) => ({ label: k.label, score: k.score })))),
      el('div', { class: 'card' },
        el('h3', { style: { marginBottom: '14px' } }, 'Categories'),
        el('div', { class: 'bars' }, s.categories.map((c) => el('div', { class: 'bar-row', dataset: { category: c.category } },
          el('span', {}, c.label), el('div', { class: 'bar' }, el('i', { style: { width: `${c.score / 10}%` } })), el('span', {}, c.score)))),
        s.insights?.length ? el('div', { style: { marginTop: '18px' } }, el('h3', {}, 'Coach says'), s.insights.map((t) => el('div', { class: 'insight' }, t))) : null)),
    el('div', { class: 'card section', style: { marginTop: '16px' } }, el('h3', { style: { marginBottom: '8px' } }, 'Last 30 days'), lineChart(s.history, { width: Math.max(300, Math.min(1040, window.innerWidth - 72)), height: 200 })),
    s.games.length ? el('div', { class: 'card section', style: { marginTop: '16px', overflowX: 'auto' } },
      el('h3', { style: { marginBottom: '8px' } }, 'Games'),
      el('table', { class: 'list' },
        el('thead', {}, el('tr', {}, el('th', {}, 'Game'), el('th', {}, 'Level'), el('th', {}, 'Best'), el('th', {}, 'Plays'))),
        el('tbody', {}, s.games.map((g) => el('tr', {}, el('td', {}, `${GLYPH[g.id] || ''} ${g.name}`), el('td', {}, g.unscored ? '–' : g.level), el('td', {}, g.best?.toLocaleString() ?? '–'), el('td', {}, g.plays)))))) : null,
  );
  app.replaceChildren(shell('stats', content));
}

async function viewMind() {
  app.replaceChildren(shell('mind', loading()));
  const games = (await api('/games')).filter((g) => g.category === 'MIND');
  app.replaceChildren(shell('mind', el('div', { dataset: { category: 'MIND' } },
    el('div', { class: 'section-head' }, el('div', {}, el('h1', {}, 'Mind Kitchen 🌿'), el('p', { class: 'muted' }, 'Small, calm tools inspired by CBT. Free for everyone, always.'))),
    el('div', { class: 'games-grid' }, games.map((g) => gameCard(g))),
    el('div', { class: 'mind-note' }, WELLBEING))));
}

async function viewExercises() {
  app.replaceChildren(shell('moves', loading()));
  const games = (await api('/games')).filter((g) => g.category === 'MOVE');
  app.replaceChildren(shell('moves', el('div', { dataset: { category: 'MOVE' } },
    el('div', { class: 'section-head' }, el('div', {}, el('h1', {}, 'Brain Exercises 🙌'),
      el('p', { class: 'muted' }, 'Quick hand-coordination drills to do away from the screen. No scores, no levels, just practice. Free for everyone.'))),
    el('div', { class: 'games-grid' }, games.map((g) => gameCard(g))),
    el('div', { class: 'mind-note' }, 'Each exercise takes 30 seconds. Follow the beat, and don’t worry if your hands get mixed up; that’s what makes it a workout. Stop if anything hurts.'))));
}

async function viewPremium() {
  app.replaceChildren(shell('premium', loading()));
  const cfg = state.billing || (state.billing = await api('/billing/config'));
  const status = parseHash().query.get('status');
  if (status === 'success') { state.user = await api('/me'); toast('Payment received. Welcome to the full buffet! 👑'); }
  const u = state.user;
  const buy = async (plan, btn) => {
    btn.disabled = true;
    try {
      if (cfg.stripeEnabled) { const { url } = await api('/billing/stripe/checkout', { body: { plan } }); location.href = url; return; }
      if (cfg.devMode) { state.user = await api('/billing/dev/activate', { body: { plan } }); toast('Dev purchase done: Premium unlocked 👑'); viewPremium(); return; }
      toast('Payments are not set up yet.');
    } catch (e) { toast(e.message); }
    btn.disabled = false;
  };
  const content = el('div', {},
    el('div', { style: { textAlign: 'center', margin: '8px 0 24px' } },
      el('div', { style: { fontSize: '56px' } }, '👑'),
      el('h1', {}, u.premium ? 'You’re on the full buffet' : 'The full buffet'),
      el('p', { class: 'muted', style: { fontSize: '18px' } }, u.premium
        ? `Premium is active until ${new Date(u.premiumUntil).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}.`
        : 'Unlock all 30 games, every day. Free users get 3 games a day.')),
    el('div', { class: 'plans', style: { margin: '0 auto' } }, cfg.plans.map((p) => {
      const b = el('button', { class: 'btn block' + (p.id === 'yearly' ? ' gold' : '') }, u.premium ? `Extend ${p.label.toLowerCase()}` : `Choose ${p.label.toLowerCase()}`);
      b.onclick = () => buy(p.id, b);
      return el('div', { class: 'plan' + (p.id === 'yearly' ? ' featured' : '') },
        p.id === 'yearly' ? el('span', { class: 'ribbon' }, 'Save 44%') : null,
        el('h3', {}, p.label), el('div', { class: 'price' }, p.price, el('small', {}, ` / ${p.interval}`)),
        el('ul', {}, el('li', {}, 'All 30 games, unlimited plays'), el('li', {}, 'Every game adapts to your level'), el('li', {}, 'Full Bheja Map, history & insights'), el('li', {}, 'Mind Kitchen (always free)')),
        b);
    })),
    cfg.devMode ? el('div', { class: 'card', style: { maxWidth: '760px', margin: '24px auto 0', fontSize: '14px' } },
      el('b', {}, '🧪 Dev mode is on. '), cfg.stripeEnabled ? 'Stripe test checkout is active. ' : 'Buttons above make a fake purchase (no payment). ',
      u.premium ? el('button', { class: 'link-btn', onclick: async () => { state.user = await api('/billing/dev/cancel', { body: {} }); toast('Premium cancelled (dev).'); viewPremium(); } }, 'Cancel premium (dev)') : null) : null,
    el('p', { class: 'muted', style: { textAlign: 'center', fontSize: '13px', marginTop: '20px' } }, 'Cancel anytime. On Android, subscriptions are managed in Google Play.'),
  );
  app.replaceChildren(shell('premium', content));
}

function viewProfile() {
  const u = state.user;
  let muted = false; try { muted = localStorage.getItem('bf_muted') === '1'; } catch (_) { /* ignore */ }
  let theme = ''; try { theme = localStorage.getItem('bf_theme') || ''; } catch (_) { /* ignore */ }
  const themeSel = dropdown({
    ariaLabel: 'Theme', align: 'right', value: theme,
    options: [{ value: '', label: 'System', icon: '💻' }, { value: 'light', label: 'Light', icon: '☀️' }, { value: 'dark', label: 'Dark', icon: '🌙' }],
    onChange: (v) => { try { v ? localStorage.setItem('bf_theme', v) : localStorage.removeItem('bf_theme'); } catch (_) { /* ignore */ } applyTheme(); },
  }).el;
  const goalsBox = el('div', { hidden: true });
  app.replaceChildren(shell('user', el('div', {},
    el('h1', { style: { marginBottom: '16px' } }, 'Profile'),
    el('div', { class: 'settings' },
      el('div', { class: 'card', style: { display: 'flex', alignItems: 'center', gap: '16px' } },
        el('div', { class: 'avatar', style: { width: '64px', height: '64px', fontSize: '26px' } }, u.name.charAt(0).toUpperCase()),
        el('div', { style: { flex: '1', minWidth: '0' } }, el('h2', {}, u.name),
          u.email ? el('div', { class: 'muted' }, u.email) : null,
          u.phone ? el('div', { class: 'muted' }, u.phone) : null,
          el('div', { class: 'muted', style: { fontSize: '13px', marginTop: '4px' } }, 'Signs in with: ',
            (u.authMethods || []).map((m) => ({ password: 'Email & password', google: 'Google', phone: 'Phone' }[m] || m)).join(' · '))),
        el('button', { class: 'btn small ghost', onclick: (e) => {
          // swap the name heading for an inline input (no native prompt dialogs)
          const card = e.currentTarget.parentElement;
          const h = card.querySelector('h2');
          const input = el('input', { value: u.name, maxlength: 80, 'aria-label': 'Your name', class: 'inline-name' });
          const save = async () => {
            const name = input.value.trim();
            if (!name || name === u.name) return viewProfile();
            try { state.user = await api('/me', { method: 'PATCH', body: { name } }); toast('Name updated.'); viewProfile(); }
            catch (ex) { toast(ex.message); }
          };
          input.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') save(); if (ev.key === 'Escape') viewProfile(); });
          h.replaceWith(el('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, input,
            el('button', { class: 'btn small', onclick: save }, 'Save'), el('button', { class: 'btn small ghost', onclick: () => viewProfile() }, 'Cancel')));
          e.currentTarget.remove();
          input.focus(); input.select();
        } }, 'Edit name')),
      el('div', { class: 'switch-row' }, el('span', { style: { fontSize: '26px' } }, u.premium ? '👑' : '🍽️'),
        el('div', {}, el('b', {}, u.premium ? 'Premium' : 'Free plan'), el('div', { class: 'muted', style: { fontSize: '14px' } }, u.premium ? `Active until ${new Date(u.premiumUntil).toLocaleDateString()}` : '3 games a day + Mind Kitchen')),
        el('a', { class: 'btn small' + (u.premium ? ' ghost' : ' gold'), href: '#/premium' }, u.premium ? 'Manage' : 'Upgrade')),
      el('div', { class: 'switch-row' }, el('span', { style: { fontSize: '26px' } }, '🎯'),
        el('div', {}, el('b', {}, 'Goals'), el('div', { class: 'muted', style: { fontSize: '14px' } }, (u.goals || []).map((g) => CATS[g]?.label).join(', ') + (u.adhdMode ? ' · Focus mode on' : ''))),
        el('button', { class: 'btn small ghost', onclick: () => { goalsBox.hidden = !goalsBox.hidden; } }, 'Change')),
      goalsBox,
      el('label', { class: 'switch-row' }, el('span', { style: { fontSize: '26px' } }, '🔊'),
        el('div', {}, el('b', {}, 'Sound effects')),
        el('span', { class: 'switch' }, el('input', { type: 'checkbox', checked: !muted, onchange: (e) => { try { localStorage.setItem('bf_muted', e.target.checked ? '0' : '1'); } catch (_) { /* ignore */ } } }), el('span', {}))),
      el('div', { class: 'switch-row' }, el('span', { style: { fontSize: '26px' } }, '🌓'), el('div', {}, el('b', {}, 'Theme')), themeSel),
      remindersCard(),
      u.admin ? el('a', { class: 'btn ghost', href: '#/admin' }, '🛠️ Admin panel') : null,
      el('button', { class: 'btn ghost', onclick: logout }, 'Log out'),
      el('div', { class: 'mind-note' }, WELLBEING)))));
  goalsBox.append(goalPicker({ submitLabel: 'Save goals', onDone: () => { toast('Goals saved. Tomorrow’s thali will follow them.'); viewProfile(); } }));
}

// ---------- reminders (Profile) ----------
function timeOptions(from, to, step = 30) {
  const out = [];
  for (let m = from * 60; m <= to * 60; m += step) {
    const mm = ((m % 1440) + 1440) % 1440;
    const v = `${String(Math.floor(mm / 60)).padStart(2, '0')}:${String(mm % 60).padStart(2, '0')}`;
    const h = Math.floor(mm / 60), label = `${((h + 11) % 12) + 1}:${String(mm % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
    out.push({ value: v, label });
  }
  return out;
}
function withValue(opts, v) { return opts.some((o) => o.value === v) ? opts : [{ value: v, label: v }, ...opts]; }

const toMin = (t) => { const [h, m] = (t || '0:0').split(':').map(Number); return h * 60 + m; };
function inQuiet(t, from, to) {
  const x = toMin(t), a = toMin(from), b = toMin(to);
  return a === b ? false : a < b ? x >= a && x < b : x >= a || x < b;
}
function niceTime(t) { const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; }

function remindersCard() {
  const r = state.user.reminders || {};
  let card;
  const save = async (patch) => {
    try {
      state.user = await api('/me/reminders', { method: 'PUT', body: patch });
      toast('Reminder settings saved.');
      card.replaceWith(remindersCard());
    } catch (e) { toast(e.message); }
  };
  const toggle = (key, label, sub) => el('label', { class: 'rem-row' },
    el('div', {}, el('b', {}, label), el('small', { class: 'muted' }, sub)),
    el('span', { class: 'switch' }, el('input', { type: 'checkbox', checked: !!r[key], 'aria-label': label, onchange: (e) => save({ [key]: e.target.checked }) }), el('span', {})));
  const dd = (key, label, opts) => el('div', { class: 'rem-row' }, el('div', {}, el('b', {}, label)),
    dropdown({ ariaLabel: label, align: 'right', value: r[key], options: withValue(opts, r[key]), onChange: (v) => save({ [key]: v }) }).el);
  const clash = r.daily && inQuiet(r.time, r.quietStart, r.quietEnd);
  card = el('div', { class: 'card rem-card' },
    el('div', { class: 'rem-head' }, el('span', { style: { fontSize: '26px' } }, '🔔'),
      el('div', {}, el('b', {}, 'Reminders'), el('div', { class: 'muted', style: { fontSize: '14px' } }, 'Sent as notifications by the Bheja Fry Android app. Settings sync to all your devices.'))),
    toggle('daily', 'Daily thali reminder', '“Today’s thali is ready”, if you haven’t played yet'),
    dd('time', 'Remind me at', timeOptions(6, 22)),
    clash ? el('p', { class: 'rem-warn' }, `That's inside your quiet hours, so the reminder will wait until ${niceTime(r.quietEnd)}.`) : null,
    toggle('streak', 'Streak nudges', 'An evening heads-up when your streak is at risk'),
    toggle('weekly', 'Weekly report', 'Sunday evening, when your week is plated up'),
    dd('quietStart', 'Quiet hours from', timeOptions(19, 26)),
    dd('quietEnd', 'Quiet hours until', timeOptions(4, 11)),
    el('p', { class: 'muted', style: { fontSize: '13px', margin: '4px 0 0' } }, 'No notifications during quiet hours. ❄️ Streak freeze: one missed day a week never breaks your streak.'));
  return card;
}

async function viewAdmin() {
  if (!state.user.admin) return go('#/home');
  const holder = el('div', {});
  app.replaceChildren(shell('admin', holder));
  const { renderAdmin } = await import('./admin.js');
  await renderAdmin(holder, parseHash().query.get('tab'), go);
}

function logout() { setToken(null); state.user = null; go('#/'); }
window.addEventListener('bf:logout', (e) => { state.user = null; go('#/login'); if (e.detail?.message) setTimeout(() => toast(e.detail.message), 300); });

// ---------- router ----------
const PUBLIC = { '/': viewLanding, '/login': () => authView('login'), '/register': () => authView('register') };
const PRIVATE = { '/home': viewHome, '/games': viewGames, '/stats': viewStats, '/mind': viewMind, '/exercises': viewExercises, '/premium': viewPremium, '/profile': viewProfile, '/welcome': viewWelcome, '/admin': viewAdmin, '/weekly': viewWeekly, '/puzzle': viewPuzzle };

async function route() {
  const { path } = parseHash();
  window.scrollTo(0, 0);
  clearInterval(heroTimer);
  try {
    if (getToken() && !state.user) state.user = await api('/me').catch(() => null);
    if (state.user) {
      if (PUBLIC[path]) return go('#/home');
      if (!state.user.onboarded && path !== '/welcome') return go('#/welcome');
      const v = PRIVATE[path];
      if (!v) return go('#/home');
      state.user = path === '/welcome' ? state.user : await api('/me');
      await v();
      return window.scrollTo(0, 0);
    }
    if (PRIVATE[path]) return go('#/login');
    return await (PUBLIC[path] || viewLanding)();
  } catch (e) {
    if (e.status === 401) { state.user = null; return go('#/login'); }
    console.error(e);
    app.replaceChildren(el('div', { class: 'auth-wrap' }, el('div', { class: 'card auth-card' },
      el('h2', {}, 'Oops, bheja fry ho gaya'), el('p', { class: 'muted' }, e.message || 'Something went wrong.'),
      el('button', { class: 'btn', onclick: route }, 'Try again'))));
  }
}
window.addEventListener('hashchange', route);
route();
startMonitoring();
