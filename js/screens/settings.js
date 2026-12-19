import { h, icon } from '../util.js';
import { S, setField, resetAll, replaceJournal } from '../store.js';
import { confirmDialog, toast } from '../ui.js';
import { sampleJournal } from '../sample.js';
import { appBar } from './chrome.js';

export function SettingsScreen() {
  const themes = [['system', 'System'], ['light', 'Light'], ['dark', 'Dark'], ['night', 'Night']];
  const body = h('div', { class: 'pagebody' },
    h('h2', { style: { marginTop: 0 } }, 'Theme'),
    h('div', { class: 'seg3', role: 'group', 'aria-label': 'Theme' }, ...themes.map(([id, label]) => h('button', { class: 'chip' + (S.theme === id ? ' on' : ''), 'aria-pressed': S.theme === id ? 'true' : 'false', onclick: () => setField('theme', id) }, label))),
    h('p', { class: 'muted', style: { fontSize: '.86rem' } }, 'Night is for night drives: only reds on near-black, to protect your night vision.'),
    h('label', { class: 'switch' }, h('span', null, 'Celebrate new stamps'), h('input', { type: 'checkbox', checked: S.celebrate, onchange: (e) => setField('celebrate', e.target.checked, { render: false }) })),
    h('h2', null, 'Your journal'),
    h('p', { class: 'muted' }, 'Everything you tick or log is stored in this browser only. Clearing the site data removes it.'),
    h('div', { class: 'pills' },
      h('button', { class: 'btn tonal', onclick: async () => { if (await confirmDialog({ title: 'Replace with a sample journal?', body: 'This swaps your current journal for made-up sightings, trips and check-ins.', ok: 'Replace' })) { replaceJournal(sampleJournal()); toast('Sample journal loaded'); } } }, 'Load a sample journal'),
      h('button', { class: 'btn danger', onclick: async () => { if (await confirmDialog({ title: 'Start again?', body: 'This deletes every sighting, trip and check-in in this browser.', ok: 'Delete everything' })) { resetAll(); toast('Journal cleared'); } } }, 'Clear my journal')),
    h('h2', null, 'About this demo'),
    h('p', null, 'This web demo mirrors the Kruger Spotter Android app so people without an Android phone can try its screens and flow. It uses the same species list, places, park map and stamps as the app.'),
    h('p', null, 'In the Android app, the year and trip cards, the life list as PDF and CSV, and trip maps are part of Plus, a one-time purchase that also removes ads. In this demo they are unlocked for everyone. The demo has no ads, no GPS (check-ins are pretend, so the trip map is plotted from check-ins) and no Drive sync.'),
    h('p', null, 'Rhino sightings never record a location or a note, here or in the app, because of poaching risk.'),
    h('h2', null, 'Credits'),
    h('p', null, 'Species photos are CC0, CC BY or CC BY-SA from iNaturalist; each photo\u2019s author and licence are shown on its species page. Descriptions come from Wikipedia (CC BY-SA 4.0), apart from a few summarised from the sources named on their species pages. Species records: iNaturalist. Park map: \u00A9 OpenStreetMap contributors (ODbL). Camp positions: SANParks. Other place positions: Wikidata, checked against OpenStreetMap. Conservation status: the global category on The IUCN Red List of Threatened Species (iucnredlist.org), shown for Near Threatened and above; IUCN is not affiliated with this app.'),
    h('p', { class: 'muted' }, 'Kruger Spotter is an independent app. It is not affiliated with, endorsed by or sponsored by South African National Parks (SANParks) or Kruger National Park.'));
  return h('div', null, appBar('Settings'), body);
}
