// Offline play for the iPhone app (docs/OFFLINE.md). In a normal browser every call simply goes to the server.
//
// In the app: games start and finish on the phone, finished games and journal entries wait in an outbox,
// and everything a screen needs is kept in localStorage. Whenever the server answers, the outbox is sent
// first and then the copies are refreshed, so the server stays the source of truth.
export const ON = !!window.BhejaApp;

const DAYS = 7, WAIT_MS = 3000, SYNC_EVERY = 10 * 60e3, PROBE_EVERY = 5000, DAY_ZONE = 'Asia/Kolkata';   // same day zone as the server
const JOURNALS = ['thought-record', 'grounding-54321', 'focus-sprint'];
const WEEKLY = '/stats/weekly?weeksAgo=0';
const EMPTY = { user: null, games: [], picks: {}, played: {}, copies: {}, journal: {}, outbox: [], journalOutbox: [], lastSync: 0, rejected: 0 };

// ---------- storage: one record per account ----------
const token = () => { try { return sessionStorage.getItem('bf_token') || localStorage.getItem('bf_token'); } catch (_) { return null; } };
function keyFor(t) {
  try { return 'bf_offline_' + JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub; } catch (_) { return null; }
}
function load(key) { try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(key) || '{}') }; } catch (_) { return { ...EMPTY }; } }
/** Always re-reads first, so a game finished while a sync is running is never lost. */
function update(key, fn) {
  const d = load(key);
  fn(d);
  localStorage.setItem(key, JSON.stringify(d));
  return d;
}

