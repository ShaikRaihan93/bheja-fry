// Admin panel: Users · Stats · Analysis. Loaded only for admins (the API also enforces it).
import { api, getToken } from './api.js';
import { el, dropdown } from './game-kit.js';
import { lineChart } from './charts.js';

const CAT_LABEL = { FOCUS: 'Focus', MEMORY: 'Memory', MATH: 'Math', LANGUAGE: 'Language', EXECUTIVE: 'Executive', MIND: 'Mind Kitchen', MOVE: 'Brain Exercises' };
const METHOD = { password: '✉️ Email', google: 'G Google', phone: '📱 Phone' };
const fmt = (n) => (n == null ? '–' : Number(n).toLocaleString('en-IN'));

function ago(iso) {
  if (!iso) return '–';
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} d ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
const fullDate = (iso) => (iso ? new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : 'never');
const timeCell = (iso) => el('span', { title: fullDate(iso) }, ago(iso));

function kpi(label, value, sub, tone = '') {
  return el('div', { class: 'adm-kpi ' + tone }, el('small', {}, label), el('b', {}, value), sub ? el('span', {}, sub) : null);
}
function barList(rows, { max, color = 'var(--bf-primary)' } = {}) {
  const top = max ?? Math.max(1, ...rows.map((r) => r.value));
  return el('div', { class: 'adm-bars' }, rows.map((r) => el('div', { class: 'adm-bar-row' },
    el('span', { class: 'adm-bar-label' }, r.label),
    el('div', { class: 'adm-bar' }, el('i', { style: { width: `${(r.value / top) * 100}%`, background: r.color || color } })),
    el('span', { class: 'adm-bar-val' }, r.text ?? fmt(r.value)))));
}
function section(title, sub, ...kids) {
  return el('section', { class: 'card adm-card' }, el('div', { class: 'adm-card-head' }, el('h3', {}, title), sub ? el('p', { class: 'muted' }, sub) : null), ...kids);
}

// ---------------------------------------------------------------- Stats tab
async function statsTab(box) {
  const o = await api('/admin/overview');
  const methods = [['password', o.signInMethods.password], ['google', o.signInMethods.google], ['phone', o.signInMethods.phone]];
  box.replaceChildren(
    el('div', { class: 'adm-kpis' },
      kpi('Registered users', fmt(o.users.total), `+${fmt(o.users.newToday)} today · +${fmt(o.users.new7d)} this week`),
      kpi('Active today', fmt(o.active.dau), `${fmt(o.active.wau)} this week · ${fmt(o.active.mau)} this month`),
      kpi('Played today', fmt(o.active.playersToday), `${fmt(o.active.players7d)} players this week`),
      kpi('Premium', fmt(o.premium.count), `${o.premium.conversionPct}% of users`, 'gold'),
      kpi('Games played', fmt(o.plays.total), `${fmt(o.plays.today)} today · ${fmt(o.plays.last7d)} this week`),
      kpi('Plays per player', o.plays.perPlayer30d, 'last 30 days'),
      kpi('Onboarded', fmt(o.users.onboarded), o.users.total ? `${Math.round((o.users.onboarded / o.users.total) * 100)}% picked goals` : ''),
      kpi('ADHD Focus mode', fmt(o.adhdMode), o.users.total ? `${Math.round((o.adhdMode / o.users.total) * 100)}% of users` : '')),
    el('div', { class: 'adm-grid2' },
      section('Sign-in methods', 'Users can have more than one.',
        barList(methods.map(([k, v]) => ({ label: METHOD[k], value: v })), { max: Math.max(1, o.users.total) })),
      section('Training goals', 'What users chose to train.',
        barList(Object.entries(o.goals).map(([k, v]) => ({ label: CAT_LABEL[k], value: v, color: `var(--bf-${k.toLowerCase()})` })), { max: Math.max(1, o.users.onboarded) }))),
    el('p', { class: 'muted adm-foot' }, `Mind Kitchen journal entries: ${fmt(o.journalEntries)} · "Active" = opened the app; "played" = finished a game · Updated ${fullDate(o.generatedAt)}`),
  );
}

