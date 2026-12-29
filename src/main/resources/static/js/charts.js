// Small SVG charts drawn with token colours so they work in light and dark mode.
const NS = 'http://www.w3.org/2000/svg';
function svg(tag, attrs = {}, ...kids) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  kids.flat().forEach((k) => k && n.append(k));
  return n;
}

/** Progress ring. value/max, label in the middle. */
export function ring(value, max, { size = 120, stroke = 12, color = 'var(--bf-primary-ink)', label = '', sub = '' } = {}) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, frac = Math.max(0, Math.min(1, max ? value / max : 0));
  const root = svg('svg', { viewBox: `0 0 ${size} ${size}`, width: size, height: size, class: 'ring', role: 'img', 'aria-label': `${label} ${sub}` });
  root.append(svg('circle', { cx: size / 2, cy: size / 2, r, fill: 'none', stroke: 'var(--bf-surface-2)', 'stroke-width': stroke }));
  if (frac > 0) {
    root.append(svg('circle', { cx: size / 2, cy: size / 2, r, fill: 'none', stroke: color, 'stroke-width': stroke, 'stroke-linecap': 'round',
      'stroke-dasharray': `${c * frac} ${c}`, transform: `rotate(-90 ${size / 2} ${size / 2})`, class: 'ring-arc' }));
  }
  const t = svg('text', { x: '50%', y: sub ? '47%' : '53%', 'text-anchor': 'middle', 'dominant-baseline': 'middle', class: 'ring-label' });
  t.textContent = label;
  root.append(t);
  if (sub) {
    const s = svg('text', { x: '50%', y: '68%', 'text-anchor': 'middle', class: 'ring-sub' });
    s.textContent = sub;
    root.append(s);
  }
  return root;
}

/** Radar ("Bheja Map"): items = [{ label, score (0–1000) }] */
export function radar(items, { size = 320 } = {}) {
  const cx = size / 2, cy = size / 2, R = size / 2 - 70, n = items.length;
  const pt = (i, f) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return [cx + Math.cos(a) * R * f, cy + Math.sin(a) * R * f];
  };
  const root = svg('svg', { viewBox: `-20 0 ${size + 40} ${size}`, class: 'radar', role: 'img', 'aria-label': 'Skill radar' });
  [0.25, 0.5, 0.75, 1].forEach((f) => {
    root.append(svg('polygon', { points: items.map((_, i) => pt(i, f).join(',')).join(' '), fill: 'none', stroke: 'var(--bf-border)', 'stroke-width': 1 }));
  });
  items.forEach((_, i) => { const [x, y] = pt(i, 1); root.append(svg('line', { x1: cx, y1: cy, x2: x, y2: y, stroke: 'var(--bf-border)' })); });
  const poly = items.map((it, i) => pt(i, Math.max(0.03, it.score / 1000)).join(',')).join(' ');
  root.append(svg('polygon', { points: poly, fill: 'color-mix(in srgb, var(--bf-primary-ink) 28%, transparent)', stroke: 'var(--bf-primary-ink)', 'stroke-width': 2.5, 'stroke-linejoin': 'round', class: 'radar-shape' }));
  items.forEach((it, i) => {
    const [x, y] = pt(i, Math.max(0.03, it.score / 1000));
    root.append(svg('circle', { cx: x, cy: y, r: 4, fill: 'var(--bf-primary-ink)' }));
    const [lx, ly] = pt(i, 1.2);
    const anchor = Math.abs(lx - cx) < 8 ? 'middle' : lx > cx ? 'start' : 'end';
    // wrap at about 11 letters so long labels stay inside the chart on phones
    const lines = it.label.split(' ').reduce((a, w) => { if (a.length && (a[a.length - 1] + ' ' + w).length <= 11) a[a.length - 1] += ' ' + w; else a.push(w); return a; }, []);
    const t = svg('text', { x: lx, y: ly - (lines.length - 1) * 7, 'text-anchor': anchor, class: 'radar-label' });
    lines.forEach((ln, j) => { const ts = svg('tspan', { x: lx, dy: j ? 14 : 0 }); ts.textContent = ln; t.append(ts); });
    const v = svg('tspan', { x: lx, dy: 15, class: 'radar-value' }); v.textContent = it.score; t.append(v);
    root.append(t);
  });
  return root;
}

/** Line chart for [{ date, score }] */
export function lineChart(points, { width = 640, height = 200 } = {}) {
  const pad = { l: 36, r: 12, t: 12, b: 26 };
  const W = width - pad.l - pad.r, H = height - pad.t - pad.b;
  const max = Math.max(200, ...points.map((p) => p.score));
  const top = Math.ceil(max / 200) * 200;
  const x = (i) => pad.l + (points.length < 2 ? W / 2 : (i * W) / (points.length - 1));
  const y = (v) => pad.t + H - (v / top) * H;
  const root = svg('svg', { viewBox: `0 0 ${width} ${height}`, class: 'line-chart', role: 'img', 'aria-label': 'Bheja Score over 30 days' });
  for (let v = 0; v <= top; v += top / 4) {
    root.append(svg('line', { x1: pad.l, x2: width - pad.r, y1: y(v), y2: y(v), stroke: 'var(--bf-border)', 'stroke-dasharray': v ? '3 4' : '' }));
    const t = svg('text', { x: pad.l - 6, y: y(v) + 4, 'text-anchor': 'end', class: 'axis' }); t.textContent = Math.round(v); root.append(t);
  }
  [0, Math.floor(points.length / 2), points.length - 1].forEach((i) => {
    if (!points[i]) return;
    const d = new Date(points[i].date + 'T00:00:00');
    const t = svg('text', { x: x(i), y: height - 6, 'text-anchor': i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle', class: 'axis' });
    t.textContent = d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
    root.append(t);
  });
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.score).toFixed(1)}`).join(' ');
  root.append(svg('path', { d: `${d} L${x(points.length - 1)},${y(0)} L${x(0)},${y(0)} Z`, fill: 'color-mix(in srgb, var(--bf-primary-ink) 14%, transparent)' }));
  root.append(svg('path', { d, fill: 'none', stroke: 'var(--bf-primary-ink)', 'stroke-width': 2.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
  const last = points[points.length - 1];
  if (last) root.append(svg('circle', { cx: x(points.length - 1), cy: y(last.score), r: 4.5, fill: 'var(--bf-primary-ink)' }));
  return root;
}