// ---------- small helpers ----------
const day = (offset = 0) => new Intl.DateTimeFormat('en-CA', { timeZone: DAY_ZONE }).format(Date.now() + offset * 864e5);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const reply = (data, status = 200) => ({ ok: status < 300, status, data });
const offline = (message = 'You’re offline. This needs a connection to Bheja Fry.') => reply({ error: 'OFFLINE', message }, 503);
function uuid() {   // crypto.randomUUID only exists on https pages
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  return [...b].map((x, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + x.toString(16).padStart(2, '0')).join('');
}

// ---------- network ----------
let down = false;
try { down = ON && sessionStorage.getItem('bf_down') === '1'; } catch (_) { /* ignore */ }
export const isDown = () => down;
function setDown(v) {
  if (down === v) return;
  down = v;
  try { sessionStorage.setItem('bf_down', v ? '1' : '0'); } catch (_) { /* ignore */ }
  window.dispatchEvent(new CustomEvent('bf:net', { detail: { down } }));
}
/** One server call. Returns null when the server can't be reached. */
async function net(path, { method, body, token: t } = {}, wait = 12000) {
  if (navigator.onLine === false) { setDown(true); return null; }
  const abort = new AbortController(), timer = setTimeout(() => abort.abort(), wait);
  try {
    const res = await fetch('/api' + path, {
      method: method || (body === undefined ? 'GET' : 'POST'), signal: abort.signal,
      headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: 'Bearer ' + t } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = res.status === 204 ? null : await res.json();
    if (res.status === 503 && data?.error === 'OFFLINE') throw new Error('offline');   // answered by the app itself
    setDown(false);
    return { ok: res.ok, status: res.status, data };
  } catch (_) {
    setDown(true);
    return null;
  } finally { clearTimeout(timer); }
}
/** Try the server straight away again ("Try again", back in the app, network change). */
export function retry() { setDown(false); }
let lastProbe = 0;
async function probe(force = false) {
  const t = token();
  if (!ON || !t || (!force && Date.now() - lastProbe < PROBE_EVERY)) return;
  lastProbe = Date.now();
  if (await net('/me', { token: t }, WAIT_MS)) await sync();
}

// ---------- what the screens see ----------
const premium = (u) => !!u?.premium && (!u.premiumUntil || new Date(u.premiumUntil) > new Date());
const alwaysFree = (g) => g.category === 'MIND' || g.category === 'MOVE';
const unlocked = (d, g) => alwaysFree(g) || premium(d.user) || (d.picks[day()] || []).includes(g.id);
function gamesView(d) {
  const picks = d.picks[day()] || [], played = d.played[day()] || [];
  return d.games.map((g) => ({ ...g, unlocked: unlocked(d, g), todayPick: picks.includes(g.id), playedToday: played.includes(g.id) }));
}
function dailyView(d) {
  const picks = d.picks[day()], games = gamesView(d);
  const mine = (picks || []).map((id) => games.find((g) => g.id === id)).filter(Boolean);
  return { date: day(), games: mine, done: mine.filter((g) => g.playedToday).length, total: picks ? mine.length : 3, streak: d.user?.streak || 0, needsConnection: !picks };
}
function userView(d) {
  const fresh = d.userDay === day();   // yesterday's "at risk today" says nothing about today
  return { ...d.user, premium: premium(d.user), streakFreeze: { ...d.user.streakFreeze, atRisk: fresh && !!d.user.streakFreeze?.atRisk } };
}
function journalView(d, kind) {
  const queued = d.journalOutbox.filter((q) => q.kind === kind).map(({ clientId, ...q }) => ({ id: clientId, ...q }));
  return [...queued, ...(d.journal[kind] || [])].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}
function view(d, path) {
  if (path === '/me') return d.user && userView(d);
  if (path === '/games') return d.games.length ? gamesView(d) : null;
  if (path === '/daily') return d.games.length ? dailyView(d) : null;
  const kind = path.startsWith('/journal?kind=') && decodeURIComponent(path.slice(14));
  if (kind) return journalView(d, kind);
  return d.copies[path] || null;
}
const KEPT = ['/me', '/games', '/daily', '/stats', '/review', '/billing/config', WEEKLY];
const isKept = (path) => KEPT.includes(path) || path.startsWith('/journal?kind=');

/** Stores a server answer. Games still waiting in the outbox keep the level and best reached on the phone. */
function store(d, path, data) {
  const mark = (date, ids) => { d.played[date] = [...new Set([...(d.played[date] || []), ...ids])]; };
  if (path === '/me') { d.user = data; d.userDay = day(); }
  else if (path === '/games') {
    const waiting = new Set(d.outbox.map((p) => p.gameId));
    d.games = data.map((g) => {
      const mine = waiting.has(g.id) && d.games.find((x) => x.id === g.id);
      return mine ? { ...g, level: mine.level, best: Math.max(mine.best || 0, g.best || 0) || null } : g;
    });
    mark(day(), data.filter((g) => g.playedToday).map((g) => g.id));
  } else if (path === '/daily') {
    d.picks[data.date] = data.games.map((g) => g.id);
    mark(data.date, data.games.filter((g) => g.playedToday).map((g) => g.id));
  } else if (path.startsWith('/daily/upcoming')) data.forEach((x) => { d.picks[x.date] = x.gameIds; });
  else if (path.startsWith('/journal?kind=')) d.journal[decodeURIComponent(path.slice(14))] = data;
  else {
    d.copies[path] = data;
    if (path === '/review') d.outbox.forEach((p) => dropReviewed(d, p));
  }
  const oldest = day(-15);
  for (const m of [d.picks, d.played]) for (const k of Object.keys(m)) if (k < oldest) delete m[k];
}

// ---------- playing on the phone ----------
const sessions = new Map();
async function start(key, gameId, t) {
  let d = load(key);
  if (!d.games.length || !d.picks[day()]) { await sync(true); d = load(key); }
  const g = d.games.find((x) => x.id === gameId);
  if (!g) return d.games.length ? reply({ message: 'Unknown game.' }, 404) : offline('Connect to Bheja Fry once to download your games.');
  if (!unlocked(d, g)) {
    return reply({ error: 'LOCKED', message: d.picks[day()] ? `${g.name} isn't on today's thali. Go Premium to play every game, every day.`
      : 'Connect to Bheja Fry once to get today’s games.' }, 403);
  }
  const s = { sessionId: uuid(), level: g.level || 1, seed: crypto.getRandomValues(new Uint32Array(1))[0] >>> 1, gameId, key };
  sessions.set(s.sessionId, s);
  return reply({ sessionId: s.sessionId, level: s.level, seed: s.seed, review: (d.copies['/review']?.games?.[gameId]?.due || []).slice(0, 6),
    game: { id: g.id, name: g.name, category: g.category, description: g.description, unscored: g.unscored } });
}
/** key -> right or wrong; any miss in the game counts as a miss. */
function answersOf(play) {
  const out = {};
  for (const a of Array.isArray(play.stats?.review) ? play.stats.review : []) {
    if (typeof a?.k === 'string' && typeof a.ok === 'boolean') out[a.k] = (out[a.k] ?? true) && a.ok;
  }
  return out;
}
function dropReviewed(d, play) {
  const g = d.copies['/review']?.games?.[play.gameId], answers = answersOf(play);
  if (!g) return;
  const before = g.dueCount;
  g.due = g.due.filter((k) => !(k in answers));
  g.dueCount = g.due.length;
  d.copies['/review'].totalDue += g.dueCount - before;
}
export const levelAfter = (level, accuracy) => (accuracy >= 0.85 ? Math.min(10, level + 1) : accuracy < 0.6 ? Math.max(1, level - 1) : level);

async function finish(s, body) {
  sessions.delete(s.sessionId);
  const accuracy = Math.min(1, Math.max(0, Number(body.accuracy) || 0));
  const play = { id: s.sessionId, gameId: s.gameId, level: s.level, seed: s.seed, score: Math.max(0, Math.round(Number(body.score) || 0)),
    accuracy, durationMs: body.durationMs || 0, finishedAt: new Date().toISOString(), stats: body.stats || {} };
  let out;
  update(s.key, (d) => {
    const g = d.games.find((x) => x.id === s.gameId) || {}, best = g.best || 0;
    const due = d.copies['/review']?.games?.[s.gameId]?.due || [], answers = Object.entries(answersOf(play));
    const review = answers.length ? { missed: answers.filter(([, ok]) => !ok).length, cleared: answers.filter(([k, ok]) => ok && due.includes(k)).length, mastered: 0 } : null;
    d.outbox.push(play);
    dropReviewed(d, play);
    if (!g.unscored) { g.level = levelAfter(s.level, accuracy); g.best = Math.max(best, play.score); }
    d.played[day()] = [...new Set([...(d.played[day()] || []), s.gameId])];
    const today = dailyView(d);
    out = { review, score: play.score, accuracy, best: g.best || 0, isBest: !g.unscored && play.score > best, levelBefore: s.level, levelAfter: g.unscored ? s.level : g.level,
      bhejaScore: d.user?.bhejaScore || 0, daily: { done: today.done, total: today.total }, nextGameId: today.games.find((x) => !x.playedToday)?.id || null };
  });
  if (!down) await Promise.race([push(), sleep(WAIT_MS)]);
  out.offline = load(s.key).outbox.some((p) => p.id === play.id);
  return reply(out);
}

// ---------- sync ----------
let pushing = null, syncing = null;
/** Sends finished games and journal entries. True when nothing is left waiting. */
function push() { return pushing || (pushing = doPush().catch(() => false).finally(() => { pushing = null; })); }
async function doPush() {
  const t = token(), key = keyFor(t);
  if (!key) return false;
  for (let batch; (batch = load(key).outbox.slice(0, 100)).length;) {
    const r = await net('/sync/plays', { body: { plays: batch }, token: t });
    if (!r?.ok) return false;
    const done = new Map(r.data.results.map((x) => [x.id, x.status]));
    if (!batch.some((p) => done.has(p.id))) return false;
    update(key, (d) => {
      d.outbox = d.outbox.filter((p) => !done.has(p.id));   // applied, already there, or never acceptable
      d.rejected += batch.filter((p) => done.get(p.id) === 'REJECTED').length;
    });
  }
  for (const { clientId, kind, data } of load(key).journalOutbox) {
    const r = await net('/journal', { body: { kind, data, clientId }, token: t });
    if (!r || r.status === 401 || r.status >= 500) return false;
    update(key, (d) => {
      d.journalOutbox = d.journalOutbox.filter((q) => q.clientId !== clientId);
      if (r.ok) d.journal[kind] = [r.data, ...(d.journal[kind] || [])];
    });
  }
  return true;
}
/** Sends what's waiting, then downloads everything needed for the next days. */
export function sync(force = false) {
  const t = token(), key = keyFor(t);
  if (!ON || !key) return Promise.resolve(false);
  if (!force && Date.now() - load(key).lastSync < SYNC_EVERY && !load(key).outbox.length) return Promise.resolve(true);
  return syncing || (syncing = (async () => {
    if (!(await push())) return false;
    const paths = ['/me', '/games', '/daily', `/daily/upcoming?days=${DAYS}`, '/stats', '/review', '/billing/config', WEEKLY, ...JOURNALS.map((k) => '/journal?kind=' + k)];
    const all = await Promise.all(paths.map((p) => net(p, { token: t })));
    if (token() !== t || !all.every((r) => r?.ok)) return false;   // signed out meanwhile, or something failed
    update(key, (d) => { paths.forEach((p, i) => store(d, p, all[i].data)); d.lastSync = Date.now(); });
    window.dispatchEvent(new Event('bf:synced'));
    return true;
  })().catch(() => false).finally(() => { syncing = null; }));
}
/** Log out: personal copies go, unsent scores stay until the same account signs in again. */
export function forget() {
  const key = ON && keyFor(token());
  if (!key) return;
  const { outbox, journalOutbox } = load(key);
  if (outbox.length || journalOutbox.length) localStorage.setItem(key, JSON.stringify({ outbox, journalOutbox }));
  else localStorage.removeItem(key);
}
/** For the Profile page: how far ahead games are downloaded, and what is waiting to be sent. */
export function status() {
  const d = load(keyFor(token()));
  let until = null;
  for (let i = 0; d.picks[day(i)]; i++) until = day(i);
  return { until, lastSync: d.lastSync, waiting: d.outbox.length + d.journalOutbox.length };
}
/** Games the server turned down since the last call. */
export function takeRejected() {
  const key = ON && keyFor(token());
  const n = key ? load(key).rejected : 0;
  if (n) update(key, (d) => { d.rejected = 0; });
  return n;
}

// ---------- the one way in, used by api.js and play.js ----------
/** Returns { ok, status, data }. Throws only in a normal browser without a network, like fetch does. */
export async function send(path, { method, body, token: t } = {}) {
  if (!ON) {
    const res = await fetch('/api' + path, {
      method: method || (body === undefined ? 'GET' : 'POST'),
      headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: 'Bearer ' + t } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { ok: res.ok, status: res.status, data: res.status === 204 ? null : await res.json().catch(() => ({})) };
  }
  const key = keyFor(t);
  const isGet = body === undefined && (!method || method === 'GET');
  if (key && !isGet) {
    const begin = path.match(/^\/play\/([\w-]+)\/start$/);
    if (begin && !body.puzzle) return start(key, begin[1], t);
    const end = path.match(/^\/play\/sessions\/([\w-]+)\/finish$/);
    if (end && sessions.has(end[1])) return finish(sessions.get(end[1]), body);
    if (path === '/journal') {
      const q = { clientId: uuid(), kind: body.kind, data: body.data, createdAt: new Date().toISOString() };
      update(key, (d) => { d.journalOutbox.push(q); });
      if (!down) push();
      return reply({ id: q.clientId, kind: q.kind, data: q.data, createdAt: q.createdAt });
    }
  }
  if (!key || !isGet) {
    const r = await net(path, { method, body, token: t });
    if (key && r?.ok && (path.startsWith('/me') || path.startsWith('/billing/dev/'))) {
      if (r.data?.name) update(key, (d) => store(d, '/me', r.data));
      if (path === '/me/goals') sync(true);   // the coming days follow the new goals
    }
    return r || offline();
  }
  const kept = isKept(path), copy = () => { const v = kept && view(load(key), path); return v ? reply(v) : offline(); };
  if (down) { probe(); return copy(); }
  if (load(key).outbox.length) await Promise.race([push(), sleep(WAIT_MS)]);
  if (down) return copy();
  const r = await net(path, { token: t }, kept && view(load(key), path) ? WAIT_MS : 12000);
  if (!r || (r.status >= 500 && kept)) return copy();
  if (!r.ok || !kept) return r;
  const d = update(key, (x) => store(x, path, r.data));
  sync();
  return reply(view(d, path));
}

if (ON) {
  const back = () => { if (!document.hidden) probe(true); };
  window.addEventListener('online', back);
  document.addEventListener('visibilitychange', back);
  setInterval(() => { if (down && !document.hidden) probe(); }, 15000);
}
