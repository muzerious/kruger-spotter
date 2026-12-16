// The Plus extras, unlocked by default in the web demo: life list (CSV and PDF), year card, trip card, trip map.
// Like the app, none of them ever carries a rhino location, and the cards show places by name and date only.
import { D, rarityIdx, RARITY_LABEL, isLocationSensitive } from './data.js';
import { BADGES, tripContains } from './engine.js';
import { S, counts } from './store.js';

const CATEGORY_ORDER = ['mammals', 'birds', 'reptiles', 'insects', 'plants'];
const CAT_LABEL = { mammals: 'mammals', birds: 'birds', reptiles: 'reptiles', insects: 'insects', plants: 'plants' };
const dayFmt = (ts) => new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

// ---------- life list ----------
export function lifeList() {
  const by = new Map();
  for (const s of S.sightings) { const e = by.get(s.speciesId) || { first: Infinity, n: 0 }; e.first = Math.min(e.first, s.timestamp); e.n++; by.set(s.speciesId, e); }
  return [...by.entries()].map(([id, e]) => ({ sp: D.byId.get(id), first: e.first, n: e.n })).filter((x) => x.sp)
    .sort((a, b) => (CATEGORY_ORDER.indexOf(a.sp.categoryId) - CATEGORY_ORDER.indexOf(b.sp.categoryId)) || a.sp.commonName.localeCompare(b.sp.commonName));
}
const cell = (s) => /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
const iso = (ts) => { const d = new Date(ts); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
export function lifeListCsv() {
  const rows = ['Common name,Scientific name,Category,First seen,Sightings', ...lifeList().map((e) => [cell(e.sp.commonName), cell(e.sp.scientificName), e.sp.categoryId, iso(e.first), e.n].join(','))];
  return rows.join('\r\n') + '\r\n';
}
export function download(name, blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
export const downloadCsv = () => download('kruger-spotter-life-list.csv', new Blob([lifeListCsv()], { type: 'text/csv' }));

/** The PDF life list is the browser's own "Save as PDF" from a print view of the list. */
export function printLifeList() {
  const list = lifeList();
  let root = document.getElementById('printroot');
  if (!root) { root = document.createElement('div'); root.id = 'printroot'; document.body.append(root); }
  root.replaceChildren();
  const title = document.createElement('h1'); title.textContent = `${S.name}: life list`; root.append(title);
  const sub = document.createElement('p'); sub.textContent = `${list.length} species seen. Kruger Spotter web demo, ${dayFmt(Date.now())}.`; root.append(sub);
  for (const cat of CATEGORY_ORDER) {
    const rows = list.filter((e) => e.sp.categoryId === cat);
    if (!rows.length) continue;
    const h2 = document.createElement('h2'); h2.textContent = `${D.catName[cat]} (${rows.length})`; root.append(h2);
    const table = document.createElement('table');
    for (const e of rows) {
      const tr = table.insertRow();
      [e.sp.commonName, e.sp.scientificName, dayFmt(e.first)].forEach((t, i) => { const td = tr.insertCell(); td.textContent = t; if (i === 1) td.className = 'sci'; });
    }
    root.append(table);
  }
  setTimeout(() => window.print(), 100);
}

// ---------- card data ----------
const sensitiveIds = () => new Set(D.species.filter(isLocationSensitive).map((s) => s.id));
function badgesBetween(from, to) {
  return Object.entries(S.earned).filter(([, ts]) => ts >= from && ts <= to).sort((a, b) => b[1] - a[1]).map(([id]) => BADGES.find((b) => b.id === id)).filter(Boolean).slice(0, 5);
}
function categoryCounts(ids) { return CATEGORY_ORDER.map((c) => [c, ids.filter((i) => D.byId.get(i)?.categoryId === c).length]); }

export function tripCardData(trip) {
  const inTrip = S.sightings.filter((s) => tripContains(trip, s.timestamp) && D.byId.has(s.speciesId));
  const ids = [...new Set(inTrip.map((s) => s.speciesId))];
  const firstEver = new Map();
  for (const s of S.sightings) firstEver.set(s.speciesId, Math.min(firstEver.get(s.speciesId) ?? Infinity, s.timestamp));
  const visits = S.checkIns.filter((c) => tripContains(trip, c.ts) && D.placeById.has(c.placeId)).sort((a, b) => a.ts - b.ts)
    .filter((c, i, a) => a.findIndex((x) => x.placeId === c.placeId) === i);
  const hide = visits.length ? sensitiveIds() : new Set();
  const day = (t) => { const d = new Date(t); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000; };
  const end = trip.end ?? Date.now();
  const dates = dayFmt(trip.start) + (dayFmt(end) !== dayFmt(trip.start) ? ' to ' + dayFmt(end) : '');
  return {
    kind: 'trip', name: trip.name, dates, days: day(end) - day(trip.start) + 1,
    stats: [[ids.length, 'species'], [inTrip.length, 'sightings'], [ids.filter((i) => firstEver.get(i) >= trip.start && firstEver.get(i) <= end).length, 'new to me'], [visits.length, 'places']],
    stops: visits.slice(0, 4).map((c) => ({ place: D.placeById.get(c.placeId), label: dayFmt(c.ts) })),
    categories: categoryCounts(ids),
    badges: badgesBetween(trip.start, end),
    highlights: ids.filter((i) => !hide.has(i)).map((i) => D.byId.get(i)).sort((a, b) => rarityIdx(b.rarity) - rarityIdx(a.rarity) || a.commonName.localeCompare(b.commonName)).slice(0, 3).map((s) => s.commonName),
  };
}
export function yearYears() {
  const ys = [...new Set(S.sightings.map((s) => new Date(s.timestamp).getFullYear()))].sort((a, b) => b - a);
  return ys;
}
export function yearCardData(year) {
  const inYear = S.sightings.filter((s) => new Date(s.timestamp).getFullYear() === year && D.byId.has(s.speciesId));
  if (!inYear.length) return null;
  const ids = [...new Set(inYear.map((s) => s.speciesId))];
  const firstEver = new Map();
  for (const s of S.sightings) firstEver.set(s.speciesId, Math.min(firstEver.get(s.speciesId) ?? Infinity, s.timestamp));
  const months = Array.from({ length: 12 }, (_, m) => new Set(inYear.filter((s) => new Date(s.timestamp).getMonth() === m).map((s) => s.speciesId)).size);
  const visits = new Map();
  for (const c of S.checkIns) if (new Date(c.ts).getFullYear() === year && D.placeById.has(c.placeId)) visits.set(c.placeId, (visits.get(c.placeId) || 0) + 1);
  const stops = [...visits.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 3).map(([id, n]) => ({ place: D.placeById.get(id), label: n === 1 ? '1 visit' : n + ' visits' }));
  const hide = stops.length ? sensitiveIds() : new Set();
  const tally = new Map();
  for (const s of inYear) if (!hide.has(s.speciesId)) tally.set(s.speciesId, (tally.get(s.speciesId) || 0) + 1);
  const most = [...tally.entries()].sort((a, b) => b[1] - a[1] || D.byId.get(a[0]).commonName.localeCompare(D.byId.get(b[0]).commonName))[0];
  const rarest = ids.filter((i) => !hide.has(i)).map((i) => D.byId.get(i)).sort((a, b) => rarityIdx(b.rarity) - rarityIdx(a.rarity) || a.commonName.localeCompare(b.commonName))[0];
  const from = new Date(year, 0, 1).getTime(), to = new Date(year + 1, 0, 1).getTime() - 1;
  return {
    kind: 'year', name: `My ${year}`, dates: 'A year in the bush', year,
    stats: [[ids.length, 'species'], [ids.filter((i) => new Date(firstEver.get(i)).getFullYear() === year).length, 'new to me'], [inYear.length, 'sightings'], [S.trips.filter((t) => t.start >= from && t.start <= to).length, 'trips']],
    extra: [[visits.size, 'places'], [Object.values(S.earned).filter((t) => t >= from && t <= to).length, 'stamps']],
    months, stops, categories: categoryCounts(ids), badges: badgesBetween(from, to),
    highlights: [most && most[1] > 1 ? `Most seen: ${D.byId.get(most[0]).commonName} (${most[1]})` : null, rarest && rarityIdx(rarest.rarity) >= 2 ? `Rarest: ${rarest.commonName} (${RARITY_LABEL[rarest.rarity]})` : null].filter(Boolean),
  };
}

// ---------- card drawing ----------
const W = 1080;
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const INK = '#25241B', RUST = '#A8481C', PAPER = '#E4E0C8', MUTE = '#5a5640', GREEN = '#2E4A34', BLUE = '#2F6F8F', PLUM = '#6B3A5E';
const imgCache = new Map();
function loadImg(src) {
  if (!imgCache.has(src)) imgCache.set(src, new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }));
  return imgCache.get(src);
}
function tinted(img, size, color) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d'); const r = Math.min(size / img.width, size / img.height);
  x.drawImage(img, (size - img.width * r) / 2, (size - img.height * r) / 2, img.width * r, img.height * r);
  x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, size, size);
  return c;
}
function fit(ctx, text, font, maxW, startPx) {
  let px = startPx; ctx.font = font(px);
  while (ctx.measureText(text).width > maxW && px > 24) { px -= 2; ctx.font = font(px); }
  return px;
}
const serif = (px, w = 800) => `${w} ${px}px Fraunces, Georgia, serif`;
const sans = (px, w = 600) => `${w} ${px}px "Public Sans", system-ui, sans-serif`;
function spaced(ctx, text, x, y) { ctx.fillText(text.split('').join('\u200A'), x, y); }

