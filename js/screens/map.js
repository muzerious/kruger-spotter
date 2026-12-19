// The park map, drawn on a canvas from the app's own OpenStreetMap extract. Places only, never sightings.
import { h, clear, icon, fmtDate, matchesQuery } from '../util.js';
import { D, PLACE_TYPE_LABEL, placeLabel } from '../data.js';
import { S, checkIn, lastVisit } from '../store.js';
import { toast, infoDialog } from '../ui.js';

const LAT0 = -24, LON0 = 31.5, KY = 111.32, KX = Math.cos(LAT0 * Math.PI / 180) * KY;
const V = { cx: null, cy: null, z: 1 };       // the view survives leaving and coming back
const UI = { mode: 'map', filter: 'all', sel: null, q: '', focus: false };
let G = null;

function prep() {
  if (G) return G;
  const m = D.map;
  const pr = (flat) => { const a = new Float32Array(flat.length); for (let i = 0; i < flat.length; i += 2) { a[i] = (flat[i] - LON0) * KX; a[i + 1] = -(flat[i + 1] - LAT0) * KY; } return a; };
  const boundary = m.boundary.map(pr);
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const b of boundary) for (let i = 0; i < b.length; i += 2) { x0 = Math.min(x0, b[i]); x1 = Math.max(x1, b[i]); y0 = Math.min(y0, b[i + 1]); y1 = Math.max(y1, b[i + 1]); }
  const water = m.water.map((w) => {
    const p = pr(w); let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
    for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); c = Math.max(c, p[i]); b = Math.min(b, p[i + 1]); d = Math.max(d, p[i + 1]); }
    return { p, size: Math.max(c - a, d - b) };
  });
  G = {
    boundary, bounds: { x0, y0, x1, y1 }, water,
    roads: m.roads.map((r) => ({ main: r.main, ref: r.ref, lv: r.lv ?? 1, p: pr(r.p) })),
    rivers: m.rivers.map((r) => pr(r.p)),
    places: D.places.map((p) => ({ p, x: (p.lon - LON0) * KX, y: -(p.lat - LAT0) * KY })),
    labels: [['ZIMBABWE', 31.25, -22.1], ['MOZAMBIQUE', 32.15, -23.7], ['LIMPOPO', 30.45, -23.1], ['MPUMALANGA', 30.5, -25.0]].map(([t, lo, la]) => ({ t, x: (lo - LON0) * KX, y: -(la - LAT0) * KY })),
  };
  return G;
}
const visitedSet = () => new Set(S.checkIns.map((c) => c.placeId));

function shapePath(ctx, type, x, y, r) {
  ctx.beginPath();
  if (type === 'camp') ctx.rect(x - r, y - r, 2 * r, 2 * r);
  else if (type === 'gate') { ctx.moveTo(x, y - r * 1.25); ctx.lineTo(x + r * 1.25, y); ctx.lineTo(x, y + r * 1.25); ctx.lineTo(x - r * 1.25, y); ctx.closePath(); }
  else if (type === 'picnic') { ctx.moveTo(x, y - r * 1.2); ctx.lineTo(x + r * 1.15, y + r * 0.9); ctx.lineTo(x - r * 1.15, y + r * 0.9); ctx.closePath(); }
  else if (type === 'landmark') { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.55 : r * 1.35; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); }
  else ctx.arc(x, y, r, 0, Math.PI * 2);
}

