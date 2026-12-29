// Weekly report: Mon–Sun summary plus a shareable PNG card (canvas, no libraries).
import { api } from './api.js';
import { el, dropdown } from './game-kit.js';

const CAT = { FOCUS: 'Focus', MEMORY: 'Memory', MATH: 'Math', LANGUAGE: 'Language', EXECUTIVE: 'Executive', MIND: 'Mind Kitchen', MOVE: 'Brain Exercises' };
const DAY = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function range(w) {
  const f = new Date(w.from + 'T00:00:00'), t = new Date(w.to + 'T00:00:00');
  const o = { day: 'numeric', month: 'short' };
  return `${f.toLocaleDateString('en-IN', o)} – ${t.toLocaleDateString('en-IN', o)}`;
}
const signed = (n) => (n > 0 ? `+${n}` : String(n));
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// ---------------------------------------------------------------- share card
function cssVar(name, fallback) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function loadImage(src) {
  return new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
}

/** 1080×1350 portrait card (Instagram / WhatsApp friendly). Always light, brand colours. */
export async function drawCard(w, name) {
  await document.fonts?.ready;
  const W = 1080, H = 1350;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const saffron = '#FF9200', ink = '#2B1B2F', muted = '#6E5E72', cream = '#FFF6EA';
  const display = '"Baloo 2", system-ui, sans-serif', body = 'Inter, system-ui, sans-serif';

  // background
  const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#FFB347'); g.addColorStop(1, '#FF6B4A');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 0.12; ctx.fillStyle = '#fff';
  for (const [x, y, r] of [[930, 120, 220], [120, 1240, 260], [980, 1180, 120]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
  ctx.globalAlpha = 1;

  // header
  const logo = await loadImage('/brand/symbol.png');
  if (logo) ctx.drawImage(logo, 72, 64, 96, 96);
  ctx.fillStyle = '#fff'; ctx.font = `800 52px ${display}`; ctx.fillText('Bheja Fry', 186, 118);
  ctx.font = `600 30px ${body}`; ctx.fillText(`Weekly report · ${range(w)}`, 188, 158);

  // white panel
  roundRect(ctx, 56, 210, W - 112, H - 300, 48); ctx.fillStyle = cream; ctx.fill();
  let y = 300;
  ctx.fillStyle = ink; ctx.font = `800 56px ${display}`;
  ctx.fillText(`${name || 'My'}${name ? "'s" : ''} week`, 104, y);
  ctx.font = `500 30px ${body}`; ctx.fillStyle = muted;
  wrap(ctx, w.headline, 104, y + 52, W - 208, 40);

  // big numbers
  y = 470;
  const tiles = [
    [String(w.minutes), 'minutes trained'],
    [`${w.daysTrained}/7`, 'days trained'],
    [String(w.plays), plural(w.plays, 'game', 'games').replace(/^\d+ /, '') + ' played'],
  ];
  const tw = (W - 208 - 40) / 3;
  tiles.forEach(([big, small], i) => {
    const x = 104 + i * (tw + 20);
    roundRect(ctx, x, y, tw, 170, 28); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.fillStyle = saffron; ctx.font = `800 72px ${display}`; ctx.textAlign = 'center';
    ctx.fillText(big, x + tw / 2, y + 96);
    ctx.fillStyle = muted; ctx.font = `600 26px ${body}`; ctx.fillText(small, x + tw / 2, y + 140);
    ctx.textAlign = 'left';
  });

  // week dots
  y = 700;
  const dw = (W - 208) / 7;
  w.days.forEach((d, i) => {
    const cx = 104 + dw * i + dw / 2;
    ctx.beginPath(); ctx.arc(cx, y, 34, 0, Math.PI * 2);
    ctx.fillStyle = d.plays ? saffron : d.frozen ? '#D6ECFA' : '#EADFD3'; ctx.fill();
    ctx.fillStyle = d.plays ? '#fff' : muted; ctx.font = `800 28px ${display}`; ctx.textAlign = 'center';
    ctx.fillText(d.plays ? '✓' : d.frozen ? '❄' : DAY[i], cx, y + 10); ctx.textAlign = 'left';
  });

  // facts list
  y = 820;
  const facts = [];
  facts.push(['🧠', 'Bheja Score', `${w.bhejaScore.after}${w.bhejaScore.change ? ` (${signed(w.bhejaScore.change)})` : ''} · ${w.bhejaScore.tier}`]);
  if (w.topSkill) facts.push(['📈', 'Most improved', `${w.topSkill.label} ${signed(w.topSkill.change)}`]);
  if (w.bestGame) facts.push(['🏆', 'Best game', `${w.bestGame.name} · ${w.bestGame.score.toLocaleString('en-IN')}`]);
  if (w.newBests) facts.push(['⭐', 'Personal bests', plural(w.newBests, 'new best', 'new bests')]);
  if (w.streak) facts.push(['🔥', 'Streak', plural(w.streak, 'day', 'days')]);
  facts.slice(0, 5).forEach(([ico, label, val], i) => {
    const fy = y + i * 72;
    ctx.font = `40px ${body}`; ctx.fillText(ico, 104, fy + 14);
    ctx.fillStyle = muted; ctx.font = `600 28px ${body}`; ctx.fillText(label, 168, fy + 10);
    ctx.fillStyle = ink; ctx.font = `800 34px ${display}`; ctx.textAlign = 'right'; ctx.fillText(val, W - 104, fy + 12); ctx.textAlign = 'left';
  });

  // footer
  ctx.fillStyle = '#fff'; ctx.font = `700 30px ${body}`; ctx.textAlign = 'center';
  ctx.fillText('Train your bheja daily · Bheja Fry', W / 2, H - 40); ctx.textAlign = 'left';
  return c;
}
function wrap(ctx, text, x, y, maxW, lh) {
  let line = '';
  for (const word of (text || '').split(' ')) {
    const t = line ? line + ' ' + word : word;
    if (ctx.measureText(t).width > maxW && line) { ctx.fillText(line, x, y); line = word; y += lh; } else line = t;
  }
  if (line) ctx.fillText(line, x, y);
}

async function shareCard(w, name, toast) {
  const canvas = await drawCard(w, name);
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
  const fileName = `bheja-fry-week-${w.from}.png`;
  const file = new File([blob], fileName, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'My Bheja Fry week', text: w.headline }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = el('a', { href: URL.createObjectURL(blob), download: fileName });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast?.('Card saved to your downloads.');
}

// ---------------------------------------------------------------- page
export async function renderWeekly(root, { weeksAgo = 0, name, toast, go } = {}) {
  const body = el('div', {}, el('p', { class: 'muted' }, 'Plating your week…'));
  const today = new Date();
  const isSunday = today.getDay() === 0;
  const opts = [
    ...(isSunday ? [] : [{ value: -1, label: 'This week so far', icon: '⏳' }]),
    { value: 0, label: isSunday ? 'This week' : 'Last week', icon: '📊' },
    { value: 1, label: isSunday ? 'Last week' : '2 weeks ago' },
    { value: 2, label: isSunday ? '2 weeks ago' : '3 weeks ago' },
    { value: 3, label: isSunday ? '3 weeks ago' : '4 weeks ago' },
  ];
  const pick = dropdown({ ariaLabel: 'Which week', value: opts.some((o) => o.value === weeksAgo) ? weeksAgo : 0, align: 'right', options: opts,
    onChange: (v) => go(`#/weekly?w=${v}`) });
  root.replaceChildren(
    el('div', { class: 'section-head' },
      el('div', {}, el('h1', {}, 'Weekly report'), el('p', { class: 'muted' }, 'Your Monday-to-Sunday summary, fresh every Sunday.')),
      pick.el),
    body);

  const w = await api(`/stats/weekly?weeksAgo=${weeksAgo}`);
  const maxDay = Math.max(1, ...w.days.map((d) => d.plays));
  const minutesDelta = w.minutes - w.prevMinutes;
  body.replaceChildren(
    el('div', { class: 'card wk-hero' },
      el('div', {},
        el('small', { class: 'wk-range' }, range(w) + (w.inProgress ? ' · in progress' : '')),
        el('h2', {}, w.headline),
        el('div', { class: 'wk-days', role: 'img', 'aria-label': `Trained ${w.daysTrained} of 7 days` },
          w.days.map((d, i) => el('div', { class: 'wk-day' + (d.plays ? ' on' : '') + (d.frozen ? ' frozen' : ''), title: d.frozen ? `${d.date}: missed, streak freeze kept your streak` : `${d.date}: ${d.plays} games` },
            d.frozen ? el('span', { class: 'wk-ice', 'aria-hidden': 'true' }, '❄️') : null,
            el('i', { style: { height: `${d.plays ? 30 + (d.plays / maxDay) * 70 : 8}%` } }), el('small', {}, DAY[i]))))),
      el('div', { class: 'wk-actions' },
        el('button', { class: 'btn', onclick: (e) => { const b = e.currentTarget; b.disabled = true; shareCard(w, name, toast).finally(() => { b.disabled = false; }); } }, '📤 Share card'),
        el('button', { class: 'btn ghost', onclick: async () => {
          const c = await drawCard(w, name);
          const img = el('img', { src: c.toDataURL('image/png'), alt: 'Weekly report card', class: 'wk-preview-img' });
          preview.replaceChildren(img); preview.hidden = false;
        } }, 'Preview'))),
    el('div', { class: 'kpis', style: { marginTop: '16px' } },
      el('div', { class: 'kpi' }, el('b', {}, w.minutes), el('small', {}, `minutes trained${w.prevMinutes || w.minutes ? ` · ${signed(minutesDelta)} vs week before` : ''}`)),
      el('div', { class: 'kpi' }, el('b', {}, `${w.daysTrained}/7`), el('small', {}, 'days trained')),
      el('div', { class: 'kpi' }, el('b', {}, w.plays), el('small', {}, 'games played')),
      el('div', { class: 'kpi' }, el('b', {}, `${w.bhejaScore.after}`), el('small', {}, `Bheja Score${w.bhejaScore.change ? ` · ${signed(w.bhejaScore.change)}` : ''}`))),
    el('div', { class: 'stats-top section', style: { marginTop: '16px' } },
      el('div', { class: 'card' },
        el('h3', { style: { marginBottom: '12px' } }, 'Skill changes'),
        el('div', { class: 'wk-skills' }, w.skills.map((s) => el('div', { class: 'wk-skill' },
          el('span', {}, s.label),
          el('div', { class: 'bar' }, el('i', { style: { width: `${s.after / 10}%` } })),
          el('b', { class: s.isNew ? 'new' : s.change > 0 ? 'up' : s.change < 0 ? 'down' : '' }, s.isNew ? 'new' : s.after ? (s.change ? signed(s.change) : '=') : '–'))))),
      el('div', { class: 'card' },
        el('h3', { style: { marginBottom: '12px' } }, 'Highlights'),
        el('ul', { class: 'wk-list' },
          w.bestGame ? el('li', {}, '🏆 ', el('b', {}, 'Best game: '), `${w.bestGame.name}, ${w.bestGame.score.toLocaleString('en-IN')} points at level ${w.bestGame.level}`) : null,
          w.topSkill ? el('li', {}, '📈 ', el('b', {}, 'Most improved: '), `${w.topSkill.label} (${signed(w.topSkill.change)})`) : null,
          w.newSkills ? el('li', {}, '🌱 ', el('b', {}, 'New skills trained: '), w.skills.filter((s) => s.isNew).map((s) => s.label).join(', ')) : null,
          w.days.some((d) => d.frozen) ? el('li', {}, '❄️ ', el('b', {}, 'Streak freeze: '), 'one missed day was forgiven') : null,
          w.newBests ? el('li', {}, '⭐ ', el('b', {}, 'Personal bests: '), plural(w.newBests, 'new best', 'new bests')) : null,
          w.categories.length ? el('li', {}, '🍽️ ', el('b', {}, 'Most played: '), `${CAT[w.categories[0].category] || w.categories[0].category} (${plural(w.categories[0].plays, 'game', 'games')})`) : null,
          el('li', {}, '🔥 ', el('b', {}, 'Streak: '), plural(w.streak, 'day', 'days'), w.bestStreak > w.streak ? ` (best ${w.bestStreak})` : ''),
          !w.plays ? el('li', { class: 'muted' }, 'No games this week yet. Three quick ones today?') : null))),
  );
  const preview = el('div', { class: 'card wk-preview', hidden: true });
  body.append(preview);
}