function stampShape(ctx, type, cx, cy, r) {
  ctx.beginPath();
  if (type === 'gate') ctx.roundRect(cx - r * 1.15, cy - r * .8, r * 2.3, r * 1.6, 12);
  else if (type === 'picnic') ctx.ellipse(cx, cy, r * 1.15, r * .85, 0, 0, Math.PI * 2);
  else if (type === 'viewpoint') { for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; ctx.lineTo(cx + Math.cos(a) * r * 1.05, cy + Math.sin(a) * r * 1.05); } ctx.closePath(); }
  else ctx.arc(cx, cy, r, 0, Math.PI * 2);
}
function passport(ctx, stop, cx, cy, r) {
  const color = { camp: RUST, gate: GREEN, picnic: BLUE, viewpoint: PLUM, landmark: INK }[stop.place.type];
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.12); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 5;
  stampShape(ctx, stop.place.type, 0, 0, r); ctx.stroke(); ctx.lineWidth = 2; stampShape(ctx, stop.place.type, 0, 0, r - 11); ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const name = stop.place.name.toUpperCase().replace(/ (PICNIC SITE|REST CAMP|GATE)$/, '');
  ctx.font = sans(fit(ctx, name, (p) => sans(p, 800), r * 1.4, 24), 800); ctx.fillText(name, 0, -r * .28);
  ctx.font = sans(22, 700); ctx.fillText(stop.label.toUpperCase(), 0, r * .12);
  ctx.font = sans(15, 700); ctx.fillText({ camp: 'REST CAMP', gate: 'GATE', picnic: 'PICNIC', viewpoint: 'VIEWPOINT', landmark: 'LANDMARK' }[stop.place.type], 0, r * .45);
  ctx.restore();
}