// ---------------------------------------------------------------- Users tab
async function usersTab(box) {
  const state = { q: '', sort: 'created', dir: 'desc', page: 0 };
  const search = el('input', { class: 'adm-search', type: 'search', placeholder: 'Search name, email or phone…', 'aria-label': 'Search users' });
  const sortDd = dropdown({
    ariaLabel: 'Sort users', value: 'created:desc', align: 'right',
    options: [
      { value: 'created:desc', label: 'Newest first', icon: '🆕' }, { value: 'lastLogin:desc', label: 'Last login', icon: '🔑' },
      { value: 'lastSeen:desc', label: 'Last active', icon: '⏱️' }, { value: 'plays:desc', label: 'Most games', icon: '🎮' },
      { value: 'name:asc', label: 'Name A–Z', icon: '🔤' }, { value: 'created:asc', label: 'Oldest first', icon: '📜' },
    ],
    onChange: (v) => { [state.sort, state.dir] = v.split(':'); state.page = 0; load(); },
  });
  const table = el('div', { class: 'adm-table-wrap' });
  const pager = el('div', { class: 'adm-pager' });
  const drawer = el('aside', { class: 'adm-drawer', hidden: true, 'aria-label': 'User details' });
  let timer = 0;
  search.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { state.q = search.value; state.page = 0; load(); }, 300); });

  async function load() {
    const params = new URLSearchParams({ q: state.q, sort: state.sort, dir: state.dir, page: state.page, size: 25 });
    const r = await api('/admin/users?' + params);
    table.replaceChildren(r.users.length ? el('table', { class: 'adm-table' },
      el('thead', {}, el('tr', {}, ['User', 'Signs in with', 'Joined', 'Last login', 'Last active', 'Games', 'Plan'].map((h) => el('th', {}, h)))),
      el('tbody', {}, r.users.map((u) => el('tr', { class: u.disabled ? 'is-disabled' : null, tabindex: '0', onclick: () => openUser(u.id), onkeydown: (e) => { if (e.key === 'Enter') openUser(u.id); } },
        el('td', {}, el('div', { class: 'adm-user' },
          el('span', { class: 'adm-avatar' }, (u.name || '?').charAt(0).toUpperCase()),
          el('div', {}, el('b', {}, u.name, u.admin ? el('span', { class: 'adm-tag' }, 'admin') : null, u.disabled ? el('span', { class: 'adm-tag off' }, 'disabled') : null), el('small', {}, u.email || u.phone || '–')))),
        el('td', {}, el('div', { class: 'adm-methods' }, u.authMethods.map((m) => el('span', { class: 'adm-pill' }, METHOD[m] || m)))),
        el('td', {}, timeCell(u.createdAt)), el('td', {}, timeCell(u.lastLoginAt)), el('td', {}, timeCell(u.lastSeenAt)),
        el('td', { class: 'num' }, fmt(u.plays)),
        el('td', {}, u.premium ? el('span', { class: 'adm-pill gold' }, '👑 Premium') : el('span', { class: 'adm-pill' }, 'Free'))))))
      : el('p', { class: 'muted', style: { padding: '24px' } }, 'No users match.'));
    const pages = Math.max(1, Math.ceil(r.total / r.size));
    pager.replaceChildren(
      el('span', { class: 'muted' }, `${fmt(r.total)} users · page ${r.page + 1} of ${pages}`),
      el('div', {},
        el('button', { class: 'btn small ghost', disabled: r.page === 0, onclick: () => { state.page--; load(); } }, '‹ Prev'),
        el('button', { class: 'btn small ghost', disabled: r.page + 1 >= pages, onclick: () => { state.page++; load(); } }, 'Next ›')));
  }

  async function openUser(id) {
    drawer.hidden = false;
    drawer.replaceChildren(el('p', { class: 'muted', style: { padding: '24px' } }, 'Loading…'));
    renderDrawer(await api(`/admin/users/${id}`));
  }

  function renderDrawer(d) {
    const u = d.user;
    drawer.replaceChildren(...[
      el('div', { class: 'adm-drawer-head' },
        el('div', { class: 'adm-user' }, el('span', { class: 'adm-avatar big' }, u.name.charAt(0).toUpperCase()),
          el('div', {}, el('h3', {}, u.name), el('small', {}, [u.email, u.phone].filter(Boolean).join(' · ')))),
        el('button', { class: 'wb-btn', 'aria-label': 'Close', onclick: () => { drawer.hidden = true; } }, '✕')),
      el('div', { class: 'adm-kpis small' },
        kpi('Bheja Score', fmt(d.summary.bhejaScore)), kpi('Streak', `🔥 ${d.summary.streak}`, `best ${d.summary.bestStreak}`),
        kpi('Games', fmt(d.summary.totalPlays)), kpi('Journal', fmt(d.summary.journalEntries))),
      el('dl', { class: 'adm-dl' },
        el('dt', {}, 'Joined'), el('dd', {}, fullDate(u.createdAt)),
        el('dt', {}, 'Last login'), el('dd', {}, fullDate(u.lastLoginAt)),
        el('dt', {}, 'Last active'), el('dd', {}, fullDate(u.lastSeenAt)),
        el('dt', {}, 'Signs in with'), el('dd', {}, (u.authMethods || []).map((m) => METHOD[m]).join(', ')),
        el('dt', {}, 'Plan'), el('dd', {}, u.premium ? `Premium until ${fullDate(u.premiumUntil)}` : 'Free'),
        el('dt', {}, 'Goals'), el('dd', {}, (u.goals || []).map((g) => CAT_LABEL[g]).join(', ') || '–'),
        el('dt', {}, 'ADHD mode'), el('dd', {}, u.adhdMode ? 'On' : 'Off'),
        u.disabled ? el('dt', {}, 'Status') : null, u.disabled ? el('dd', { class: 'adm-danger-text' }, 'Disabled' + (u.disabledReason ? ` · ${u.disabledReason}` : '')) : null),
      actionsBox(d),
      el('h4', {}, 'Games'),
      d.progress.length ? el('table', { class: 'adm-table compact' },
        el('thead', {}, el('tr', {}, ['Game', 'Level', 'Best', 'Plays'].map((h) => el('th', {}, h)))),
        el('tbody', {}, d.progress.map((p) => el('tr', {}, el('td', {}, p.name), el('td', { class: 'num' }, p.category === 'MIND' || p.category === 'MOVE' ? '–' : p.level), el('td', { class: 'num' }, fmt(p.best)), el('td', { class: 'num' }, p.plays)))))
        : el('p', { class: 'muted' }, 'No games yet.'),
      el('h4', {}, 'Recent plays'),
      d.recentPlays.length ? el('table', { class: 'adm-table compact' },
        el('thead', {}, el('tr', {}, ['When', 'Game', 'Score', 'Acc.'].map((h) => el('th', {}, h)))),
        el('tbody', {}, d.recentPlays.map((p) => el('tr', {}, el('td', {}, timeCell(p.finishedAt)), el('td', {}, p.name), el('td', { class: 'num' }, fmt(p.score)), el('td', { class: 'num' }, `${Math.round((p.accuracy || 0) * 100)}%`)))))
        : el('p', { class: 'muted' }, 'No plays yet.'),
      d.subscriptions.length ? el('div', {}, el('h4', {}, 'Subscriptions'), el('ul', { class: 'adm-subs' }, d.subscriptions.map((s) => el('li', {}, `${s.provider} · ${s.plan} · ${s.status} · until ${fullDate(s.currentPeriodEnd)}`)))) : null,
    ].filter(Boolean));
  }

  const exportBtn = el('button', { class: 'btn small ghost', onclick: async (e) => {
    const b = e.currentTarget; b.disabled = true;
    try { await downloadCsv(state.q); } catch (err) { alertBox(err.message); } finally { b.disabled = false; }
  } }, '⬇️ Export CSV');
  function actionsBox(d) {
    const u = d.user;
    const msg = el('p', { class: 'adm-msg', role: 'status' });
    const run = async (fn, okText) => {
      msg.className = 'adm-msg'; msg.textContent = 'Working…';
      try { renderDrawer(await fn()); load(); flash(okText); }
      catch (e) { msg.className = 'adm-msg err'; msg.textContent = e.message; }
    };
    const flash = (t) => { const m = drawer.querySelector('.adm-msg'); if (m) { m.className = 'adm-msg ok'; m.textContent = t; } };
    let days = 30;
    const daysDd = dropdown({ ariaLabel: 'Premium length', value: 30, options: [
      { value: 7, label: '7 days' }, { value: 30, label: '30 days' }, { value: 90, label: '90 days' }, { value: 365, label: '1 year' }],
      onChange: (v) => { days = v; } });
    const hasGrant = d.subscriptions.some((x) => x.provider === 'ADMIN' && x.status === 'ACTIVE');
    const reason = el('input', { class: 'adm-input', placeholder: 'Reason (optional, shown in the log)', maxlength: 200, 'aria-label': 'Reason for disabling' });
    const confirmRow = el('div', { class: 'adm-confirm', hidden: true },
      el('span', {}, `Disable ${u.name}? They are signed out everywhere at once.`),
      el('button', { class: 'btn small danger', onclick: () => run(() => api(`/admin/users/${u.id}/disabled`, { body: { disabled: true, reason: reason.value } }), 'Account disabled.') }, 'Yes, disable'),
      el('button', { class: 'btn small ghost', onclick: () => { confirmRow.hidden = true; } }, 'Cancel'));
    return el('div', { class: 'adm-actions' },
      el('h4', {}, 'Actions'),
      el('div', { class: 'adm-action-row' },
        el('div', {}, el('b', {}, '👑 Give Premium'), el('small', { class: 'muted' }, u.premium ? 'Adds to their current Premium.' : 'Free, no payment taken.')),
        daysDd.el,
        el('button', { class: 'btn small gold', onclick: () => run(() => api(`/admin/users/${u.id}/premium`, { body: { days } }), `Premium added: ${days} days.`) }, 'Grant')),
      hasGrant ? el('div', { class: 'adm-action-row' },
        el('div', {}, el('b', {}, 'Revoke granted Premium'), el('small', { class: 'muted' }, 'Ends admin grants only. Paid plans are not touched.')),
        el('button', { class: 'btn small ghost', onclick: () => run(() => api(`/admin/users/${u.id}/premium`, { method: 'DELETE' }), 'Granted Premium revoked.') }, 'Revoke')) : null,
      u.admin ? null : u.disabled
        ? el('div', { class: 'adm-action-row' },
          el('div', {}, el('b', {}, '✅ Enable account'), el('small', { class: 'muted' }, 'They can sign in again.')),
          el('button', { class: 'btn small', onclick: () => run(() => api(`/admin/users/${u.id}/disabled`, { body: { disabled: false } }), 'Account enabled.') }, 'Enable'))
        : el('div', { class: 'adm-action-col' },
          el('div', { class: 'adm-action-row' },
            el('div', {}, el('b', {}, '⛔ Disable account'), el('small', { class: 'muted' }, 'Blocks sign-in and ends their sessions. Data is kept.')),
            el('button', { class: 'btn small danger-ghost', onclick: () => { confirmRow.hidden = false; reason.focus(); } }, 'Disable')),
          reason, confirmRow),
      msg);
  }

  box.replaceChildren(el('div', { class: 'adm-toolbar' }, search, sortDd.el, exportBtn), el('div', { class: 'card adm-card flush' }, table, pager), drawer);
  await load();
}

