// Game host: loads one game module, runs intro → countdown → play → results, and talks to the API.
// URL: /play.html?game=<id>[&dev=1&level=N]   Android adds  #token=<jwt>&android=1
import { el, createRng, sfx, sleep } from './game-kit.js';
import { startMonitoring } from './monitoring.js';

const params = new URLSearchParams(location.search);
const hash = new URLSearchParams(location.hash.slice(1));
const gameId = params.get('game');
const devMode = params.get('dev') === '1';
const puzzleMode = params.get('puzzle') === '1';     // today's shared puzzle (same game, seed and level for everyone)
const bridge = window.BhejaAndroid || null;          // injected by the Android WebView
// Newer Android builds run games from bundled files and keep scores themselves (works offline, syncs later)
const nativeEngine = !!(bridge && typeof bridge.startGame === 'function');
function callNative(method, ...args) {
  const out = JSON.parse(bridge[method](...args));
  if (out && out.error) { const e = new Error(out.message || out.error); e.status = out.error === 'LOCKED' ? 403 : 400; e.data = out; throw e; }
  return out;
}
if (hash.get('token')) {
  try { sessionStorage.setItem('bf_token', hash.get('token')); } catch (_) { /* ignore */ }
  history.replaceState(null, '', location.pathname + location.search);
}
const token = (() => {
  try { return sessionStorage.getItem('bf_token') || localStorage.getItem('bf_token'); } catch (_) { return null; }
})();

const $ = (id) => document.getElementById(id);
const stage = $('stage');
const hudTitle = $('hudTitle'), hudScore = $('hudScore'), hudInfo = $('hudInfo');
const timerbar = $('timerbar'), timerfill = $('timerfill');

const CATEGORY_LABEL = { FOCUS: 'Focus', MEMORY: 'Memory', MATH: 'Math', LANGUAGE: 'Language', EXECUTIVE: 'Executive', MIND: 'Mind Kitchen', MOVE: 'Brain Exercises' };

async function api(path, body) {
  const res = await fetch('/api' + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error(data.message || res.statusText); e.status = res.status; e.data = data; throw e; }
  return data;
}

function exit() {
  if (bridge) bridge.close();
  else location.href = '/#/home';
}

// ---------- state ----------
let mod = null, game = null, session = null, instance = null;
let paused = false, running = false, startedAt = 0;
let timer = null;           // active ctx timer
let finished = false;

function showScreen(...children) {
  stage.querySelectorAll('.screen').forEach((s) => s.remove());
  const s = el('section', { class: 'screen' }, ...children);
  stage.append(s);
  return s;
}
function clearScreens() { stage.querySelectorAll('.screen').forEach((s) => s.remove()); }

function levelDots(level) {
  return el('span', { class: 'level-dots' }, Array.from({ length: 10 }, (_, i) => el('i', { class: i < level ? 'on' : '' })));
}