export async function renderCard(data, format = 'post') {
  await Promise.all([document.fonts.load(serif(40)), document.fonts.load(sans(20)), document.fonts.load(sans(20, 800))]);
  const H = format === 'story' ? 1920 : 1350;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.strokeRect(40, 40, W - 80, H - 80); ctx.lineWidth = 2; ctx.strokeRect(54, 54, W - 108, H - 108);
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  // Stories keep the heading and footer clear of the story controls.
  let y = format === 'story' ? 250 : 100;
  const bottom = H - (format === 'story' ? 260 : 100);

  ctx.fillStyle = MUTE; ctx.font = sans(24, 700); spaced(ctx, 'MY JOURNAL', W / 2, y); y += 66;
  ctx.fillStyle = RUST; ctx.font = serif(fit(ctx, data.name, (p) => serif(p, 800), 860, 76), 800); ctx.fillText(data.name, W / 2, y); y += 42;
  ctx.fillStyle = INK; ctx.font = sans(27, 500); ctx.fillText(data.dates + (data.days ? ` \u00B7 ${data.days} ${data.days === 1 ? 'day' : 'days'}` : ''), W / 2, y); y += 22;
  const scene = await loadImg('assets/card_scene.png');
  if (scene) { const w = 700, h = w * scene.height / scene.width; ctx.drawImage(scene, (W - w) / 2, y, w, h); y += h + 22; }

  const stat = (items, size) => {
    const n = items.length, step = 860 / n, base = y + size * 0.8;
    items.forEach(([v, label], i) => { const x = 110 + step * (i + .5); ctx.fillStyle = INK; ctx.font = serif(size, 800); ctx.fillText(String(v), x, base); ctx.fillStyle = MUTE; ctx.font = sans(21, 500); ctx.fillText(label, x, base + 28); });
    y = base + (size > 50 ? 66 : 50);
  };
  const g = data.kind === 'trip' ? (format === 'story' ? 56 : 26) : (format === 'story' ? 40 : 22);
  const heading = (t) => { y += g; ctx.fillStyle = INK; ctx.font = serif(30, 800); ctx.textAlign = 'left'; ctx.fillText(t, 110, y); ctx.fillRect(110, y + 12, 860, 3); ctx.textAlign = 'center'; y += 46; };

  stat(data.stats, 60);
  if (data.extra) stat(data.extra, 40);
  if (data.months) {
    heading('Species each month'); const max = Math.max(1, ...data.months), bw = 56, gap = 15.5, base = y + 90;
    data.months.forEach((n, m) => { const x = 110 + m * (bw + gap) + bw / 2, hh = n ? Math.max(8, 84 * n / max) : 3; ctx.fillStyle = n ? RUST : MUTE; ctx.fillRect(x - bw / 2, base - hh, bw, hh); ctx.fillStyle = MUTE; ctx.font = sans(18, 600); ctx.fillText('JFMAMJJASOND'[m], x, base + 24); });
    y = base + 44;
  }
  if (data.stops.length && y + 190 < bottom) {
    heading(data.kind === 'trip' ? (data.stats[3][0] > data.stops.length ? 'Where I stopped (and ' + (data.stats[3][0] - data.stops.length) + ' more)' : 'Where I stopped') : 'Where I went most');
    const r = 62, step = 860 / data.stops.length;
    data.stops.forEach((st, i) => passport(ctx, st, 110 + step * (i + .5), y + r - 8, r)); y += r * 2 + 34;
  }
  if (y + 140 < bottom) {
    heading('What I saw'); const tally = data.categories.filter(([, n]) => n), step = 860 / Math.max(1, tally.length);
    tally.forEach(([cat, n], i) => { const x = 110 + step * (i + .5); ctx.fillStyle = INK; ctx.font = serif(50, 800); ctx.fillText(String(n), x, y + 10); ctx.fillStyle = MUTE; ctx.font = sans(20, 500); ctx.fillText(CAT_LABEL[cat], x, y + 40); });
    y += 84;
  }
  if (data.badges.length && y + 190 < bottom) {
    heading('Stamps earned'); const n = data.badges.length, step = 860 / n;
    for (let i = 0; i < n; i++) {
      const b = data.badges[i], x = 110 + step * (i + .5), r = 46;
      ctx.strokeStyle = RUST; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y + r - 12, r, 0, Math.PI * 2); ctx.stroke(); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y + r - 12, r - 8, 0, Math.PI * 2); ctx.stroke();
      const num = { 'species-10': '10', 'species-25': '25', 'species-50': '50', 'species-100': '100', 'species-250': '250' }[b.id];
      if (num) { ctx.fillStyle = RUST; ctx.font = serif(40, 800); ctx.fillText(num, x, y + r + 2); }
      else { const img = await loadImg(`assets/badges/${b.id}.webp`); if (img) ctx.drawImage(tinted(img, 120, RUST), x - 34, y + r - 46, 68, 68); }
      ctx.fillStyle = INK; ctx.font = sans(fit(ctx, b.name, (p) => sans(p, 500), step - 14, 20), 500); ctx.fillText(b.name, x, y + r * 2 + 18);
    }
    y += 130;
  }
  if (data.highlights.length && y + 40 < bottom) {
    ctx.fillStyle = INK; ctx.font = sans(fit(ctx, data.highlights.join(' \u00B7 '), (p) => serif(p, 500), 860, 26), 500);
    const txt = data.kind === 'trip' ? 'Best of the trip: ' + data.highlights.join(' \u00B7 ') : data.highlights.join(' \u00B7 ');
    ctx.font = serif(fit(ctx, txt, (p) => serif(p, 500), 860, 26), 500); ctx.fillText(txt, W / 2, y + 10); y += 50;
  }
  ctx.fillStyle = RUST; ctx.font = sans(22, 800); spaced(ctx, 'KRUGER SPOTTER', W / 2, bottom + 22);
  return c;
}