export function MapScreen() {
  const root = h('div', { class: 'maptab' });
  const g = prep();
  const visited = visitedSet();
  const total = D.places.length;

  const head = h('div', { class: 'top' }, h('div', null, h('h1', null, UI.mode === 'map' ? 'Park map' : 'Places'),
    h('p', { class: 'sub' }, '')), h('div', { class: 'accent', style: { fontSize: '.9rem', paddingTop: '8px' } }, `${visited.size} of ${total} visited`));
  head.querySelector('.sub').remove();
  const seg = h('div', { class: 'seg' },
    h('button', { class: UI.mode === 'map' ? 'on' : '', onclick: () => { UI.mode = 'map'; location.hash = '#/map'; window.dispatchEvent(new Event('ks-refresh')); } }, 'Map'),
    h('button', { class: UI.mode === 'list' ? 'on' : '', onclick: () => { UI.mode = 'list'; window.dispatchEvent(new Event('ks-refresh')); } }, 'List'));
  root.append(head, seg);
  const search = h('label', { class: 'search' }, icon('search'), h('input', { type: 'search', placeholder: 'Search camps and sites', 'aria-label': 'Search camps and sites', autocomplete: 'off', autocapitalize: 'off', value: UI.q }));
  root.append(search);
  const sIn = search.querySelector('input');
  if (UI.mode === 'list') {
    root.append(listPane());
    let t = 0;
    sIn.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { UI.q = sIn.value; const pane = root.querySelector('.listpane'); pane.replaceWith(listPane()); }, 120); });
    if (UI.focus) { UI.focus = false; setTimeout(() => { sIn.focus(); sIn.setSelectionRange(sIn.value.length, sIn.value.length); }, 0); }
    return root;
  }
  // On the map, starting a search opens the list so the matches can be read.
  sIn.addEventListener('input', () => { UI.q = sIn.value; UI.mode = 'list'; UI.focus = true; window.dispatchEvent(new Event('ks-refresh')); });

  const canvas = h('canvas', { role: 'img', 'aria-label': 'Map of Kruger National Park with camps, gates and picnic sites. Use the list view for a text version.' });
  const wrap = h('div', { class: 'mapwrap' }, canvas,
    h('div', { class: 'mapbar' },
      h('button', { class: 'keybtn', onclick: showKey }, 'Key'),
      h('div', { class: 'zoom' },
        h('button', { 'aria-label': 'Zoom in', onclick: () => zoomAt(W / 2, H / 2, 1.6) }, '+'),
        h('button', { 'aria-label': 'Zoom out', onclick: () => zoomAt(W / 2, H / 2, 1 / 1.6) }, '\u2212'))),
    h('div', { class: 'osm' }, D.map.credit));
  const panel = h('div', { class: 'panel' });
  root.append(wrap, panel);

  const ctx = canvas.getContext('2d');
  let W = 300, H = 400, dpr = 1, raf = 0;
  const scale0 = () => Math.min(W / (g.bounds.x1 - g.bounds.x0), H / (g.bounds.y1 - g.bounds.y0)) * 0.93;
  const k = () => scale0() * V.z;
  if (V.cx == null) { V.cx = (g.bounds.x0 + g.bounds.x1) / 2; V.cy = (g.bounds.y0 + g.bounds.y1) / 2; }
  const toS = (x, y) => [(x - V.cx) * k() + W / 2, (y - V.cy) * k() + H / 2];
  const clampView = () => { V.z = Math.min(45, Math.max(1, V.z)); };
  function zoomAt(sx, sy, f) {
    const wx = (sx - W / 2) / k() + V.cx, wy = (sy - H / 2) / k() + V.cy;
    V.z *= f; clampView();
    V.cx = wx - (sx - W / 2) / k(); V.cy = wy - (sy - H / 2) / k();
    schedule();
  }
  function schedule() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); }

  function draw() {
    const cs = getComputedStyle(document.documentElement);
    const col = (n) => cs.getPropertyValue(n).trim();
    const land = col('--land'), surround = col('--surround'), water = col('--water'), road = col('--road'), ink = col('--ink'), bg = col('--bg'), primary = col('--primary'), plum = col('--plum'), sec = col('--secondary'), onsv = col('--on-sv');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = surround; ctx.fillRect(0, 0, W, H);
    const kk = k();
    const path = (flat, close) => { ctx.beginPath(); for (let i = 0; i < flat.length; i += 2) { const x = (flat[i] - V.cx) * kk + W / 2, y = (flat[i + 1] - V.cy) * kk + H / 2; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } if (close) ctx.closePath(); };
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    // a soft band round the boundary, then the park land
    for (const b of g.boundary) { path(b, true); ctx.strokeStyle = land; ctx.globalAlpha = .45; ctx.lineWidth = 14; ctx.stroke(); ctx.globalAlpha = 1; path(b, true); ctx.fillStyle = land; ctx.fill(); }
    ctx.fillStyle = water; ctx.globalAlpha = .8;
    for (const w of g.water) { if (w.size * kk < 1.5) continue; path(w.p, true); ctx.fill(); }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = water; ctx.lineWidth = Math.min(2.2, .8 + V.z * .12);
    for (const r of g.rivers) { path(r, false); ctx.stroke(); }
    ctx.strokeStyle = road;
    ctx.setLineDash([5, 4]); ctx.lineWidth = 1; ctx.globalAlpha = .65;
    // H roads always, S roads from 2x, camp roads from 6x
    const shown = (r) => r.lv === 0 || (r.lv === 1 && V.z >= 2) || (r.lv === 2 && V.z >= 6);
    for (const r of g.roads) if (!r.main && shown(r)) { path(r.p, false); ctx.stroke(); }
    ctx.setLineDash([]); ctx.globalAlpha = 1; ctx.lineWidth = Math.min(3, 1.4 + V.z * .12);
    for (const r of g.roads) if (r.main && shown(r)) { path(r.p, false); ctx.stroke(); }
    for (const b of g.boundary) { path(b, true); ctx.strokeStyle = ink; ctx.lineWidth = 1.6; ctx.stroke(); }

    ctx.font = '600 10px "Public Sans",system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (V.z < 3) { ctx.fillStyle = onsv; for (const l of g.labels) { const [x, y] = toS(l.x, l.y); ctx.fillText(l.t.split('').join('\u200A'), x, y); } }
    if (V.z >= 3) { // road numbers as sign boxes: H roads from 3x, S roads from 5x
      ctx.font = '700 10px "Public Sans",system-ui,sans-serif';
      for (const r of g.roads) {
        if (!r.ref || r.p.length < 4 || r.lv === 2 || (r.lv === 1 && V.z < 5)) continue;
        const mid = (r.p.length >> 2) << 1, x = (r.p[mid] - V.cx) * kk + W / 2, y = (r.p[mid + 1] - V.cy) * kk + H / 2;
        if (x < 0 || y < 0 || x > W || y > H || r.p.length * kk < 120) continue;
        const wdt = ctx.measureText(r.ref).width + 8;
        ctx.fillStyle = col('--sign-bg'); ctx.strokeStyle = '#000'; ctx.lineWidth = .8;
        ctx.beginPath(); ctx.roundRect(x - wdt / 2, y - 7, wdt, 14, 3); ctx.fill(); ctx.stroke();
        ctx.fillStyle = col('--sign-fg'); ctx.fillText(r.ref, x, y + .5);
      }
    }
    const vis = visitedSet();
    const colorOf = (t) => t === 'camp' ? primary : t === 'gate' ? sec : t === 'picnic' ? water : t === 'landmark' ? ink : plum;
    ctx.font = '600 11px "Public Sans",system-ui,sans-serif';
    for (const m of g.places) {
      const [x, y] = toS(m.x, m.y);
      if (x < -20 || y < -20 || x > W + 20 || y > H + 20) continue;
      const sel = UI.sel === m.p.id, on = vis.has(m.p.id), c = colorOf(m.p.type), r = sel ? 7.5 : 5.5;
      shapePath(ctx, m.p.type, x, y, r);
      ctx.fillStyle = on ? c : bg; ctx.fill();
      ctx.strokeStyle = sel ? ink : c; ctx.lineWidth = sel ? 2.4 : 1.8; ctx.stroke();
      if (sel || (m.p.type === 'camp' && V.z >= 2.2) || V.z >= 4.5) {
        ctx.lineWidth = 3; ctx.strokeStyle = bg; ctx.fillStyle = ink; ctx.textAlign = 'left';
        ctx.strokeText(m.p.name, x + 10, y); ctx.fillText(m.p.name, x + 10, y); ctx.textAlign = 'center';
      }
    }
  }

  function resize() {
    const r = wrap.getBoundingClientRect();
    if (!r.width) return;
    dpr = window.devicePixelRatio || 1; W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    schedule();
  }
  new ResizeObserver(resize).observe(wrap);

  // touch, mouse and pen: one finger pans, two pinch, a short press selects a place
  const ptrs = new Map(); let moved = 0, downAt = 0, lastD = 0, lastTap = 0;
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.offsetX, e.offsetY]); moved = 0; downAt = performance.now(); lastD = 0; });
  canvas.addEventListener('pointermove', (e) => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    const nx = e.offsetX, ny = e.offsetY;
    if (ptrs.size === 1) { V.cx -= (nx - p[0]) / k(); V.cy -= (ny - p[1]) / k(); moved += Math.abs(nx - p[0]) + Math.abs(ny - p[1]); }
    ptrs.set(e.pointerId, [nx, ny]);
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (lastD) zoomAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, d / lastD);
      lastD = d; moved += 20;
    }
    schedule();
  });
  const up = (e) => {
    const was = ptrs.has(e.pointerId); ptrs.delete(e.pointerId); lastD = 0;
    if (!was || ptrs.size || moved > 8 || performance.now() - downAt > 500) return;
    const now = performance.now();
    const hit = nearest(e.offsetX, e.offsetY);
    if (!hit && now - lastTap < 320) zoomAt(e.offsetX, e.offsetY, 2);
    lastTap = now;
    UI.sel = hit ? hit.p.id : null; drawPanel(); schedule();
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', (e) => { ptrs.delete(e.pointerId); });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoomAt(e.offsetX, e.offsetY, e.deltaY < 0 ? 1.25 : 0.8); }, { passive: false });
  function nearest(sx, sy) {
    let best = null, bd = 26;
    for (const m of g.places) { const [x, y] = toS(m.x, m.y); const d = Math.hypot(x - sx, y - sy); if (d < bd) { bd = d; best = m; } }
    return best;
  }

  function drawPanel() {
    clear(panel);
    const m = UI.sel && D.placeById.get(UI.sel);
    if (!m) { panel.append(h('p', { style: { margin: 0 } }, "Tap a place on the map. Filled markers are places you've checked in at."), h('p', { class: 'muted', style: { margin: '4px 0 0' } }, 'Pinch or scroll to zoom; zoom in to see road numbers.')); return; }
    const last = lastVisit(m.id);
    panel.append(h('h3', null, m.name), h('div', { class: 'muted' }, placeLabel(m)),
      h('p', { style: { margin: '6px 0 8px' } }, last ? 'Last checked in ' + fmtDate(last) + '.' : "You haven't checked in here yet."),
      h('button', { class: 'btn small', onclick: () => doCheckIn(m) }, 'Check in here (demo)'),
      h('div', { class: 'credit' }, 'In the Android app, checking in uses your phone\u2019s GPS and works within range of the place. Here you can pretend.'));
  }
  function doCheckIn(m) {
    const r = checkIn(m.id);
    toast(r.ok ? 'Checked in at ' + m.name : r.reason);
  }
  drawPanel();
  if (UI.sel) { /* keep selection across redraws */ }
  setTimeout(resize, 0);
  return root;
}

