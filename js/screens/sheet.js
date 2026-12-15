// The log / edit sighting bottom sheet. Rhino sightings never take a place or a note.
import { h, icon, toLocalInput } from '../util.js';
import { D, isLocationSensitive } from '../data.js';
import { S, addSighting, updateSighting, deleteSighting } from '../store.js';
import { openLayer, confirmDialog, toast } from '../ui.js';

export function openSightingSheet(speciesId, existing) {
  const sp = D.byId.get(speciesId);
  const sensitive = isLocationSensitive(sp);
  let count = existing?.count || 1;
  const countIn = h('input', { type: 'number', inputmode: 'numeric', min: '1', max: '999', value: String(count), 'aria-label': 'How many' });
  const setCount = (n) => { count = Math.min(999, Math.max(1, n || 1)); countIn.value = String(count); };
  countIn.addEventListener('change', () => setCount(parseInt(countIn.value, 10)));
  const when = h('input', { type: 'datetime-local', value: toLocalInput(existing?.timestamp ?? Date.now()), 'aria-label': 'Date and time' });
  const place = h('input', { type: 'text', placeholder: 'Camp, road or waterhole', value: existing?.place || '', maxlength: '80', 'aria-label': 'Where' });
  const note = h('textarea', { placeholder: 'What was it doing?', maxlength: '300', rows: '3', 'aria-label': 'Note' }, existing?.note || '');

  const save = () => {
    setCount(parseInt(countIn.value, 10));
    const ts = when.value ? new Date(when.value).getTime() : Date.now();
    const data = { ts: Math.min(ts, Date.now() + 60000), count, place: place.value, note: note.value };
    if (existing) updateSighting(existing.id, data); else addSighting(speciesId, data);
    close();
    toast(existing ? 'Sighting saved' : `Logged ${sp.commonName}`);
  };
  const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-label': existing ? 'Edit sighting' : 'Log a sighting' },
    h('h3', null, existing ? 'Edit sighting' : 'Log a sighting'),
    h('p', { class: 'muted', style: { margin: '2px 0 0' } }, sp.commonName),
    h('div', { class: 'field' }, h('label', null, 'How many'),
      h('div', { class: 'stepper' },
        h('button', { type: 'button', 'aria-label': 'Fewer', onclick: () => setCount(count - 1) }, '\u2212'), countIn,
        h('button', { type: 'button', 'aria-label': 'More', onclick: () => setCount(count + 1) }, '+'))),
    h('div', { class: 'field' }, h('label', null, 'When'), when),
    sensitive
      ? h('div', { class: 'notice' }, 'To protect rhinos from poachers, their sightings never record a location or a note.')
      : [h('div', { class: 'field' }, h('label', null, 'Where'), place), h('div', { class: 'field' }, h('label', null, 'Note'), note)],
    h('div', { class: 'pills' },
      h('button', { class: 'btn', onclick: save }, 'Save sighting'),
      h('button', { class: 'btn alt', onclick: () => close() }, 'Cancel'),
      existing && h('button', { class: 'btn danger', onclick: async () => {
        if (await confirmDialog({ title: 'Delete this sighting?', body: 'This removes it from your journal. It cannot be undone.', ok: 'Delete' })) { deleteSighting(existing.id); close(); }
      } }, 'Delete this sighting')));
  const close = openLayer(sheet);
}
