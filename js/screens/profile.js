import { h, icon, fmtDate, plural } from '../util.js';
import { D, RARITY_LABEL, rarityIdx } from '../data.js';
import { BADGES, tripContains } from '../engine.js';
import { S, counts, activeTrip, tripSpeciesCount, getProgress } from '../store.js';
import { promptDialog, pastTripDialog } from '../ui.js';
import { setField, addPastTrip } from '../store.js';
import { askStartTrip, demoBanner } from './home.js';
import { PlusSection } from './plusui.js';

export function ProfileScreen() {
  const seen = counts();
  const prog = getProgress();
  const root = h('div');
  const stamps = BADGES.filter((b) => prog.get(b.id).done).length;
  const placesVisited = new Set(S.checkIns.map((c) => c.placeId).filter((i) => D.placeById.has(i))).size;
  root.append(h('div', { class: 'top' }, h('div', null, h('h1', null, 'Profile')),
    h('button', { class: 'iconbtn', 'aria-label': 'Settings', onclick: () => { location.hash = '#/settings'; } }, icon('gear'))),
    h('button', { class: 'item', style: { background: 'none', border: 0, padding: '6px 0', textAlign: 'left', width: '100%' }, 'aria-label': 'Rename your journal', onclick: async () => {
      const n = await promptDialog({ title: 'Name your journal', value: S.name, placeholder: "e.g. Matt's field journal" }); if (n != null) setField('name', n.trim() || 'My field journal'); } },
      h('div', { class: 'sname', style: { fontSize: '1.3rem' } }, S.name), h('div', { class: 'muted', style: { fontSize: '.84rem' } }, 'Your field journal \u00B7 tap to rename')),
    demoBanner(), PlusSection());

  root.append(h('h2', null, 'Totals'), h('div', { class: 'grid' },
    tile(`${seen.size} / ${D.species.length}`, 'species seen'), tile(String(S.sightings.length), 'sightings logged'),
    tile(String(S.trips.length), 'trips'), tile(`${stamps} / ${BADGES.length}`, 'stamps earned'),
    tile(`${placesVisited} / ${D.places.length}`, 'places visited'),
    tile(S.sightings.length ? fmtDate(Math.min(...S.sightings.map((s) => s.timestamp))) : '-', 'first sighting')));

  const bySp = counts();
  const most = [...bySp.entries()].map(([id, n]) => [D.byId.get(id), n]).filter(([s, n]) => s && n > 1).sort((a, b) => b[1] - a[1] || a[0].commonName.localeCompare(b[0].commonName))[0];
  const rarest = [...seen.keys()].map((i) => D.byId.get(i)).filter((s) => s && rarityIdx(s.rarity) >= 2).sort((a, b) => rarityIdx(b.rarity) - rarityIdx(a.rarity) || a.commonName.localeCompare(b.commonName))[0];
  if (most || rarest) {
    root.append(h('h2', null, 'Highlights'));
    if (most) root.append(h('div', { class: 'list' }, h('a', { href: '#/species/' + most[0].id }, h('span', null, h('div', { class: 's' }, 'Most seen'), h('div', { class: 't' }, most[0].commonName)), h('span', { class: 'accent' }, plural(most[1], 'sighting')))));
    if (rarest) root.append(h('div', { class: 'list' }, h('a', { href: '#/species/' + rarest.id }, h('span', null, h('div', { class: 's' }, 'Rarest find'), h('div', { class: 't' }, rarest.commonName)), h('span', { class: 'accent' }, RARITY_LABEL[rarest.rarity]))));
  }

  root.append(h('div', { class: 'row-h2' }, h('h2', { style: { flex: 1 } }, 'Trips')));
  const trips = S.trips.slice().sort((a, b) => b.start - a.start);
  if (!trips.length) root.append(h('p', { class: 'muted' }, 'No trips yet. A trip gives each visit its own page.'));
  const list = h('div', { class: 'list' });
  trips.forEach((t) => list.append(h('a', { href: '#/trip/' + t.id }, h('span', null, h('div', { class: 't' }, t.name), h('div', { class: 's' }, `${fmtDate(t.start)}${t.end ? ' to ' + fmtDate(t.end) : ' \u00B7 in progress'} \u00B7 ${plural(tripSpeciesCount(t), 'species', 'species')}`)), icon('chevronr'))));
  root.append(list);
  root.append(h('div', { class: 'pills' },
    !activeTrip() && h('button', { class: 'pill-btn', onclick: askStartTrip }, icon('add'), 'Start a trip'),
    h('button', { class: 'pill-btn', onclick: () => pastTripDialog(addPastTrip) }, 'Add a past trip')));
  return root;
}
const tile = (b, s) => h('div', { class: 'tile' }, h('b', null, b), h('span', null, s));