function showKey() {
  const sv = (inner) => `<svg viewBox="0 0 22 22">${inner}</svg>`;
  const row = (svg, text) => h('div', { class: 'keyrow' }, h('span', { html: svg }), text);
  infoDialog({
    title: 'Map key',
    nodes: [
      row(sv('<rect x="4" y="4" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"/>'), 'Camp'),
      row(sv('<path d="M11 2L20 11 11 20 2 11z" fill="none" stroke="currentColor" stroke-width="2"/>'), 'Gate'),
      row(sv('<path d="M11 3L20 18H2z" fill="none" stroke="currentColor" stroke-width="2"/>'), 'Picnic site'),
      row(sv('<circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/>'), 'Viewpoint, dam or hide'),
      row(sv('<path d="M11 2l2.6 6 6.4.5-4.9 4.2 1.5 6.3L11 15.6 5.4 19l1.5-6.3L2 8.5 8.4 8z" fill="none" stroke="currentColor" stroke-width="1.6"/>'), 'Landmark'),
      row(sv('<rect x="4" y="4" width="14" height="14" fill="currentColor"/>'), 'Filled: you have checked in here'),
      row(sv('<path d="M1 11h20" stroke="currentColor" stroke-width="2.5"/>'), 'Tar road'),
      row(sv('<path d="M1 11h20" stroke="currentColor" stroke-width="1.4" stroke-dasharray="4 3"/>'), 'Gravel road'),
      row(sv('<path d="M1 11q5-6 10 0t10 0" fill="none" stroke="var(--water)" stroke-width="2"/>'), 'River or dam'),
    ],
  });
}

