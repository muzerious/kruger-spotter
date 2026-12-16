// Shared pieces: toast, dialogs, stamps and the new-stamp pop-up.
import { h, clear, icon, starIcon } from './util.js';
import { BADGES } from './engine.js';
import { S, onUnlock } from './store.js';

const layer = () => document.getElementById('layer');

let toastTimer = 0;
export function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), 2400);
}

/** Puts a node in the layer on a scrim. Returns close(). */
export function openLayer(node, { mid = false, dismiss = true, onClose } = {}) {
  const scrim = h('div', { class: 'scrim' + (mid ? ' mid' : '') }, node);
  const opener = document.activeElement;
  const close = (result) => {
    document.removeEventListener('keydown', onKey);
    scrim.remove();
    if (opener && opener.focus) opener.focus();
    onClose?.(result);
  };
  const onKey = (e) => { if (e.key === 'Escape' && dismiss) close(); };
  document.addEventListener('keydown', onKey);
  if (dismiss) scrim.addEventListener('pointerdown', (e) => { if (e.target === scrim) close(); });
  layer().append(scrim);
  const first = node.querySelector('input,textarea,button');
  setTimeout(() => (first || node).focus?.(), 30);
  return close;
}

export function confirmDialog({ title, body, ok = 'OK', cancel = 'Cancel' }) {
  return new Promise((resolve) => {
    let result = false;
    const dlg = h('div', { class: 'dialog', role: 'alertdialog', 'aria-label': title, tabindex: '-1' },
      h('h3', null, title), body && h('p', null, body),
      h('div', { class: 'acts' },
        h('button', { class: 'tbtn', onclick: () => close() }, cancel),
        h('button', { class: 'tbtn', onclick: () => { result = true; close(); } }, ok)));
    const close = openLayer(dlg, { mid: true, onClose: () => resolve(result) });
  });
}
export function promptDialog({ title, label, value = '', ok = 'Save', placeholder = '' }) {
  return new Promise((resolve) => {
    let result = null;
    const input = h('input', { type: 'text', value, placeholder, 'aria-label': label || title, maxlength: '60' });
    const save = () => { result = input.value; close(); };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); });
    const dlg = h('div', { class: 'dialog', role: 'dialog', 'aria-label': title },
      h('h3', null, title), label && h('p', { class: 'muted' }, label), input,
      h('div', { class: 'acts' },
        h('button', { class: 'tbtn', onclick: () => close() }, 'Cancel'),
        h('button', { class: 'tbtn', onclick: save }, ok)));
    const close = openLayer(dlg, { mid: true, onClose: () => resolve(result) });
  });
}
/** Name and first and last day. `save` returns an error message to show, or null when done. */
export function pastTripDialog(save) {
  const day = (offset) => { const d = new Date(Date.now() - offset * 86400000); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const name = h('input', { type: 'text', maxlength: '60', placeholder: 'Trip name', 'aria-label': 'Trip name' });
  const from = h('input', { type: 'date', value: day(1), max: day(0), 'aria-label': 'First day' });
  const to = h('input', { type: 'date', value: day(1), max: day(0), 'aria-label': 'Last day' });
  from.addEventListener('change', () => { if (to.value < from.value) to.value = from.value; });
  const error = h('p', { class: 'accent', role: 'alert' });
  const dlg = h('div', { class: 'dialog', role: 'dialog', 'aria-label': 'Add a past trip' },
    h('h3', null, 'Add a past trip'), h('p', { class: 'muted' }, 'Sightings and check-ins dated on these days will be part of it.'), name,
    h('label', { class: 'field' }, h('span', { class: 'label' }, 'First day'), from), h('label', { class: 'field' }, h('span', { class: 'label' }, 'Last day'), to), error,
    h('div', { class: 'acts' },
      h('button', { class: 'tbtn', onclick: () => close() }, 'Cancel'),
      h('button', { class: 'tbtn', onclick: () => { const e = save(name.value, from.value, to.value); if (e) error.textContent = e; else close(); } }, 'Add trip')));
  const close = openLayer(dlg, { mid: true });
}

export function infoDialog({ title, nodes, ok = 'Close' }) {
  const dlg = h('div', { class: 'dialog', role: 'dialog', 'aria-label': title }, h('h3', null, title), nodes,
    h('div', { class: 'acts' }, h('button', { class: 'tbtn', onclick: () => close() }, ok)));
  const close = openLayer(dlg, { mid: true });
}

const NUMERALS = { 'species-10': '10', 'species-25': '25', 'species-50': '50', 'species-100': '100', 'species-250': '250' };
/** A stamp: solid double ring when earned, dashed when not; the woodcut picture is tinted by the ring colour. */
export function stamp(id, earned, { small = false, big = false } = {}) {
  const el = h('div', { class: 'stamp' + (earned ? ' on' : '') + (small ? ' sm' : '') + (big ? ' big' : ''), 'aria-hidden': 'true' });
  if (NUMERALS[id]) el.append(h('span', { class: 'num' }, NUMERALS[id]));
  else {
    const g = h('span', { class: 'g' });
    const url = `url(assets/badges/${id}.webp)`;
    g.style.webkitMaskImage = url;
    g.style.maskImage = url;
    el.append(g);
  }
  return el;
}

const queue = [];
let showing = false;
function nextStamp() {
  if (showing || !queue.length) return;
  showing = true;
  const def = BADGES.find((b) => b.id === queue.shift());
  const dlg = h('div', { class: 'dialog center', role: 'alertdialog', 'aria-label': 'New stamp: ' + def.name },
    h('div', { style: { display: 'flex', justifyContent: 'center', margin: '10px 0 14px' } }, stamp(def.id, true, { big: true })),
    h('h3', null, 'New stamp: ' + def.name), h('p', null, def.description),
    h('div', { class: 'acts', style: { justifyContent: 'center' } }, h('button', { class: 'tbtn', onclick: () => close() }, 'Nice')));
  const close = openLayer(dlg, { mid: true, onClose: () => { showing = false; setTimeout(nextStamp, 150); } });
}
onUnlock((ids) => { queue.push(...ids); nextStamp(); });

export { icon, starIcon };
