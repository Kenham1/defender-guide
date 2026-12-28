/*
  App shell: start-up, routing between screens, repair mode, theme, update prompt.
  Screens live in js/screens/. Each one exports:
    title            text for the browser title
    tab              which bottom tab is highlighted
    render(ctx)      returns the screen's HTML (may be async)
    mount(root, ctx) optional, wires up buttons after the HTML is on the page
*/

import * as db from './db.js';
import { icon, toast, daysBetween } from './ui.js';
import { initOffline, applyUpdate, requestPersistence, swState } from './offline.js';
import home from './screens/home.js';
import more from './screens/more.js';
import readiness from './screens/readiness.js';
import vehicle from './screens/vehicle.js';
import help from './screens/help.js';
import diagnose from './screens/diagnose.js';
import contentcheck from './screens/contentcheck.js';
import { placeholder } from './screens/placeholder.js';

const STALE_AFTER_DAYS = 21;

const ROUTES = {
  home,
  more,
  ready: readiness,
  vehicle,
  help,
  diagnose,
  content: contentcheck,
  jobs: placeholder({
    title: 'Jobs', tab: 'jobs', stage: 3,
    summary: 'Pick a job and work through it one step at a time, with Next, Back and Stuck buttons.',
    points: [
      'Tools, parts, time, difficulty and safety before step 1',
      'A "what do you actually have with you?" check',
      'Progress saved so you can resume later'
    ]
  }),
  notes: placeholder({
    title: 'Job notes', tab: 'notes', stage: 7,
    summary: 'What you have established, what you have ruled out, the tools and parts you have, and the steps done.',
    points: [
      'Photos stored on the device',
      '"Copy job summary" for pasting into an AI chat when you have signal',
      'A field to paste useful answers back in'
    ]
  }),
  log: placeholder({
    title: 'Service log', tab: 'more', stage: 7,
    summary: 'Date, mileage and work done, with a "due next" view.',
    points: []
  }),
  values: placeholder({
    title: 'Verified values', tab: 'more', stage: 7,
    summary: 'Torques, clearances, capacities and part numbers typed in from your paper manual. They replace every UNVERIFIED figure in the guide.',
    points: []
  }),
  backup: placeholder({
    title: 'Backup', tab: 'more', stage: 7,
    summary: 'Export your notes, log and verified values to a file in Files or iCloud, and import them again.',
    points: []
  }),
  glossary: placeholder({
    title: 'Glossary', tab: 'more', stage: 4,
    summary: 'Plain-English meanings for workshop terms.',
    points: []
  })
};

const state = {
  mode: 'bush',
  theme: 'dark',
  staleAfterDays: STALE_AFTER_DAYS,
  daysSinceOpened: null,
  dataClearedNotice: false,
  updateVersion: null
};

const main = document.getElementById('main');
let renderToken = 0;

const ctx = {
  state,
  params: [],   // the parts of the address after the screen name, e.g. #/diagnose/cause/a/b -> ['cause', 'a', 'b']
  query: {},    // anything after "?" in the address
  fresh: true,  // true when the address has changed since the last draw
  rerender: () => render(),
  navigate: (route) => {
    try { window.location.hash = '#/' + route; } catch (e) { render(route); }
  }
};

function safeDecode(part) {
  try { return decodeURIComponent(part); } catch (e) { return part; }
}