// ---------- timer driven by the host so pause works for every game ----------
function createTimer(seconds, onEnd, onTick) {
  let remaining = seconds * 1000, last = performance.now(), stopped = false, raf = 0, lastWhole = Math.ceil(seconds);
  timerbar.hidden = false;
  const loop = (now) => {
    if (stopped) return;
    if (!paused) remaining -= Math.min(250, now - last);   // cap each step so a stalled tab can't lose seconds at once
    last = now;
    const frac = Math.max(0, remaining / (seconds * 1000));
    timerfill.style.transform = `scaleX(${frac})`;
    timerbar.classList.toggle('low', remaining < 5000);
    const whole = Math.ceil(remaining / 1000);
    if (whole !== lastWhole) { lastWhole = whole; onTick && onTick(whole); if (whole <= 3 && whole > 0) sfx.tick(); }
    if (remaining <= 0) { stopped = true; timerfill.style.transform = 'scaleX(0)'; onEnd && onEnd(); return; }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return timer = {
    remaining: () => Math.max(0, remaining / 1000),
    add(sec) { remaining = Math.min(seconds * 1000, remaining + sec * 1000); },
    stop() { stopped = true; cancelAnimationFrame(raf); },
  };
}

// ---------- pause ----------
function pause() {
  if (!running || paused || finished) return;
  paused = true;
  document.body.dataset.paused = '1';
  instance?.pause?.();
  showScreen(
    el('h1', {}, 'Paused'),
    el('p', {}, 'Take a breath. Your bheja is waiting.'),
    el('div', { class: 'btn-row', style: { marginTop: '24px' } },
      el('button', { class: 'bf-btn secondary', onclick: exit }, 'Quit'),
      el('button', { class: 'bf-btn', onclick: resume }, 'Resume')),
  ).style.background = 'color-mix(in srgb, var(--bf-bg) 94%, transparent)';
}
function resume() { clearScreens(); paused = false; delete document.body.dataset.paused; instance?.resume?.(); }
$('btnPause').onclick = () => (paused ? resume() : pause());
$('btnClose').onclick = () => (running && !finished ? pause() : exit());
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

// ---------- flow ----------
async function boot() {
  if (!gameId || !/^[a-z0-9-]+$/.test(gameId)) return fatal('No game selected.');
  try {
    mod = (await import(`/games/${gameId}.js`)).default;
  } catch (e) {
    console.error(e);
    return fatal('This game could not be loaded.');
  }
  if (devMode) {
    session = { sessionId: null, level: Number(params.get('level') || 3), seed: Date.now() & 0xffffffff,
      game: { id: gameId, name: mod.title, category: mod.category, description: '' } };
  } else if (nativeEngine) {
    try {
      if (puzzleMode && typeof bridge.puzzleStart !== 'function') return fatal('Update the app to play the daily puzzle.');
      session = callNative(puzzleMode ? 'puzzleStart' : 'startGame', gameId);
    } catch (e) {
      if (e.status === 403) return locked(e.data);
      return fatal(e.message);
    }
  } else {
    if (!token) { location.href = '/#/login?next=' + encodeURIComponent(location.pathname + location.search); return; }
    try {
      session = await api(`/play/${gameId}/start`, puzzleMode ? { puzzle: true } : {});
    } catch (e) {
      if (e.status === 401) { if (bridge) return bridge.close(); location.href = '/#/login'; return; }
      if (e.status === 403) return locked(e.data);
      return fatal(e.message);
    }
  }
  game = session.game;
  document.body.dataset.category = game.category;
  document.title = `${game.name} · Bheja Fry`;
  hudTitle.textContent = game.name;
  hudScore.parentElement.hidden = !!mod.unscored;   // calm tools never show a score
  if (game.category === 'MOVE') start();   // Brain Exercises have their own setup screen
  else intro();
}

function fatal(msg) {
  showScreen(el('h1', {}, 'Oops, bheja fry ho gaya'), el('p', {}, msg),
    el('div', { class: 'btn-row', style: { marginTop: '24px' } }, el('button', { class: 'bf-btn', onclick: exit }, 'Back home')));
}

function locked(data) {
  const premium = () => { if (bridge?.openPremium) bridge.openPremium(); else location.href = '/#/premium'; };
  showScreen(
    el('div', { style: { fontSize: '56px' } }, '🔒'),
    el('h1', {}, 'Not on today’s thali'),
    el('p', {}, data?.message || 'This game isn’t one of your 3 free games today.'),
    el('p', {}, 'Go Premium to unlock the full buffet: every game, every day.'),
    el('div', { class: 'btn-row', style: { marginTop: '24px' } },
      el('button', { class: 'bf-btn secondary', onclick: exit }, 'Back'),
      el('button', { class: 'bf-btn gold', onclick: premium }, 'Go Premium')),
  );
}

function intro() {
  const howTo = mod.howTo || [];
  const pz = session.puzzle;
  showScreen(
    el('span', { class: 'chip' }, pz ? `🧩 Daily Puzzle #${pz.number}` : (CATEGORY_LABEL[game.category] || game.category)),
    el('h1', {}, game.name),
    mod.unscored ? null : el('div', { class: 'level-pill' }, `Level ${session.level}`, levelDots(session.level)),
    pz ? el('p', { class: 'review-note' }, pz.counts ? 'Everyone gets the same puzzle today. Your first try goes on the leaderboard.'
      : 'You’ve already played today’s puzzle. This one is just for practice; your rank stays the same.') : null,
    !pz && session.review?.length ? el('p', { class: 'review-note' }, `🔁 ${session.review.length} item${session.review.length === 1 ? '' : 's'} you missed before will come back in this game.`) : null,
    el('ol', { class: 'howto' }, howTo.map((t, i) => el('li', {}, el('span', {}, i + 1), el('div', {}, t)))),
    el('button', { class: 'bf-btn', style: { minWidth: '220px' }, onclick: countdown }, 'Let’s go'),
  );
}

async function countdown() {
  for (const n of [3, 2, 1]) {
    showScreen(el('div', { class: 'countdown', key: n }, n));
    sfx.tick();
    await sleep(700);
  }
  clearScreens();
  start();
}

function start() {
  running = true; finished = false; paused = false;
  startedAt = performance.now();
  hudScore.textContent = '0'; hudInfo.textContent = '';
  hudScore.parentElement.hidden = !!mod.unscored;
  const root = el('div', { class: 'game-root', style: { flex: '1', minHeight: '0', display: 'flex', flexDirection: 'column', position: 'relative' } });
  stage.append(root);
  const rng = createRng(session.seed);
  const ctx = {
    level: session.level,
    seed: session.seed,
    rng,
    // spaced repetition: keys of items this player missed before and that are due today (English games only)
    review: Array.isArray(session.review) ? session.review.slice(0, 6) : [],
    durationSec: mod.durationSec || 60,
    hud: {
      setScore: (n) => { hudScore.textContent = n; },
      setInfo: (t) => { hudInfo.textContent = t || ''; },
    },
    startTimer: (sec, onEnd, onTick) => createTimer(sec, onEnd, onTick),
    isPaused: () => paused,
    finish: (result) => onFinish(root, result),
    // MIND tools only: persist a private journal entry (e.g. a thought record) for the signed-in user
    save: (kind, data) => (devMode ? Promise.resolve(console.info('[dev] save', kind, data))
      : nativeEngine ? Promise.resolve(callNative('journalSave', kind, JSON.stringify(data)))
      : api('/journal', { kind, data })),
    list: (kind) => (devMode ? Promise.resolve([])
      : nativeEngine ? Promise.resolve(callNative('journalList', kind))
      : api('/journal?kind=' + encodeURIComponent(kind))),
  };
  try {
    instance = mod.mount(root, ctx) || {};
  } catch (e) {
    console.error(e);
    fatal('The game crashed while starting.');
  }
}

async function onFinish(root, result) {
  if (finished) return;
  finished = true; running = false;
  timer?.stop();
  timerbar.hidden = true;
  try { instance?.destroy?.(); } catch (e) { console.error(e); }
  root.remove();
  sfx.finish();
  const score = Math.max(0, Math.round(Number(result?.score) || 0));
  const accuracy = Math.min(1, Math.max(0, Number(result?.accuracy) || 0));
  const durationMs = Math.round(performance.now() - startedAt);
  let out = { score, accuracy, best: score, isBest: false, levelBefore: session.level, levelAfter: session.level };
  showScreen(el('p', {}, 'Saving your score…'));
  if (!devMode) {
    try {
      out = nativeEngine
        ? callNative(session.puzzle ? 'puzzleFinish' : 'finishGame', session.sessionId, JSON.stringify({ score, accuracy, durationMs, stats: result?.stats || {} }))
        : await api(`/play/sessions/${session.sessionId}/finish`, { score, accuracy, durationMs, stats: result?.stats || {} });
    } catch (e) {
      console.error(e);
      out.error = 'Score could not be saved: ' + e.message;
    }
  }
  if (!nativeEngine) bridge?.onFinished?.(JSON.stringify({ gameId, ...out }));
  if (mod.unscored) calmResults(result || {}, out);
  else results(out);
}

function results(out) {
  const lvl = out.levelAfter > out.levelBefore ? 'Level up!' : out.levelAfter < out.levelBefore ? 'Level eased' : 'Level';
  if (out.levelAfter > out.levelBefore) sfx.levelUp();
  const msgs = out.accuracy >= 0.9 ? ['Bheja on fire! 🔥', 'Dimaag ki batti jal gayi!', 'Sharp as masala!']
    : out.accuracy >= 0.7 ? ['Nicely fried!', 'Good tadka!', 'Solid workout!'] : ['Warm-up done!', 'Practice makes paratha perfect.', 'Keep frying, it gets crispy!'];
  const nextBtn = out.nextGameId
    ? el('button', { class: 'bf-btn', onclick: () => { location.href = `/play.html?game=${out.nextGameId}${location.hash}`; } }, 'Next game')
    : el('button', { class: 'bf-btn', onclick: exit }, 'Done');
  showScreen(
    el('span', { class: 'chip' }, game.name),
    el('div', { class: 'result-score' }, out.score.toLocaleString()),
    el('h1', { style: { fontSize: '24px' } }, msgs[Math.floor(Math.random() * msgs.length)]),
    out.isBest ? el('span', { class: 'badge-best' }, '★ New personal best') : null,
    el('div', { class: 'result-grid' },
      el('div', {}, el('b', {}, Math.round(out.accuracy * 100) + '%'), el('small', {}, 'Accuracy')),
      el('div', {}, el('b', {}, (out.best ?? out.score).toLocaleString()), el('small', {}, 'Best')),
      el('div', {}, el('b', {}, out.levelAfter), el('small', {}, lvl))),
    out.puzzle ? puzzleBox(out.puzzle) : null,
    out.daily && !out.puzzle ? el('p', {}, `Today’s thali: ${out.daily.done} / ${out.daily.total} done`) : null,
    reviewNote(out.review),
    out.offline ? el('p', { style: { fontSize: '13px' } }, '📴 Saved on your phone. It syncs when you’re back online.') : null,
    out.error ? el('p', { style: { color: 'var(--bf-danger)' } }, out.error) : null,
    el('div', { class: 'btn-row' },
      el('button', { class: 'bf-btn secondary', onclick: () => location.reload() }, 'Play again'),
      nextBtn),
  );
}

function reviewNote(r) {
  if (!r || !(r.missed || r.cleared || r.mastered)) return null;
  const bits = [];
  if (r.missed) bits.push(`${r.missed} missed item${r.missed === 1 ? '' : 's'} will come back tomorrow`);
  if (r.cleared) bits.push(`${r.cleared} review item${r.cleared === 1 ? '' : 's'} cleared`);
  if (r.mastered) bits.push(`${r.mastered} mastered for good`);
  return el('p', { class: 'review-note' }, '🔁 ' + bits.join(' · ') + '.');
}

function puzzleBox(p) {
  const text = `Bheja Fry Daily Puzzle #${p.number} 🧩 ${game.name}: ${Number(p.score).toLocaleString()} pts, rank ${p.rank} of ${p.players}`;
  const shareBtn = el('button', { class: 'bf-btn secondary', style: { marginTop: '8px' }, onclick: async (e) => {
    try {
      if (bridge?.share) bridge.share(text);
      else if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); e.target.textContent = 'Copied!'; }
    } catch (_) { /* share cancelled */ }
  } }, 'Share result');
  return el('div', { class: 'puzzle-result' },
    el('small', {}, `Daily Puzzle #${p.number}`),
    el('b', {}, `Rank ${p.rank} of ${p.players}`),
    el('small', {}, p.players > 1 ? `You beat ${p.beat}% of players` : 'First on the board today!'),
    p.counted ? null : el('div', { class: 'review-note', style: { marginTop: '6px' } }, `Practice round. Your ranked score is ${Number(p.score).toLocaleString()}.`),
    el('div', {}, shareBtn));
}

function calmResults(result, out) {
  showScreen(
    el('span', { class: 'chip' }, game.name),
    el('div', { style: { fontSize: '64px', margin: '8px 0' } }, game.category === 'MOVE' ? '🙌' : '🌿'),
    el('h1', {}, result.title || 'Nicely done'),
    el('p', { style: { maxWidth: '420px' } }, result.summary || 'Small steps count. Come back whenever you need a moment.'),
    out.error ? el('p', { style: { color: 'var(--bf-danger)' } }, out.error) : null,
    el('div', { class: 'btn-row', style: { marginTop: '24px' } },
      el('button', { class: 'bf-btn secondary', onclick: () => location.reload() }, 'Again'),
      el('button', { class: 'bf-btn', onclick: exit }, 'Done')),
  );
}

boot();
startMonitoring();
