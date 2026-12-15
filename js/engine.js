// Stamp rules, ported from BadgeEngine.kt and ParkTime.kt. Pure: works from the journal and the catalogue.
import { BADGES } from './badgedefs.js';
import { rarityIdx } from './data.js';

const PARK_LAT = -24.0, PARK_LON = 31.5;
const PARK_OFFSET_MS = 2 * 3600 * 1000; // Africa/Johannesburg has no daylight saving

/** The park's clock, as UTC getters on a shifted date. */
export const parkTime = (ts) => new Date(ts + PARK_OFFSET_MS);
export function campClosingMinutes(month) { // month 1..12
  if ([11, 12, 1, 2].includes(month)) return 18 * 60 + 30;
  if ([5, 6, 7].includes(month)) return 17 * 60 + 30;
  return 18 * 60;
}
export function isJustBeforeClosing(ts, minutes) {
  const t = parkTime(ts);
  const now = t.getUTCHours() * 60 + t.getUTCMinutes();
  const closes = campClosingMinutes(t.getUTCMonth() + 1);
  return now >= closes - minutes && now <= closes;
}
/** Sunset in the park on a date (year, month 1..12, day), from the standard solar position equations. */
export function sunsetMs(y, m, d) {
  const rad = Math.PI / 180;
  const day0 = Date.UTC(2000, 0, 1) / 86400000;
  const n = Math.floor(Date.UTC(y, m - 1, d) / 86400000) - day0 - PARK_LON / 360;
  const anomaly = (357.5291 + 0.98560028 * n) % 360;
  const centre = 1.9148 * Math.sin(anomaly * rad) + 0.02 * Math.sin(2 * anomaly * rad) + 0.0003 * Math.sin(3 * anomaly * rad);
  const longitude = (anomaly + centre + 180 + 102.9372) % 360;
  const transit = n + 0.0053 * Math.sin(anomaly * rad) - 0.0069 * Math.sin(2 * longitude * rad);
  const decl = Math.asin(Math.sin(longitude * rad) * Math.sin(23.44 * rad));
  const ha = Math.acos((Math.sin(-0.833 * rad) - Math.sin(PARK_LAT * rad) * Math.sin(decl)) / (Math.cos(PARK_LAT * rad) * Math.cos(decl))) / rad;
  return Date.UTC(2000, 0, 1, 12) + (transit + ha / 360) * 86400000;
}
export function isBeforeSunset(ts, minutes) {
  const t = parkTime(ts);
  const set = sunsetMs(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
  return ts >= set - minutes * 60000 && ts <= set;
}

const localDay = (ts) => { const d = new Date(ts); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
const dayNumber = (ts) => { const d = new Date(ts); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); };
const NIGHT_START = 20, NIGHT_END = 4;

export const tripContains = (trip, ts) => ts >= trip.start && (trip.end == null || ts <= trip.end);

/** Returns Map(badge id -> {current, target, done}). */
export function evaluate({ sightings, species, places, checkIns, trips }) {
  const byId = new Map(species.map((s) => [s.id, s]));
  const valid = sightings.filter((s) => byId.has(s.speciesId));
  const seen = new Set(valid.map((s) => s.speciesId));
  const placeById = new Map(places.map((p) => [p.id, p]));
  const visited = new Set(checkIns.map((c) => c.placeId).filter((id) => placeById.has(id)));

  const matching = (sel) => sel.kind === 'ids'
    ? species.filter((s) => sel.ids.has(s.id))
    : species.filter((s) => sel.families.has(s.family) && !sel.exclude.has(s.id));

  let perDay = null, streak = null, ofOne = null;
  const mostInADay = () => {
    if (perDay == null) {
      const m = new Map();
      for (const s of valid) { const k = localDay(s.timestamp); if (!m.has(k)) m.set(k, new Set()); m.get(k).add(s.speciesId); }
      perDay = Math.max(0, ...[...m.values()].map((x) => x.size));
    }
    return perDay;
  };
  const longestStreak = () => {
    if (streak == null) {
      const days = [...new Set(valid.map((s) => dayNumber(s.timestamp)))].sort((a, b) => a - b);
      let best = 0, run = 0, prev = null;
      for (const d of days) { run = prev != null && prev + 1 === d ? run + 1 : 1; best = Math.max(best, run); prev = d; }
      streak = best;
    }
    return streak;
  };
  const mostOfOne = () => {
    if (ofOne == null) {
      const m = new Map();
      for (const s of valid) m.set(s.speciesId, (m.get(s.speciesId) || 0) + 1);
      ofOne = Math.max(0, ...m.values());
    }
    return ofOne;
  };

  const out = new Map();
  const P = (cur, target) => ({ current: Math.min(cur, target), target, done: target > 0 && cur >= target });
  for (const def of BADGES) {
    const r = def.rule;
    let p;
    switch (r.t) {
      case 'distinct': p = P(seen.size, r.target); break;
      case 'category': p = P([...seen].filter((id) => byId.get(id).categoryId === r.categoryId).length, r.target); break;
      case 'collect': {
        const pool = matching(r.selector);
        const target = Math.max(1, r.target ?? pool.length);
        p = P(pool.filter((s) => seen.has(s.id)).length, target); break;
      }
      case 'slots': p = P(r.slots.filter((slot) => [...slot].some((id) => seen.has(id))).length, r.slots.length); break;
      case 'rare': p = P([...seen].filter((id) => rarityIdx(byId.get(id).rarity) >= 2).length, r.target); break;
      case 'perday': p = P(mostInADay(), r.target); break;
      case 'streak': p = P(longestStreak(), r.target); break;
      case 'early': p = P(valid.some((s) => new Date(s.timestamp).getHours() < r.hour) ? 1 : 0, 1); break;
      case 'night': p = P(valid.filter((s) => { const hr = new Date(s.timestamp).getHours(); return hr >= NIGHT_START || hr < NIGHT_END; }).length, r.target); break;
      case 'group': p = P(Math.max(0, ...valid.filter((s) => s.speciesId === r.speciesId).map((s) => s.count || 1)), r.min); break;
      case 'ofone': p = P(mostOfOne(), r.target); break;
      case 'placecount': {
        const pool = places.filter((x) => (r.type == null || x.type === r.type) && (r.tier == null || x.tier === r.tier));
        const target = Math.max(1, r.target ?? pool.length);
        p = P(pool.filter((x) => visited.has(x.id)).length, target); break;
      }
      case 'placeslots': p = P(r.slots.filter((slot) => [...slot].some((id) => visited.has(id))).length, r.slots.length); break;
      case 'earlycheckin': p = P(checkIns.some((c) => placeById.get(c.placeId)?.type === r.type && parkTime(c.ts).getUTCHours() < r.hour) ? 1 : 0, 1); break;
      case 'closing': p = P(checkIns.some((c) => placeById.get(c.placeId)?.type === 'camp' && isJustBeforeClosing(c.ts, r.minutes)) ? 1 : 0, 1); break;
      case 'sunset': p = P(valid.some((s) => isBeforeSunset(s.timestamp, r.minutes)) ? 1 : 0, 1); break;
      case 'speciesplace': p = P((seen.has(r.speciesId) ? 1 : 0) + (visited.has(r.placeId) ? 1 : 0), 2); break;
      case 'trip': {
        const done = trips.some((t) => t.end != null
          && checkIns.some((c) => placeById.has(c.placeId) && tripContains(t, c.ts))
          && new Set(valid.filter((s) => tripContains(t, s.timestamp)).map((s) => s.speciesId)).size >= r.minSpecies);
        p = P(done ? 1 : 0, 1); break;
      }
      default: p = P(0, 1);
    }
    out.set(def.id, p);
  }
  return out;
}
export { BADGES };