/* Reads the address, e.g. "#/diagnose/cause/air-in-fuel/main-tank-empty?go=test". */
function parseAddress(forcedRoute) {
  let hash = '';
  try { hash = window.location.hash || ''; } catch (e) { hash = ''; }
  if (forcedRoute) hash = '#/' + forcedRoute;
  const [path, queryString = ''] = hash.replace(/^#\/?/, '').split('?');
  const parts = path.split('/').filter(Boolean).map(safeDecode);
  const known = !!ROUTES[parts[0]];
  const query = {};
  for (const pair of queryString.split('&').filter(Boolean)) {
    const [key, value = ''] = pair.split('=');
    query[safeDecode(key)] = safeDecode(value);
  }
  return { name: known ? parts[0] : 'home', params: known ? parts.slice(1) : [], query, path: known ? parts.join('/') : 'home' };
}

function currentRoute() {
  return parseAddress().name;
}

async function render(forcedRoute) {
  const address = parseAddress(forcedRoute);
  const screen = ROUTES[address.name];
  const token = ++renderToken;
  ctx.params = address.params;
  ctx.query = address.query;
  ctx.fresh = address.path !== lastPath;
  let markup;
  try {
    markup = await screen.render(ctx);
  } catch (e) {
    console.error(e);
    markup = `<h1>Something went wrong</h1>
      <p>This screen could not be shown. The rest of the guide still works.</p>
      <p class="mono">${String(e && e.message || e).replace(/</g, '&lt;')}</p>
      <a class="btn btn-secondary" href="#/home">Back to Home</a>`;
  }
  if (token !== renderToken) return; // a newer render has started
  main.innerHTML = `<div class="screen">${markup}</div>`;
  if (ctx.fresh) main.scrollTop = 0;
  lastPath = address.path;
  if (screen.mount) {
    try { await screen.mount(main, ctx); } catch (e) { console.error(e); }
  }
  document.title = screen.title + ' · Defender 110 Field Guide';
  for (const link of document.querySelectorAll('.tabbar a')) {
    if (link.dataset.tab === screen.tab) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}
let lastPath = null;

/* True when the screen on show has a box you may be typing in. */
function typingScreen() {
  const screen = ROUTES[currentRoute()];
  const address = parseAddress();
  return typeof screen.hasForm === 'function'
    ? screen.hasForm({ ...ctx, params: address.params, query: address.query })
    : !!screen.hasForm;
}

/* ---------- repair mode ---------- */

function applyMode() {
  document.documentElement.dataset.mode = state.mode;
  for (const button of document.querySelectorAll('.mode-btn')) {
    button.setAttribute('aria-pressed', String(button.dataset.mode === state.mode));
  }
}

async function setMode(mode) {
  if (mode !== 'bush' && mode !== 'workshop') return;
  state.mode = mode;
  applyMode();
  await db.setValue('settings', 'mode', mode);
  toast(mode === 'bush'
    ? 'Bush mode: minimum-tool temporary fixes.'
    : 'Workshop mode: the full correct repair.');
  if (!typingScreen()) render(); // never wipe a form you are typing in
}

/* ---------- theme ---------- */

function applyTheme() {
  document.documentElement.dataset.theme = state.theme;
  const button = document.getElementById('theme-btn');
  const toSunlight = state.theme === 'dark';
  button.innerHTML = icon(toSunlight ? 'sun' : 'moon', 24);
  button.setAttribute('aria-label', toSunlight ? 'Switch to sunlight mode' : 'Switch to dark mode');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', state.theme === 'dark' ? '#10130f' : '#ffffff');
}

async function toggleTheme() {
  state.theme = state.theme === 'dark' ? 'sunlight' : 'dark';
  applyTheme();
  await db.setValue('settings', 'theme', state.theme);
  toast(state.theme === 'sunlight' ? 'Sunlight mode: high contrast.' : 'Dark mode.');
}

/* ---------- update prompt ---------- */

function showUpdateBar(version) {
  state.updateVersion = version;
  document.getElementById('update-text').textContent = version
    ? `Update available: version ${version} has downloaded.`
    : 'Update available: a new version has downloaded.';
  document.getElementById('update-bar').hidden = false;
}

/* ---------- first run, last opened, cleared-data detection ---------- */

async function recordOpening() {
  const now = Date.now();
  const firstRun = await db.getValue('meta', 'firstRun');
  const lastOpened = await db.getValue('meta', 'lastOpened');

  // A second, independent marker kept beside the offline files. If it is
  // there but the notes store is empty, the notes store has been cleared.
  let markerCache = null;
  let marker = null;
  try {
    markerCache = await caches.open('d110-marker');
    const hit = await markerCache.match('first-run');
    if (hit) marker = await hit.text();
  } catch (e) { markerCache = null; }

  if (!firstRun) {
    if (marker && db.storageState.mode === 'indexeddb') {
      await db.setValue('meta', 'dataClearedNotice', now);
    }
    await db.setValue('meta', 'firstRun', now);
    if (markerCache && !marker) {
      try { await markerCache.put('first-run', new Response(String(now))); } catch (e) { /* ignore */ }
    }
    requestPersistence(); // ask once on first run; re-checked on the readiness screen
  }

  state.dataClearedNotice = !!(await db.getValue('meta', 'dataClearedNotice'));
  if (lastOpened) state.daysSinceOpened = daysBetween(lastOpened, now);
  await db.setValue('meta', 'lastOpened', now);
}

/* Re-draw only the screens that show offline status, so a form you are
   typing in is never wiped by a background change. */
function refreshStatusScreens() {
  if (['home', 'ready', 'more'].includes(currentRoute())) render();
}

/* ---------- start ---------- */

async function start() {
  for (const holder of document.querySelectorAll('[data-icon]')) {
    holder.innerHTML = icon(holder.dataset.icon, 24);
  }

  await db.ready();
  state.mode = await db.getValue('settings', 'mode', 'bush');
  state.theme = await db.getValue('settings', 'theme', 'dark');
  applyMode();
  applyTheme();
  await recordOpening();

  for (const button of document.querySelectorAll('.mode-btn')) {
    button.addEventListener('click', () => setMode(button.dataset.mode));
  }
  document.getElementById('theme-btn').addEventListener('click', toggleTheme);
  document.getElementById('update-now').addEventListener('click', () => {
    document.getElementById('update-text').textContent = 'Updating…';
    if (!applyUpdate()) toast('No update is waiting.');
  });
  document.getElementById('update-later').addEventListener('click', () => {
    document.getElementById('update-bar').hidden = true;
    toast('The update will be offered again next time you open the guide.');
  });

  window.addEventListener('hashchange', () => render());
  await render();

  await initOffline({
    onUpdateReady: (version) => showUpdateBar(version),
    onChange: refreshStatusScreens,
    onDownloadFailed: (hadWorkingVersion) => {
      toast(hadWorkingVersion
        ? 'A new version could not be fully downloaded. Still using the current version.'
        : 'The guide could not be fully downloaded. Check your connection and reopen it.');
      refreshStatusScreens();
    }
  });
  swState.settled = true;
  refreshStatusScreens();
}

start();
