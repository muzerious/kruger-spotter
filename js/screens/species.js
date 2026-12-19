import { photoFocus } from '../photofocus.js';
import { h, add, clear, icon, starIcon, matchesQuery } from '../util.js';
import { D, RARITY_LABEL, rarityIdx, IUCN } from '../data.js';
import { GROUPS, groupsFor, inGroup, OTHER } from '../groups.js';
import { S, counts, isWished, addSighting, deleteSpecies, toggleWish, needsConfirmToClear, setField } from '../store.js';
import { confirmDialog, toast } from '../ui.js';

// Filter state lives for the session, so coming back from a species page keeps your place.
export const F = { cat: null, group: null, wish: false, unseen: false, seen: false, q: '' };
const PAGE = 60;

/** Common name, or the kind of animal it is ("cat" finds the Cats group), or the scientific name once a word is 4+ letters, so short words don't hit Latin names. */
function searchHit(s, q) {
  // "Antlion" is one word, so also match it as "ant lion".
  if (matchesQuery(q, s.commonName, s.id === 'antlion' ? 'ant lion' : '')) return true;
  if (GROUPS.some((g) => g.cat === s.categoryId && matchesQuery(q, g.label) && inGroup(s, g.id))) return true;
  return q.trim().split(/\s+/).every((t) => t.length >= 4) && matchesQuery(q, s.scientificName);
}

export function thumb(s, cls = '') {
  return h('img', { class: 'thumb ' + cls, style: photoFocus(s.id), src: 'assets/' + s.image.file, alt: '', loading: 'lazy', decoding: 'async', width: 56, height: 56 });
}

export function rarityText(s) { return rarityIdx(s.rarity) >= 2 ? RARITY_LABEL[s.rarity] : ''; }
export function iucnTag(s) {
  const i = IUCN[s.iucn];
  return i ? h('span', { class: 'iucn', 'aria-label': 'IUCN Red List status: ' + i[0] }, h('i', { style: { background: i[1] } }), i[0]) : null;
}

/** Ticks or un-ticks one species. Quick tick = one sighting now. */
export async function toggleTick(s, after) {
  const n = counts().get(s.id) || 0;
  if (n === 0) {
    addSighting(s.id, {}, { render: false });
    toast(`Ticked ${s.commonName}`);
  } else {
    if (needsConfirmToClear(s.id)) {
      const ok = await confirmDialog({ title: `Remove ${s.commonName}?`, body: 'This removes it from your journal, with all the sightings you logged. It cannot be undone.', ok: 'Remove' });
      if (!ok) return;
    }
    deleteSpecies(s.id, { render: false });
  }
  after?.();
}

let focusSearch = false;
/** Home's "Add sighting": open the list unfiltered with the search box ready. */
export function openAddSighting() {
  Object.assign(F, { cat: null, group: null, wish: false, unseen: false, seen: false, q: '' });
  focusSearch = true;
  location.hash = '#/species';
}