const STAMP_COLOR = { camp: 'var(--primary)', gate: 'var(--secondary)', picnic: 'var(--water)', viewpoint: 'var(--plum)', landmark: 'var(--ink)' };
function esc(s) { return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
export function passportStamp(p, ts) {
  const c = STAMP_COLOR[p.type];
  const shape = p.type === 'gate' ? '<rect x="6" y="18" width="88" height="64" rx="6"/><rect x="11" y="23" width="78" height="54" rx="3" stroke-width="1.2"/>'
    : p.type === 'picnic' ? '<ellipse cx="50" cy="50" rx="46" ry="34"/><ellipse cx="50" cy="50" rx="41" ry="29" stroke-width="1.2"/>'
    : p.type === 'viewpoint' ? '<path d="M50 5L92 27V73L50 95L8 73V27z"/><path d="M50 11L86 30V70L50 89L14 70V30z" stroke-width="1.2"/>'
    : '<circle cx="50" cy="50" r="45"/><circle cx="50" cy="50" r="39" stroke-width="1.2"/>';
  const name = p.name.length > 15 ? p.name.slice(0, 14) + '\u2026' : p.name;
  const kind = { camp: 'REST CAMP', gate: 'GATE', picnic: 'PICNIC', viewpoint: 'VIEWPOINT', landmark: 'LANDMARK' }[p.type];
  const date = new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).toUpperCase();
  return h('div', { class: 'pstamp', 'aria-hidden': 'true', html: `<svg viewBox="0 0 100 100" style="color:${c}"><g fill="none" stroke="currentColor" stroke-width="2.4">${shape}</g><g fill="currentColor" font-family="Public Sans,sans-serif" font-weight="700" text-anchor="middle"><text x="50" y="40" font-size="9.5">${esc(name.toUpperCase())}</text><text x="50" y="55" font-size="9">${esc(date)}</text><text x="50" y="68" font-size="7">${kind}</text></g></svg>` });
}