// ---------------------------------------------------------------- Analysis tab
async function analysisTab(box) {
  let days = 30;
  const body = el('div', {});
  const range = dropdown({ ariaLabel: 'Date range', value: 30, align: 'right',
    options: [{ value: 7, label: 'Last 7 days' }, { value: 30, label: 'Last 30 days' }, { value: 90, label: 'Last 90 days' }],
    onChange: (v) => { days = v; load(); } });
  const width = () => Math.max(300, Math.min(520, (box.clientWidth || 1000) / 2 - 60));
  async function load() {
    body.replaceChildren(el('p', { class: 'muted' }, 'Crunching numbers…'));
    const a = await api(`/admin/analytics?days=${days}`);
    const total = (k) => a.series.reduce((s, d) => s + d[k], 0);
    const chart = (k) => lineChart(a.series.map((d) => ({ date: d.date, score: d[k] })), { width: width(), height: 170 });
    const topFunnel = Math.max(1, a.funnel[0].users);
    const maxHour = Math.max(1, ...a.playsByHour.map((h) => h.plays));
    body.replaceChildren(
      el('div', { class: 'adm-grid3' },
        section('New sign-ups', `${fmt(total('signups'))} in ${a.days} days`, chart('signups')),
        section('Daily players', 'People who finished at least one game', chart('players')),
        section('Games played', `${fmt(total('plays'))} in ${a.days} days`, chart('plays'))),
      el('div', { class: 'adm-grid2' },
        section('Funnel', 'Where people drop off, all time',
          el('div', { class: 'adm-funnel' }, a.funnel.map((f, i) => el('div', { class: 'adm-funnel-row' },
            el('div', { class: 'adm-funnel-bar', style: { width: `${Math.max(4, (f.users / topFunnel) * 100)}%` } }, el('b', {}, fmt(f.users))),
            el('span', {}, f.step, i ? el('small', {}, ` ${Math.round((f.users / topFunnel) * 100)}%`) : null))))),
        section('Retention', 'Did people come back exactly 1 and 7 days after signing up?',
          el('div', { class: 'adm-kpis small' },
            kpi('Day 1', a.retention.d1.pct == null ? '–' : `${a.retention.d1.pct}%`, `${a.retention.d1.retained} of ${a.retention.d1.eligible} users`),
            kpi('Day 7', a.retention.d7.pct == null ? '–' : `${a.retention.d7.pct}%`, `${a.retention.d7.retained} of ${a.retention.d7.eligible} users`)),
          el('h4', {}, 'When people play'),
          el('div', { class: 'adm-hours', role: 'img', 'aria-label': 'Games played by hour of day' }, a.playsByHour.map((h) =>
            el('div', { class: 'adm-hour', title: `${String(h.hour).padStart(2, '0')}:00 · ${h.plays} plays` },
              el('i', { style: { height: `${(h.plays / maxHour) * 100}%` } }), el('small', {}, h.hour % 6 === 0 ? `${h.hour}h` : '')))),
          el('p', { class: 'muted adm-foot' }, `Hours in ${a.zone}`))),
      section('Games', 'Popularity and how people do (all time)',
        el('div', { class: 'adm-table-wrap' }, el('table', { class: 'adm-table' },
          el('thead', {}, el('tr', {}, ['Game', 'Category', 'Plays', 'Players', 'Avg score', 'Avg accuracy', 'Avg level', 'Avg minutes'].map((h) => el('th', {}, h)))),
          el('tbody', {}, a.games.map((g) => el('tr', {},
            el('td', {}, g.name), el('td', {}, el('span', { class: 'cat-chip', dataset: { category: g.category } }, CAT_LABEL[g.category])),
            el('td', { class: 'num' }, el('div', { class: 'adm-inline-bar' }, el('i', { style: { width: `${(g.plays / Math.max(1, a.games[0].plays)) * 100}%` } }), fmt(g.plays))),
            el('td', { class: 'num' }, fmt(g.players)), el('td', { class: 'num' }, fmt(g.avgScore)),
            el('td', { class: 'num' }, g.avgAccuracy == null ? '–' : `${g.avgAccuracy}%`), el('td', { class: 'num' }, g.avgLevel ?? '–'),
            el('td', { class: 'num' }, g.avgMinutes ?? '–'))))))),
    );
  }
  box.replaceChildren(el('div', { class: 'adm-toolbar end' }, range.el), body);
  await load();
}

