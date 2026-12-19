// Loads the app's own bundled data (copied from the Android assets by tools/build_web.py).
export const D = {};

export async function loadData() {
  const get = (f) => fetch('data/' + f).then((r) => { if (!r.ok) throw new Error(f); return r.json(); });
  const [seed, places, map, look] = await Promise.all([
    get('species_seed.json'), get('places.json'), get('map.json'), get('lookalikes.json'),
  ]);
  D.cats = seed.categories.slice().sort((a, b) => a.sortOrder - b.sortOrder);
  D.catName = Object.fromEntries(D.cats.map((c) => [c.id, c.name]));
  // A few photo credits arrive with HTML entities (for example &amp;), so decode them once here.
  const dec = (t) => { if (!t || !t.includes('&')) return t; const e = document.createElement('textarea'); e.innerHTML = t; return e.value; };
  seed.species.forEach((s) => { if (s.image) s.image.author = dec(s.image.author); });
  D.species = seed.species.slice().sort((a, b) => a.commonName.localeCompare(b.commonName));
  D.byId = new Map(D.species.map((s) => [s.id, s]));
  D.places = places.places;
  D.placeById = new Map(D.places.map((p) => [p.id, p]));
  D.map = map;
  D.look = look.pairs;
}

export const RARITY = ['COMMON', 'UNCOMMON', 'RARE', 'VERY_RARE'];
export const RARITY_LABEL = { COMMON: 'Common', UNCOMMON: 'Uncommon', RARE: 'Rare', VERY_RARE: 'Very rare' };
// Global IUCN Red List category, shown from Near Threatened up (IUCN places no restriction on the categories).
export const IUCN = { NT: ['Near Threatened', '#9bb81a'], VU: ['Vulnerable', '#e0b400'], EN: ['Endangered', '#fc7f3f'], CR: ['Critically Endangered', '#d81e05'], EW: ['Extinct in the Wild', '#542344'], EX: ['Extinct', '#000'] };
export const rarityIdx = (r) => Math.max(0, RARITY.indexOf(String(r || '').toUpperCase()));

/** Rhino sightings never carry a location or a note (poaching risk). */
export const isLocationSensitive = (s) => !!s && (s.family === 'Rhinocerotidae' || (s.tags || []).includes('big5:rhino'));

export const PLACE_TYPE_LABEL = { camp: 'Camps', gate: 'Gates', picnic: 'Picnic sites', viewpoint: 'Viewpoints, dams and hides', landmark: 'Landmarks' };
export const TIER_LABEL = { main: 'Main rest camp', satellite: 'Satellite camp', bushveld: 'Bushveld camp', bushlodge: 'Bush lodge', rustic: 'Rustic camp site' };
export function placeLabel(p) {
  if (p.type === 'camp') return TIER_LABEL[p.tier] || 'Rest camp';
  return { gate: 'Gate', picnic: 'Picnic site', viewpoint: 'Viewpoint, dam or hide', landmark: 'Landmark' }[p.type];
}
