import { h, icon, fmtDate, fmtDateTime, plural } from '../util.js';
import { D } from '../data.js';
import { BADGES, tripContains } from '../engine.js';
import { S, endTrip, resumeTrip, deleteTrip } from '../store.js';
import { confirmDialog, toast } from '../ui.js';
import { appBar } from './chrome.js';
import { thumb } from './species.js';
import { tripPlusButtons } from './plusui.js';

export function TripScreen(id) {
  const t = S.trips.find((x) => x.id === Number(id));
  if (!t) return h('div', null, appBar('Trip'), h('div', { class: 'pagebody' }, 'That trip is gone.'));
  const sightings = S.sightings.filter((s) => tripContains(t, s.timestamp));
  const species = [...new Set(sightings.map((s) => s.speciesId))].map((i) => D.byId.get(i)).filter(Boolean);
  const places = S.checkIns.filter((c) => tripContains(t, c.ts) && D.placeById.has(c.placeId)).sort((a, b) => a.ts - b.ts);
  const cats = D.cats.map((c) => [c, species.filter((s) => s.categoryId === c.id).length]).filter(([, n]) => n);
  const body = h('div', { class: 'pagebody' },
    h('h1', null, t.name), h('p', { class: 'sub' }, `${fmtDate(t.start)}${t.end ? ' to ' + fmtDate(t.end) : ' \u00B7 in progress'}`),
    h('div', { class: 'grid', style: { gridTemplateColumns: 'repeat(3,1fr)' } }, tile(species.length, 'species'), tile(sightings.length, 'sightings'), tile(places.length, 'places')),
    cats.length > 0 && h('p', { class: 'muted' }, cats.map(([c, n]) => `${c.name} ${n}`).join(' \u00B7 ')),
    h('h2', null, 'Places'),
    places.length ? places.map((c) => h('div', { class: 'list' }, h('div', { class: 'item', style: { display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px dashed var(--outline-v)' } }, h('span', { class: 't' }, D.placeById.get(c.placeId).name), h('span', { class: 's' }, fmtDateTime(c.ts)))))
      : h('p', { class: 'muted' }, 'No check-ins on this trip. Camps and sites you check in at are added here.'),
    h('h2', null, 'What I saw'),
    species.length ? species.map((s) => h('div', { class: 'wrow', role: 'button', tabindex: '0', onclick: () => { location.hash = '#/species/' + s.id; } }, thumb(s, 'sm'), h('div', { class: 'sname' }, s.commonName)))
      : h('p', { class: 'muted' }, t.end == null ? 'Sightings you log from now on are added to it, so you can look back at each trip.' : 'Nothing was logged during this trip. Resume it to add more.'),
    h('div', { class: 'pills', style: { marginTop: '24px' } }, tripPlusButtons(t),
      t.end == null ? h('button', { class: 'btn', onclick: () => endTrip(t.id) }, 'End this trip')
        : h('button', { class: 'btn alt', onclick: () => { if (!resumeTrip(t.id)) toast('Another trip is still running. End it first.'); } }, 'Resume this trip'),
      h('button', { class: 'btn danger', onclick: async () => { if (await confirmDialog({ title: 'Delete this trip?', body: 'Your sightings are kept; only the trip page goes.', ok: 'Delete' })) { deleteTrip(t.id); history.length > 1 ? history.back() : (location.hash = '#/profile'); } } }, 'Delete trip')));
  return h('div', null, appBar('Trip'), body);
}
const tile = (b, s) => h('div', { class: 'tile' }, h('b', null, String(b)), h('span', null, s));