// ---------------------------------------------------------------- CSV + log
function alertBox(text) { const t = document.getElementById('toast'); if (t) { t.textContent = text; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 3000); } }

async function downloadCsv(q) {
  // the API needs the bearer token, so fetch it and save the blob (a plain link can't send headers)
  const res = await fetch('/api/admin/users.csv?' + new URLSearchParams({ q: q || '' }), { headers: { Authorization: 'Bearer ' + getToken() } });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || 'Export failed.');
  const blob = await res.blob();
  const name = (res.headers.get('Content-Disposition') || '').match(/filename="([^"]+)"/)?.[1] || 'bheja-fry-users.csv';
  const a = el('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

const ACTION = {
  GRANT_PREMIUM: ['👑', 'gave Premium to'], REVOKE_PREMIUM: ['↩️', 'revoked granted Premium for'],
  DISABLE_USER: ['⛔', 'disabled'], ENABLE_USER: ['✅', 'enabled'], EXPORT_USERS: ['⬇️', 'exported users'],
};
async function logTab(box) {
  let page = 0;
  const list = el('div', { class: 'card adm-card flush' });
  async function load() {
    const r = await api(`/admin/actions?page=${page}&size=50`);
    const pages = Math.max(1, Math.ceil(r.total / r.size));
    list.replaceChildren(
      r.actions.length ? el('ul', { class: 'adm-log' }, r.actions.map((a) => {
        const [ico, verb] = ACTION[a.action] || ['•', a.action];
        return el('li', {},
          el('span', { class: 'adm-log-ico', 'aria-hidden': 'true' }, ico),
          el('div', {}, el('div', {}, el('b', {}, a.adminName || 'Admin'), ` ${verb} `, a.targetName ? el('b', {}, a.targetName) : null),
            a.details ? el('small', { class: 'muted' }, a.details) : null),
          timeCell(a.createdAt));
      })) : el('p', { class: 'muted', style: { padding: '24px' } }, 'No admin actions yet.'),
      el('div', { class: 'adm-pager' },
        el('span', { class: 'muted' }, `${fmt(r.total)} actions · page ${r.page + 1} of ${pages}`),
        el('div', {},
          el('button', { class: 'btn small ghost', disabled: r.page === 0, onclick: () => { page--; load(); } }, '‹ Prev'),
          el('button', { class: 'btn small ghost', disabled: r.page + 1 >= pages, onclick: () => { page++; load(); } }, 'Next ›'))));
  }
  box.replaceChildren(el('p', { class: 'muted', style: { margin: '0 0 12px' } }, 'Every Premium grant, account change and export, newest first.'), list);
  await load();
}

export async function renderAdmin(root, tab, go) {
  const tabs = [['users', '👥 Users'], ['stats', '📊 Stats'], ['analysis', '📈 Analysis'], ['log', '📜 Log']];
  const current = tabs.some(([k]) => k === tab) ? tab : 'users';
  const box = el('div', { class: 'adm-body' }, el('p', { class: 'muted' }, 'Loading…'));
  root.replaceChildren(
    el('div', { class: 'section-head' }, el('div', {}, el('h1', {}, 'Admin'), el('p', { class: 'muted' }, 'Users, stats and analysis for Bheja Fry.'))),
    el('div', { class: 'adm-tabs', role: 'tablist' }, tabs.map(([k, label]) =>
      el('button', { class: 'chip-btn' + (k === current ? ' active' : ''), role: 'tab', 'aria-selected': String(k === current), onclick: () => go(`#/admin?tab=${k}`) }, label))),
    box);
  try {
    await ({ users: usersTab, stats: statsTab, analysis: analysisTab, log: logTab })[current](box);
  } catch (e) {
    box.replaceChildren(el('p', { class: 'form-error' }, e.code === 'ADMIN_ONLY' ? 'You need admin access to see this.' : e.message));
  }
}
