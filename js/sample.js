// A made-up journal so a tester can see the app with some history in it. No rhinos, by design.
import { D, rarityIdx } from './data.js';

function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function sampleJournal() {
  const rand = rng(7);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const at = (daysAgo, hour, min = 0) => { const d = new Date(today); d.setDate(d.getDate() - daysAgo); d.setHours(hour, min, 0, 0); return d.getTime(); };
  const byName = new Map(D.species.map((s) => [s.commonName.toLowerCase(), s.id]));
  const notRhino = (s) => s.family !== 'Rhinocerotidae' && !(s.tags || []).includes('big5:rhino');

  const headliners = ['Lion', 'Leopard', 'African Elephant', 'Cape Buffalo', 'Cheetah', 'Impala', 'Plains Zebra', 'Giraffe', 'African Wild Dog',
    'Hippopotamus', 'Common Warthog', 'Greater Kudu', 'Blue Wildebeest', 'Vervet Monkey', 'Chacma Baboon', 'Waterbuck', 'Nile Crocodile',
    'Lilac-breasted Roller', 'African Fish-Eagle', 'African Baobab', 'Marula', 'Sycamore Fig', 'Leadwood', 'Fever Tree']
    .map((n) => byName.get(n.toLowerCase())).filter(Boolean);
  const used = new Set(headliners);
  const pool = (cat, n) => {
    const rows = D.species.filter((s) => s.categoryId === cat && rarityIdx(s.rarity) <= 1 && !used.has(s.id) && notRhino(s));
    for (let i = rows.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [rows[i], rows[j]] = [rows[j], rows[i]]; }
    const take = rows.slice(0, n).map((s) => s.id);
    take.forEach((id) => used.add(id));
    return take;
  };

  const sightings = [];
  let id = 1;
  const add = (speciesId, timestamp, count = 1) => sightings.push({ id: id++, speciesId, timestamp, count, place: null, note: null });

  // Earlier trips carry most of the list.
  const older = [...headliners.slice(0, 14), ...pool('mammals', 22), ...pool('birds', 60), ...pool('reptiles', 10), ...pool('insects', 6), ...pool('plants', 8)];
  older.forEach((sp, k) => add(sp, k % 2 ? at(120 - (k % 4), 7 + (k % 9), k % 60) : at(60 - (k % 4), 7 + (k % 9), k % 60), 1 + (k % 3)));

  // The headline trip: a long weekend in the south.
  const trip = [...headliners, ...pool('birds', 10)];
  trip.forEach((sp, k) => {
    const day = Math.floor((k * 3) / trip.length);
    let count = 1 + (k % 4);
    const name = D.byId.get(sp).commonName;
    if (name === 'African Elephant') count = 12;
    if (name === 'Cape Buffalo') count = 60;
    add(sp, at(10 - day, 6 + (k % Math.ceil(trip.length / 3)), k % 50), count);
  });

  const trips = [
    { id: 9001, name: 'Easter in the north', start: at(122, 5), end: at(117, 18) },
    { id: 9002, name: 'Winter drive', start: at(62, 5), end: at(57, 18) },
    { id: 9003, name: 'Skukuza weekend', start: at(10, 5), end: at(8, 19) },
  ];
  const visits = [['kruger_gate', 10, 7], ['skukuza', 10, 10], ['nkuhlu', 9, 12], ['lower_sabie', 9, 15], ['afsaal', 8, 11],
    ['satara', 60, 12], ['olifants', 59, 12], ['letaba', 58, 12], ['orpen', 57, 12], ['phalaborwa_gate', 122, 12], ['mopani', 121, 12],
    ['shingwedzi', 120, 12], ['punda_maria', 119, 12], ['berg_en_dal', 61, 12]];
  const checkIns = visits.filter(([p]) => D.placeById.has(p)).map(([p, d, hr]) => ({ placeId: p, ts: at(d, hr) }));

  const seen = new Set(sightings.map((s) => s.speciesId));
  const wishlist = ['aardvark', 'temminck-s-ground-pangolin', 'serval', 'southern-ground-hornbill', 'pel-s-fishing-owl'].filter((x) => D.byId.has(x) && !seen.has(x));
  return { name: 'Sample journal', sightings, trips, checkIns, wishlist, earned: {} };
}
