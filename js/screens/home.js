import { h, icon, fmtDate, plural } from '../util.js';
import { D } from '../data.js';
import { BADGES } from '../engine.js';
import { S, counts, isWished, activeTrip, tripSpeciesCount, startTrip, setField, getProgress, replaceJournal } from '../store.js';
import { promptDialog, stamp } from '../ui.js';
import { sampleJournal } from '../sample.js';
import { thumb, openAddSighting } from './species.js';

const BIG5 = [[['lion'], 'Lion'], [['leopard'], 'Leopard'], [['african-elephant'], 'Elephant'], [['cape-buffalo'], 'Buffalo'], [['black-rhinoceros', 'white-rhinoceros'], 'Rhino']];

export async function askStartTrip() {
  const name = await promptDialog({ title: 'Start a trip', label: 'Name your trip', value: 'Trip ' + fmtDate(Date.now()), ok: 'Start' });
  if (name != null) startTrip(name);
}

export function demoBanner() {
  if (S.demoNoteDismissed) return document.createDocumentFragment();
  return h('div', { class: 'demo', role: 'note' },
    h('b', null, 'Web demo. '), 'This is a browser version of the Kruger Spotter Android app so you can try its screens and flow. Your journal stays in this browser only; nothing is sent anywhere.',
    h('div', { class: 'acts' },
      h('button', { class: 'btn small', onclick: () => { replaceJournal(sampleJournal()); } }, 'Fill with a sample journal'),
      h('button', { class: 'tbtn', onclick: () => setField('demoNoteDismissed', true) }, 'Dismiss')));
}

export function HomeScreen() {
  const seen = counts();
  const trip = activeTrip();
  const root = h('div');
  root.append(h('h1', null, 'Kruger Spotter'), h('p', { class: 'sub' }, `${seen.size} species in your journal`),
    h('div', { class: 'pills' },
      trip ? h('button', { class: 'pill-btn fill', onclick: () => { location.hash = '#/trip/' + trip.id; } }, `On a trip \u00B7 ${plural(tripSpeciesCount(trip), 'species', 'species')}`)
        : h('button', { class: 'pill-btn', onclick: askStartTrip }, icon('add'), 'Start a trip'),
      h('button', { class: 'pill-btn', onclick: openAddSighting }, icon('search'), 'Add sighting'),
      h('button', { class: 'pill-btn', onclick: () => { location.hash = '#/checkin'; } }, icon('place'), 'Check in')),
    demoBanner());

  if (!S.tripPromptDismissed && !S.trips.length) {
    root.append(h('div', { class: 'card' },
      h('button', { class: 'iconbtn x', 'aria-label': 'Dismiss trip suggestion', onclick: () => setField('tripPromptDismissed', true) }, icon('close')),
      h('h3', null, 'Off to the bush?'),
      h('p', { style: { margin: '0 0 10px', paddingRight: '24px' } }, 'Start a trip and your visit gets its own page: every animal you tick and stamp you collect, from the first gate to the last sundowner. Flip back through it on your Profile.'),
      h('button', { class: 'btn small', onclick: askStartTrip }, 'Start a trip')));
  }

  const slotsDone = BIG5.filter(([ids]) => ids.some((i) => seen.has(i))).length;
  if (slotsDone < 5) {
    root.append(h('div', { class: 'row-h2' }, h('h2', { style: { flex: 1 } }, 'The Big Five'), h('small', { class: 'accent', style: { marginTop: '18px' } }, `${slotsDone} of 5 stamped`)));
    root.append(h('div', { class: 'bigfive' }, ...BIG5.map(([ids, label]) => {
      const on = ids.some((i) => seen.has(i));
      return h('button', { class: 'b5', 'aria-label': `${label}, ${on ? 'stamped' : 'not yet seen'}`, onclick: () => { location.hash = '#/species/' + ids[0]; } },
        h('span', { class: 'ring' + (on ? ' on' : '') }, on ? icon('check') : ''), label);
    })));
  }

  const wished = S.wishlist.map((i) => D.byId.get(i)).filter(Boolean);
  const wishUnseen = wished.filter((s) => !seen.has(s.id));
  if (wished.length) {
    root.append(h('h2', null, 'Want to see'));
    if (!wishUnseen.length) root.append(h('p', { class: 'muted' }, 'You have seen everything on your wishlist. Star more in the Species tab.'));
    wishUnseen.slice(0, 3).forEach((s) => root.append(h('div', { class: 'wrow', role: 'button', tabindex: '0', onclick: () => { location.hash = '#/species/' + s.id; } }, thumb(s, 'sm'), h('div', { class: 'sname' }, s.commonName))));
    if (wishUnseen.length > 3) root.append(h('p', { class: 'muted' }, `and ${wishUnseen.length - 3} more in the Species tab`));
  }

  const prog = getProgress();
  const open = BADGES.filter((b) => !prog.get(b.id).done);
  const near = open.filter((b) => prog.get(b.id).current > 0).sort((a, b) => prog.get(b.id).current / prog.get(b.id).target < prog.get(a.id).current / prog.get(a.id).target ? -1 : 1).reverse();
  const next = [...near, ...open.filter((b) => !near.includes(b))].slice(0, 3);
  if (next.length) {
    root.append(h('h2', null, 'Next stamps'));
    next.forEach((b) => { const p = prog.get(b.id);
      root.append(h('div', { class: 'next', role: 'button', tabindex: '0', onclick: () => { location.hash = '#/badges'; } }, stamp(b.id, false),
        h('div', { style: { flex: 1, minWidth: 0 } }, h('div', { class: 'sname' }, b.name), h('div', { style: { fontSize: '.9rem' } }, b.description),
          h('div', { class: 'accent', style: { fontSize: '.84rem', fontWeight: 600 } }, `${p.current} of ${p.target} so far`),
          h('div', { class: 'bar' }, h('i', { style: { width: (100 * p.current / p.target) + '%' } }))))); });
  }
  return root;
}