export function SpeciesScreen() {
  const root = h('div');
  const header = h('div');
  const list = h('div', { role: 'list' });
  const sentinel = h('div', { style: { height: '1px' } });
  root.append(header, list, sentinel);
  let items = [], shown = 0, io;

  const matches = (s, seen) => {
    if (F.cat && s.categoryId !== F.cat) return false;
    if (F.group && !inGroup(s, F.group)) return false;
    if (F.wish && !isWished(s.id)) return false;
    if (F.unseen && seen.has(s.id)) return false;
    if (F.seen && !seen.has(s.id)) return false;
    if (F.q && !searchHit(s, F.q)) return false;
    return true;
  };

  function paintRow(el, s) {
    const seenN = counts().get(s.id) || 0;
    const on = seenN > 0;
    const ring = el.querySelector('.ring');
    ring.classList.toggle('on', on);
    ring.setAttribute('aria-label', (on ? 'Seen: ' : 'I have seen ') + s.commonName);
    ring.setAttribute('aria-pressed', on ? 'true' : 'false');
    ring.replaceChildren(on ? icon('check') : '');
    const star = el.querySelector('.star');
    star.hidden = on;
    star.replaceChildren(starIcon(isWished(s.id)));
    star.setAttribute('aria-label', (isWished(s.id) ? 'Remove from want to see: ' : 'Want to see ') + s.commonName);
  }
  function row(s) {
    const el = h('div', { class: 'srow', role: 'listitem', 'data-id': s.id },
      thumb(s),
      h('div', { class: 'sbody' }, h('div', { class: 'sname' }, s.commonName), h('div', { class: 'ssci' }, s.scientificName),
        IUCN[s.iucn] && h('div', { class: 'srar' }, iucnTag(s))),
      h('button', { class: 'star', onclick: (e) => { e.stopPropagation(); toggleWish(s.id, { render: false }); if (!S.starHintDismissed) { S.starHintDismissed = true; list.querySelector('.starhint')?.remove(); } paintRow(el, s); if (F.wish) refresh(); } }),
      h('button', { class: 'ring', onclick: (e) => { e.stopPropagation(); toggleTick(s, () => { paintRow(el, s); updateSub(); if (F.unseen || F.seen) refresh(); }); } }));
    el.addEventListener('click', () => { location.hash = '#/species/' + s.id; });
    paintRow(el, s);
    return el;
  }
  function more() {
    const end = Math.min(items.length, shown + PAGE);
    const frag = document.createDocumentFragment();
    for (; shown < end; shown++) frag.append(row(items[shown]));
    list.append(frag);
  }
  const sub = h('p', { class: 'sub' });
  function updateSub() {
    const seen = counts();
    const scope = D.species.filter((s) => (!F.cat || s.categoryId === F.cat));
    sub.textContent = `${scope.filter((s) => seen.has(s.id)).length} of ${scope.length} seen. Tap the ring to tick.`;
  }
  function refresh() {
    const seen = counts();
    items = D.species.filter((s) => matches(s, seen));
    shown = 0;
    clear(list);
    if (!items.length) list.append(h('div', { class: 'empty' },
      F.wish && !F.q && !F.cat && !F.unseen && !F.seen ? 'Your wishlist is empty. Tap the star beside anything you hope to see.' : 'Nothing matches. Try a different name or clear the filters.'));
    if (!items.length && (F.q || F.cat || F.wish || F.seen || F.unseen)) list.append(h('div', { style: { textAlign: 'center' } }, h('button', { class: 'btn alt', onclick: () => { Object.assign(F, { cat: null, group: null, wish: false, unseen: false, seen: false, q: '' }); buildHeader(); refresh(); } }, 'Clear filters')));
    if (items.length && !S.starHintDismissed) list.append(h('div', { class: 'starhint', role: 'note' }, starIcon(false), h('span', null, 'Tap the star beside an animal to add it to Want to see.'),
      h('button', { class: 'iconbtn', 'aria-label': 'Dismiss star tip', onclick: () => setField('starHintDismissed', true) }, icon('close'))));
    more();
    updateSub();
  }
  function buildHeader() {
    // Rebuilding would jump each chip row back to the start, so keep its position and make sure the chosen chip shows.
    const scrolls = [...header.querySelectorAll('.chips')].map((c) => c.scrollLeft);
    clear(header);
    requestAnimationFrame(() => header.querySelectorAll('.chips').forEach((c, i) => {
      c.scrollLeft = scrolls[i] || 0;
      const on = c.querySelector('.chip.on');
      if (!on) return;
      const box = c.getBoundingClientRect(), chipBox = on.getBoundingClientRect();
      if (chipBox.left < box.left + 20) c.scrollLeft -= box.left + 20 - chipBox.left;
      else if (chipBox.right > box.right - 20) c.scrollLeft += chipBox.right - (box.right - 20);
    }));
    const chip = (label, on, fn) => h('button', { class: 'chip' + (on ? ' on' : ''), 'aria-pressed': on ? 'true' : 'false', onclick: fn }, label);
    const catChips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Categories' },
      ...D.cats.map((c) => chip(c.id === 'plants' ? 'Trees & plants' : c.name, F.cat === c.id, () => { F.cat = F.cat === c.id ? null : c.id; F.group = null; buildHeader(); refresh(); })));
    const gs = F.cat ? groupsFor(F.cat) : [];
    const groupChips = gs.length ? h('div', { class: 'chips', role: 'group', 'aria-label': 'Groups' },
      ...gs.map((g) => chip(g.label, F.group === g.id, () => { F.group = F.group === g.id ? null : g.id; buildHeader(); refresh(); })),
      chip('Everything else', F.group === OTHER, () => { F.group = F.group === OTHER ? null : OTHER; buildHeader(); refresh(); })) : null;
    const status = (label, key) => chip(label, key ? F[key] : !F.wish && !F.seen && !F.unseen, () => { const on = key && !F[key]; F.wish = F.seen = F.unseen = false; if (on) F[key] = true; buildHeader(); refresh(); });
    // One pick from four, shaped unlike the category chips so the two filters don't read as the same thing.
    const want = status([starIcon(true), 'Want'], 'wish');
    want.setAttribute('aria-label', 'Want to see');
    const statusBar = h('div', { class: 'statusbar', role: 'group', 'aria-label': 'Seen status' }, status('All', null), status('Seen', 'seen'), status('Unseen', 'unseen'), want);
    const input = h('input', { type: 'search', placeholder: 'Search species', 'aria-label': 'Search species', value: F.q, autocomplete: 'off', autocapitalize: 'off' });
    let t = 0;
    input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { F.q = input.value; refresh(); }, 120); });
    add(header, [
      h('h1', null, F.cat ? (F.cat === 'plants' ? 'Trees & plants' : D.catName[F.cat]) : 'Species'), sub,
      h('label', { class: 'search' }, icon('search'), input), statusBar, catChips, groupChips]);
  }
  buildHeader();
  refresh();
  if (focusSearch) { focusSearch = false; setTimeout(() => header.querySelector('input').focus(), 0); }
  io = new IntersectionObserver((e) => { if (e[0].isIntersecting && shown < items.length) more(); }, { root: document.getElementById('screen'), rootMargin: '600px' });
  io.observe(sentinel);
  return root;
}