// ---------- trip map ----------
const LAT0 = -24, LON0 = 31.5, KY = 111.32, KX = Math.cos(LAT0 * Math.PI / 180) * KY;
export async function renderTripMap(trip, format = 'post') {
  await Promise.all([document.fonts.load(serif(40)), document.fonts.load(sans(20))]);
  const H = format === 'story' ? 1920 : 1350;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.strokeRect(40, 40, W - 80, H - 80); ctx.lineWidth = 2; ctx.strokeRect(54, 54, W - 108, H - 108);
  const top = format === 'story' ? 250 : 130, bottom = H - (format === 'story' ? 260 : 120);
  ctx.textAlign = 'center';
  ctx.fillStyle = MUTE; ctx.font = sans(24, 700); spaced(ctx, 'MY JOURNAL', W / 2, top);
  ctx.fillStyle = RUST; ctx.font = serif(fit(ctx, trip.name, (p) => serif(p, 800), 860, 76), 800); ctx.fillText(trip.name, W / 2, top + 72);
  ctx.fillStyle = INK; ctx.font = sans(26, 500); const end = trip.end ?? Date.now();
  ctx.fillText(dayFmt(trip.start) + (dayFmt(end) !== dayFmt(trip.start) ? ' to ' + dayFmt(end) : ''), W / 2, top + 116);

  const stops = S.checkIns.filter((x) => tripContains(trip, x.ts) && D.placeById.has(x.placeId)).sort((a, b) => a.ts - b.ts)
    .filter((x, i, a) => a.findIndex((z) => z.placeId === x.placeId) === i).map((x) => D.placeById.get(x.placeId));
  const mapTop = top + 150, listH = Math.min(stops.length, 12) * 34 + 60, mapBottom = bottom - listH - 20;
  const mx = 110, mw = 860, mh = mapBottom - mapTop;
  const pr = (lon, lat) => [(lon - LON0) * KX, -(lat - LAT0) * KY];
  const bnd = D.map.boundary.map((b) => b.map((v, i) => (i % 2 ? v : v)));
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const b of bnd) for (let i = 0; i < b.length; i += 2) { const [x, y] = pr(b[i], b[i + 1]); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  // With two or more stops, zoom to the trip; otherwise show the whole park.
  if (stops.length >= 2) {
    const q = stops.map((p) => pr(p.lon, p.lat)), xs = q.map((t) => t[0]), ys = q.map((t) => t[1]);
    const a = Math.min(...xs), b = Math.max(...xs), c2 = Math.min(...ys), d = Math.max(...ys), pad = Math.max(14, Math.max(b - a, d - c2) * 0.25);
    x0 = a - pad; x1 = b + pad; y0 = c2 - pad; y1 = d + pad;
  }
  const k = Math.min(mw / (x1 - x0), mh / (y1 - y0)), ox = mx + (mw - (x1 - x0) * k) / 2, oy = mapTop + (mh - (y1 - y0) * k) / 2;
  const P = (lon, lat) => { const [x, y] = pr(lon, lat); return [ox + (x - x0) * k, oy + (y - y0) * k]; };
  const trace = (flat, close) => { ctx.beginPath(); for (let i = 0; i < flat.length; i += 2) { const [x, y] = P(flat[i], flat[i + 1]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } if (close) ctx.closePath(); };
  ctx.save(); ctx.beginPath(); ctx.rect(mx, mapTop, mw, mh); ctx.clip();
  ctx.fillStyle = '#E9E5CC'; ctx.fillRect(mx, mapTop, mw, mh);
  ctx.fillStyle = '#F2EFDC'; for (const b of bnd) { trace(b, true); ctx.fill(); }
  ctx.strokeStyle = BLUE; ctx.lineWidth = 1.6; for (const r of D.map.rivers) { trace(r.p, false); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(37,36,27,.45)'; ctx.lineWidth = 1.2; for (const r of D.map.roads) if (r.main) { trace(r.p, false); ctx.stroke(); }
  ctx.strokeStyle = INK; ctx.lineWidth = 3; for (const b of bnd) { trace(b, true); ctx.stroke(); }
  // route between stops in the order visited, then numbered stops
  if (stops.length > 1) { ctx.strokeStyle = RUST; ctx.lineWidth = 3; ctx.setLineDash([10, 8]); ctx.beginPath(); stops.forEach((p, i) => { const [x, y] = P(p.lon, p.lat); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke(); ctx.setLineDash([]); }
  stops.forEach((p, i) => { const [x, y] = P(p.lon, p.lat); ctx.fillStyle = RUST; ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = PAPER; ctx.lineWidth = 3; ctx.stroke(); ctx.fillStyle = '#FFF8EA'; ctx.font = sans(17, 800); ctx.textBaseline = 'middle'; ctx.fillText(String(i + 1), x, y + 1); });
  ctx.restore(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(mx, mapTop, mw, mh);
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  let ly = mapBottom + 40; ctx.font = sans(22, 600); ctx.fillStyle = INK;
  if (!stops.length) { ctx.fillStyle = MUTE; ctx.fillText('No check-ins on this trip, so there is nothing to plot yet.', 110, ly); }
  stops.slice(0, 12).forEach((p, i) => { const col = i % 2, row = Math.floor(i / 2); ctx.fillText(`${i + 1}. ${p.name}`, 110 + col * 440, ly + row * 34); });
  ctx.textAlign = 'center'; ctx.fillStyle = MUTE; ctx.font = sans(15, 500); ctx.fillText(D.map.credit + ' \u00B7 plotted from check-ins', W / 2, bottom - 30);
  ctx.fillStyle = RUST; ctx.font = sans(22, 800); spaced(ctx, 'KRUGER SPOTTER', W / 2, bottom + 22);
  return c;
}
