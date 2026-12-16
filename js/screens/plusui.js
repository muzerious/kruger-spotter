import { h, clear, icon } from '../util.js';
import { S } from '../store.js';
import { openLayer, toast } from '../ui.js';
import { renderCard, renderTripMap, yearCardData, yearYears, tripCardData, downloadCsv, printLifeList, download } from '../plus.js';

/** A full-screen dialog with a live preview, Post or Story shape, Share and Save. */
export function openCardDialog(title, build, filename, pair) {
  let format = 'post', canvas = null, token = 0;
  const img = h('img', { class: 'cardprev', alt: title + ' preview' });
  const status = h('p', { class: 'muted', style: { textAlign: 'center' } }, 'Drawing\u2026');
  const seg = h('div', { class: 'seg', style: { justifyContent: 'center' } });
  const toBlob = () => new Promise((r) => canvas.toBlob(r, 'image/png'));
  const canShare = !!(navigator.canShare && navigator.share);
  const shareBtn = h('button', { class: 'btn block', hidden: !canShare, onclick: async () => {
    if (!canvas) return;
    const file = new File([await toBlob()], filename + '.png', { type: 'image/png' });
    try { if (navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title }); else toast('Sharing images is not supported here. Use Save.'); } catch (e) { /* cancelled */ }
  } }, 'Share\u2026');
  // A trip's card and map go together: one share where the browser allows it, otherwise both are saved.
  const bothBtn = pair && h('button', { class: 'btn alt block', style: { marginTop: '10px' }, onclick: async () => {
    const made = await Promise.all(pair.map(async ([name, make]) => { const c = await make(format); return [name, await new Promise((r) => c.toBlob(r, 'image/png'))]; }));
    const files = made.map(([name, blob]) => new File([blob], name + '.png', { type: 'image/png' }));
    if (canShare && navigator.canShare({ files })) { try { await navigator.share({ files, title }); } catch (e) { /* cancelled */ } return; }
    made.forEach(([name, blob]) => download(name + '-' + format + '.png', blob));
    toast('Both saved');
  } }, canShare ? 'Share card and map\u2026' : 'Save card and map');
  const saveBtn = h('button', { class: 'btn alt block', style: { marginTop: '10px' }, onclick: async () => { if (canvas) { download(filename + '-' + format + '.png', await toBlob()); toast('Saved'); } } }, 'Save to device');
  const paintSeg = () => { clear(seg); [['post', 'Post'], ['story', 'Story']].forEach(([id, label]) => seg.append(h('button', { class: format === id ? 'on' : '', onclick: () => { format = id; paintSeg(); draw(); } }, label))); };
  async function draw() {
    const mine = ++token; img.style.opacity = '.35'; status.hidden = false;
    const c = await build(format);
    if (mine !== token) return;
    canvas = c; img.src = c.toDataURL('image/png'); img.style.opacity = '1'; status.hidden = true;
  }
  const page = h('div', { class: 'page', role: 'dialog', 'aria-label': title },
    h('div', { class: 'appbar' }, h('button', { class: 'iconbtn', 'aria-label': 'Close', onclick: () => close() }, icon('close')), h('h3', null, title)),
    h('div', { class: 'pagebody' }, img, status, seg, h('div', { style: { marginTop: '14px' } }, shareBtn, bothBtn, saveBtn)));
  const close = openLayer(page, { dismiss: true });
  paintSeg(); draw();
}

export function PlusSection() {
  const years = yearYears().slice(0, 2);
  const nowYear = new Date().getFullYear();
  const rows = years.map((y) => ['Year card: ' + (y === nowYear ? `my ${y}` : `${y} in review`), 'A shareable page for the year.', () => openCardDialog(`My ${y}`, (f) => renderCard(yearCardData(y), f), `kruger-spotter-${y}`)]);
  rows.push(['Life list (PDF)', 'Opens your browser\u2019s print dialog: choose Save as PDF.', printLifeList]);
  rows.push(['Life list (CSV)', 'For spreadsheets, eBird or iNaturalist. No places.', downloadCsv]);
  const list = h('div', { class: 'list' });
  for (const [t, s, fn] of rows) list.append(h('button', { class: 'item', onclick: () => { if (!S.sightings.length && t.startsWith('Life')) { toast('Tick some species first.'); return; } fn(); } }, h('span', null, h('div', { class: 't' }, t), h('div', { class: 's' }, s)), icon('chevronr')));
  if (!years.length) list.prepend(h('p', { class: 'muted' }, 'Tick or log a sighting to unlock your year card. Trip cards and maps are on each trip page.'));
  return h('div', null, h('div', { class: 'row-h2' }, h('h2', { style: { flex: 1 } }, 'Plus'), h('small', { class: 'accent', style: { marginTop: '18px' } }, 'unlocked in this demo')), list);
}

export function tripPlusButtons(trip) {
  const pair = [['kruger-spotter-trip', (f) => renderCard(tripCardData(trip), f)], ['kruger-spotter-trip-map', (f) => renderTripMap(trip, f)]];
  return [
    h('button', { class: 'btn tonal', onclick: () => openCardDialog(trip.name, pair[0][1], pair[0][0], pair) }, 'Trip card'),
    h('button', { class: 'btn tonal', onclick: () => openCardDialog(trip.name + ': map', pair[1][1], pair[1][0], pair) }, 'Trip map'),
  ];
}
