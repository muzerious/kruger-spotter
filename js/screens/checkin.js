import { h, fmtDate } from '../util.js';
import { D, PLACE_TYPE_LABEL, placeLabel } from '../data.js';
import { S, checkIn, lastVisit } from '../store.js';
import { toast } from '../ui.js';
import { appBar } from './chrome.js';

export function CheckInScreen() {
  const body = h('div', { class: 'pagebody' },
    h('p', null, 'In the Android app, Check in reads your phone\u2019s GPS and only works when you are within range of a camp, gate or site. This demo lets you pretend you are there, so you can see how stamps are earned.'));
  for (const type of ['camp', 'gate', 'picnic', 'viewpoint', 'landmark']) {
    body.append(h('h2', null, PLACE_TYPE_LABEL[type]));
    for (const p of D.places.filter((x) => x.type === type)) {
      const last = lastVisit(p.id);
      body.append(h('div', { class: 'passrow', style: { cursor: 'default' } },
        h('div', null, h('div', { class: 'sname' }, p.name), h('div', { class: 'muted', style: { fontSize: '.84rem' } }, placeLabel(p) + (last ? ' \u00B7 last ' + fmtDate(last) : ''))),
        h('button', { class: 'btn small', 'aria-label': 'Check in at ' + p.name, onclick: () => { const r = checkIn(p.id); toast(r.ok ? 'Checked in at ' + p.name : r.reason); } }, 'Check in')));
    }
  }
  return h('div', null, appBar('Check in'), body);
}
