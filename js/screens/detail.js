import { photoFocus } from '../photofocus.js';
import { h, icon, starIcon, fmtDateTime, plural } from '../util.js';
import { D, RARITY_LABEL, rarityIdx, isLocationSensitive } from '../data.js';
import { S, counts, isWished, toggleWish } from '../store.js';
import { toast } from '../ui.js';
import { toggleTick } from './species.js';
import { openSightingSheet } from './sheet.js';
import { appBar } from './chrome.js';
import { refresh } from '../nav.js';

export function DetailScreen(id) {
  const s = D.byId.get(id);
  if (!s) return h('div', { class: 'pagebody' }, h('p', null, 'That species is not in the catalogue.'));
  const mine = S.sightings.filter((x) => x.speciesId === id).sort((a, b) => b.timestamp - a.timestamp);
  const seen = mine.length > 0;
  const lookalikes = D.look.filter((p) => p.a === id || p.b === id).map((p) => ({ other: D.byId.get(p.a === id ? p.b : p.a), note: p.note, src: p.a === id ? p.sourceB : p.sourceA, srcSelf: p.a === id ? p.sourceA : p.sourceB }));
  const ai = s.image.license === 'AI illustration';

  const star = h('button', { class: 'iconbtn', style: { color: 'var(--primary)' }, 'aria-label': (isWished(id) ? 'Remove from want to see' : 'Want to see') + ' ' + s.commonName, onclick: () => { toggleWish(id); } }, starIcon(isWished(id)));
  star.hidden = counts().has(id); // as in the list and the app: nothing to wish for once it is seen
  const body = h('div', { class: 'pagebody' },
    h('img', { class: 'hero', style: photoFocus(s.id), src: 'assets/' + s.image.file, alt: ai ? `Illustration standing in for ${s.commonName}` : `Photo of ${s.commonName}` }),
    h('p', { class: 'credit' }, ai ? 'Illustration, not a photo of this species. No licensed photo exists yet.'
      : ['Photo: ', s.image.author || 'unknown', ', ', s.image.license, ' ', h('a', { href: s.image.sourceUrl, target: '_blank', rel: 'noopener' }, 'source')]),
    h('h1', { style: { marginTop: '14px' } }, s.commonName),
    h('div', { class: 'ssci', style: { fontSize: '1rem' } }, s.scientificName),
    h('p', { style: { marginTop: '8px' } }, h('span', { class: 'tag' }, D.catName[s.categoryId]),
      h('span', { class: 'muted' }, 'How often recorded: ' + RARITY_LABEL[s.rarity])),
    h('div', { class: 'pills' },
      h('button', { class: 'btn', onclick: () => { if (seen) openSightingSheet(id); else toggleTick(s, () => refresh()); } }, seen ? 'Log another sighting' : 'I saw one'),
      !seen && h('button', { class: 'btn alt', onclick: () => openSightingSheet(id) }, 'Add details'),
      seen && h('button', { class: 'btn alt', onclick: () => toggleTick(s, () => refresh()) }, 'Remove from my journal')),
    s.description && h('p', { style: { marginTop: '18px' } }, s.description),
    s.descriptionSourceUrl && h('p', { class: 'credit' }, /wikipedia\.org/.test(s.descriptionSourceUrl) ? 'Source: Wikipedia, CC BY-SA 4.0 ' : `Summarised from ${new URL(s.descriptionSourceUrl).hostname.replace(/^www\./, '')} `, h('a', { href: s.descriptionSourceUrl, target: '_blank', rel: 'noopener' }, 'Open source page')),
    lookalikes.length > 0 && [h('h2', null, 'Easily confused with'),
      ...lookalikes.map((l) => h('div', { class: 'look' },
        h('a', { role: 'link', tabindex: '0', onclick: () => { location.hash = '#/species/' + l.other.id; } }, l.other.commonName), ': ', l.note,
        h('div', { class: 'credit' }, 'Sources: ', h('a', { href: l.srcSelf, target: '_blank', rel: 'noopener' }, s.commonName), ', ', h('a', { href: l.src, target: '_blank', rel: 'noopener' }, l.other.commonName))))],
    h('h2', null, 'Your sightings'),
    seen ? mine.map((x) => h('button', { class: 'item', style: { display: 'flex', width: '100%', background: 'none', border: 0, borderBottom: '1px dashed var(--outline-v)', padding: '12px 0', textAlign: 'left', justifyContent: 'space-between', gap: '10px' }, onclick: () => openSightingSheet(id, x), 'aria-label': 'Edit sighting ' + fmtDateTime(x.timestamp) },
      h('span', null, h('div', { style: { fontWeight: 600 } }, fmtDateTime(x.timestamp) + (x.count > 1 ? ` · ${x.count} seen` : '')),
        x.place && h('div', { class: 'muted', style: { fontSize: '.86rem' } }, x.place), x.note && h('div', { class: 'muted', style: { fontSize: '.86rem' } }, x.note)),
      icon('chevronr')))
      : h('p', { class: 'muted' }, 'Not seen yet.'),
    isLocationSensitive(s) && h('div', { class: 'notice' }, 'To protect rhinos from poachers, their sightings never record a location or a note.'));
  return h('div', null, appBar(s.commonName, star), body);
}