function listPane() {
  const vis = visitedSet();
  const pane = h('div', { class: 'listpane' });
  const draw = () => {
    clear(pane);
    pane.append(h('div', { class: 'seg' }, ...[['all', 'All'], ['visited', 'Visited'], ['unvisited', 'Not visited']].map(([id, label]) => h('button', { class: UI.filter === id ? 'on' : '', onclick: () => { UI.filter = id; draw(); } }, label))),
      h('p', { class: 'muted', style: { fontSize: '.88rem' } }, 'Check in at a place to tick it off. Tap one to see it on the map.'));
    for (const type of ['camp', 'gate', 'picnic', 'viewpoint', 'landmark']) {
      const all = D.places.filter((p) => p.type === type);
      const rows = all.filter((p) => (UI.filter === 'all' || (UI.filter === 'visited') === vis.has(p.id)) && matchesQuery(UI.q, p.name, placeLabel(p), PLACE_TYPE_LABEL[type]));
      if (!rows.length) continue;
      pane.append(h('h2', null, PLACE_TYPE_LABEL[type], ' \u00B7 ', h('small', null, `${all.filter((p) => vis.has(p.id)).length} of ${all.length}`)));
      for (const p of rows) {
        const last = lastVisit(p.id);
        pane.append(h('div', { class: 'passrow', role: 'button', tabindex: '0', onclick: () => { UI.mode = 'map'; UI.sel = p.id; V.cx = (p.lon - LON0) * KX; V.cy = -(p.lat - LAT0) * KY; V.z = Math.max(V.z, 4); window.dispatchEvent(new Event('ks-refresh')); } },
          h('div', null, h('div', { class: 'sname' }, p.name), h('div', { class: 'muted', style: { fontSize: '.84rem' } }, placeLabel(p))),
          last ? passportStamp(p, last) : h('div', { class: 'ring', style: { width: '44px', height: '44px' }, 'aria-label': 'Not visited' })));
      }
    }
    if (!pane.querySelector('.passrow')) pane.append(h('div', { class: 'empty' }, UI.q.trim() ? 'No camps or sites match. Try another name.' : 'Nothing to show here.'));
  };
  draw();
  return pane;
}
