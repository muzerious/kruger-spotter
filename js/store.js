// The journal, kept in this browser's localStorage. Nothing is sent anywhere.
import { D, isLocationSensitive } from './data.js';
import { evaluate, BADGES, tripContains } from './engine.js';

const KEY = 'kruger-spotter-web-v1';
const blank = () => ({
  v: 1, name: 'My field journal', sightings: [], wishlist: [], checkIns: [], trips: [], earned: {},
  theme: 'light', celebrate: true, tripPromptDismissed: false, demoNoteDismissed: false, nextId: 1,
});
function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) return { ...blank(), ...JSON.parse(raw) }; } catch (e) { /* private mode or bad data */ }
  return blank();
}
export const S = load();

let progress = new Map();
export const getProgress = () => progress;
const listeners = new Set();
const unlockListeners = new Set();
export const onChange = (f) => { listeners.add(f); return () => listeners.delete(f); };
export const onUnlock = (f) => { unlockListeners.add(f); };

function recompute(quiet) {
  progress = evaluate({ sightings: S.sightings, species: D.species, places: D.places, checkIns: S.checkIns, trips: S.trips });
  const newly = [];
  const latest = Math.max(0, ...S.sightings.map((s) => s.timestamp), ...S.checkIns.map((c) => c.ts)) || Date.now();
  for (const def of BADGES) {
    const done = progress.get(def.id).done;
    if (done && !S.earned[def.id]) { S.earned[def.id] = quiet ? latest : Date.now(); newly.push(def.id); }
    else if (!done && S.earned[def.id]) delete S.earned[def.id];
  }
  return newly;
}

/** Call after any change to S. render:false lets a screen update itself in place. */
export function commit({ render = true, quiet = false } = {}) {
  const newly = recompute(quiet);
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage full or blocked: the session still works */ }
  if (render) listeners.forEach((f) => f());
  if (newly.length && !quiet && S.celebrate) unlockListeners.forEach((f) => f(newly));
}
export function initStore() { recompute(true); applyTheme(); }

export function applyTheme() {
  const t = S.theme === 'system' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : S.theme;
  document.documentElement.dataset.theme = t;
  const m = document.querySelector('meta[name=theme-color]');
  if (m) m.content = { light: '#E4E0C8', dark: '#1B1912', night: '#080000' }[t];
}
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => { if (S.theme === 'system') applyTheme(); });

export function counts() {
  const m = new Map();
  for (const s of S.sightings) m.set(s.speciesId, (m.get(s.speciesId) || 0) + 1);
  return m;
}
export const isWished = (id) => S.wishlist.includes(id);

function clean(speciesId, o) {
  const sp = D.byId.get(speciesId);
  const sensitive = isLocationSensitive(sp);
  return {
    timestamp: o.ts ?? Date.now(),
    count: Math.min(999, Math.max(1, Math.round(o.count || 1))),
    place: sensitive ? null : (o.place || '').trim() || null,
    note: sensitive ? null : (o.note || '').trim() || null,
  };
}
export function addSighting(speciesId, o = {}, opts) {
  S.sightings.push({ id: S.nextId++, speciesId, ...clean(speciesId, o) });
  commit(opts);
}
export function updateSighting(id, o) {
  const s = S.sightings.find((x) => x.id === id);
  if (!s) return;
  Object.assign(s, clean(s.speciesId, o));
  commit();
}
export function deleteSighting(id, opts) { S.sightings = S.sightings.filter((x) => x.id !== id); commit(opts); }
export function deleteSpecies(speciesId, opts) { S.sightings = S.sightings.filter((x) => x.speciesId !== speciesId); commit(opts); }
export function toggleWish(id, opts) {
  S.wishlist = S.wishlist.includes(id) ? S.wishlist.filter((x) => x !== id) : [...S.wishlist, id];
  commit(opts);
}
/** A tick needs confirming before it is cleared when more than one sighting or any detail would be lost. */
export function needsConfirmToClear(speciesId) {
  const list = S.sightings.filter((s) => s.speciesId === speciesId);
  return list.length > 1 || list.some((s) => s.count > 1 || s.place || s.note);
}

export const activeTrip = () => S.trips.find((t) => t.end == null) || null;
export function tripSpeciesCount(t) {
  return new Set(S.sightings.filter((s) => tripContains(t, s.timestamp)).map((s) => s.speciesId)).size;
}
export function startTrip(name) {
  if (activeTrip()) return;
  S.trips.push({ id: S.nextId++, name: name.trim() || 'My trip', start: Date.now(), end: null });
  S.tripPromptDismissed = true;
  commit();
}
/** A visit added after the fact. Whole local days, never into the future, never overlapping another trip. Returns an error message, or null. */
export function addPastTrip(name, from, to) {
  if (!from || !to) return 'Pick both days.';
  if (to < from) return 'The last day is before the first day.';
  const start = new Date(from + 'T00:00:00').getTime();
  if (start > Date.now()) return 'The first day is in the future.';
  const end = Math.min(new Date(to + 'T23:59:59.999').getTime(), Date.now());
  const clash = S.trips.find((t) => t.start <= end && (t.end ?? Infinity) >= start);
  if (clash) return `Those days overlap your trip "${clash.name}".`;
  S.trips.push({ id: S.nextId++, name: name.trim() || 'Past trip', start, end });
  S.tripPromptDismissed = true;
  commit();
  return null;
}
export function endTrip(id) { const t = S.trips.find((x) => x.id === id); if (t) { t.end = Date.now(); commit(); } }
export function resumeTrip(id) { const t = S.trips.find((x) => x.id === id); if (t && !activeTrip()) { t.end = null; commit(); return true; } return false; }
export function deleteTrip(id) { S.trips = S.trips.filter((x) => x.id !== id); commit(); }

/** Once per place per trip, or per calendar day with no trip. */
export function checkIn(placeId) {
  const now = Date.now();
  const trip = activeTrip();
  const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
  const dup = S.checkIns.some((c) => c.placeId === placeId && (trip ? tripContains(trip, c.ts) : sameDay(c.ts, now)));
  if (dup) return { ok: false, reason: trip ? 'Already checked in here on this trip.' : 'Already checked in here today.' };
  S.checkIns.push({ placeId, ts: now });
  commit();
  return { ok: true };
}
export const lastVisit = (placeId) => Math.max(0, ...S.checkIns.filter((c) => c.placeId === placeId).map((c) => c.ts)) || null;

export function setField(k, v, opts) { S[k] = v; if (k === 'theme') applyTheme(); commit(opts); }
export function resetAll() {
  const keep = { theme: S.theme, celebrate: S.celebrate };
  for (const k of Object.keys(S)) delete S[k];
  Object.assign(S, blank(), keep);
  commit({ quiet: true });
}
export function replaceJournal(j) {
  const keep = { theme: S.theme, celebrate: S.celebrate };
  for (const k of Object.keys(S)) delete S[k];
  Object.assign(S, blank(), keep, j, { demoNoteDismissed: true, tripPromptDismissed: true });
  S.nextId = 1 + Math.max(0, ...S.sightings.map((x) => x.id), ...S.trips.map((x) => x.id));
  commit({ quiet: true });
}
