import { h, clear, icon } from './util.js';
import { loadData } from './data.js';
import { initStore, onChange } from './store.js';
import { setRefresh } from './nav.js';
import { HomeScreen } from './screens/home.js';
import { SpeciesScreen } from './screens/species.js';
import { DetailScreen } from './screens/detail.js';
import { MapScreen } from './screens/map.js';
import { BadgesScreen } from './screens/badges.js';
import { ProfileScreen } from './screens/profile.js';
import { TripScreen } from './screens/trip.js';
import { CheckInScreen } from './screens/checkin.js';
import { SettingsScreen } from './screens/settings.js';
import './ui.js';

const TABS = [['home', 'Home', 'home'], ['species', 'Species', 'list'], ['map', 'Map', 'place'], ['badges', 'Badges', 'rosette'], ['profile', 'Profile', 'person']];
const screen = document.getElementById('screen');
const tabs = document.getElementById('tabs');

const ROUTES = [
  [/^#\/home$/, 'home', () => HomeScreen()],
  [/^#\/species$/, 'species', () => SpeciesScreen()],
  [/^#\/species\/([^/]+)$/, null, (m) => DetailScreen(decodeURIComponent(m[1]))],
  [/^#\/map$/, 'map', () => MapScreen()],
  [/^#\/badges$/, 'badges', () => BadgesScreen()],
  [/^#\/profile$/, 'profile', () => ProfileScreen()],
  [/^#\/trip\/(\d+)$/, null, (m) => TripScreen(m[1])],
  [/^#\/checkin$/, null, () => CheckInScreen()],
  [/^#\/settings$/, null, () => SettingsScreen()],
];
const scrollAt = new Map();
let current = null;

function buildTabs(active) {
  clear(tabs);
  TABS.forEach(([id, label, ic]) => tabs.append(h('a', { href: '#/' + id, class: id === active ? 'on' : '', 'aria-current': id === active ? 'page' : null },
    h('span', { class: 'pill' }, icon(ic)), label)));
}

function render(keepScroll) {
  const hash = location.hash || '#/home';
  if (current && !keepScroll) scrollAt.set(current, screen.scrollTop);
  const top = keepScroll ? screen.scrollTop : (scrollAt.get(hash) || 0);
  let match = null;
  for (const [re, tab, fn] of ROUTES) { const m = hash.match(re); if (m) { match = { tab, fn, m }; break; } }
  if (!match) { location.replace('#/home'); return; }
  clear(screen);
  screen.className = match.tab === 'map' ? 'map' : '';
  screen.append(match.fn(match.m));
  tabs.classList.toggle('hide', !match.tab);
  if (match.tab) buildTabs(match.tab);
  current = hash;
  screen.scrollTop = top;
  if (!keepScroll && !scrollAt.has(hash)) screen.scrollTop = 0;
}
const refresh = () => render(true);
setRefresh(refresh);
window.addEventListener('hashchange', () => render(false));
window.addEventListener('ks-refresh', refresh);
onChange(refresh);

(async () => {
  try {
    await loadData();
  } catch (e) {
    screen.append(h('p', null, 'Could not load the demo data. If you opened this file directly, serve the folder with a local web server instead (for example: python -m http.server).'));
    return;
  }
  initStore();
  render(false);
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
