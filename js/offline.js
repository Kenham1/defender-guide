/*
  Offline engine, page side.
  - registers the service worker (sw.js)
  - tells the app when a new version has downloaded and is waiting
  - runs the Offline readiness checks and the "Test offline" button
*/

import * as db from './db.js';
import { formatBytes } from './ui.js';

const sw = (() => {
  try { return navigator.serviceWorker || null; } catch (e) { return null; }
})();

export const swState = { supported: !!sw, error: null };

let registration = null;
let waitingWorker = null;
let updateRequested = false;
let reloading = false;
let handlers = {};

export async function initOffline(appHandlers = {}) {
  handlers = appHandlers;
  if (!sw) {
    swState.error = 'This browser view does not allow offline storage of the app.';
    return;
  }
  sw.addEventListener('controllerchange', () => {
    if (updateRequested && !reloading) {
      reloading = true;
      window.location.reload();
    } else if (handlers.onChange) {
      handlers.onChange();
    }
  });
  try {
    registration = await sw.register('sw.js', { scope: './' });
  } catch (e) {
    swState.error = 'The offline engine could not start: ' + String(e && e.message || e);
    return;
  }
  if (registration.waiting && sw.controller) {
    waitingWorker = registration.waiting;
    announceUpdate();
  }
  if (registration.installing) track(registration.installing);
  registration.addEventListener('updatefound', () => track(registration.installing));
}

function track(worker) {
  if (!worker) return;
  let reachedInstalled = worker.state === 'installed';
  worker.addEventListener('statechange', () => {
    if (worker.state === 'installed') {
      reachedInstalled = true;
      if (sw.controller) {
        waitingWorker = worker;
        announceUpdate();
      }
    } else if (worker.state === 'activated') {
      if (handlers.onChange) handlers.onChange();
    } else if (worker.state === 'redundant' && !reachedInstalled) {
      // A file was missing or the download was interrupted.
      if (handlers.onDownloadFailed) handlers.onDownloadFailed(!!sw.controller);
    }
  });
}

async function announceUpdate() {
  if (!handlers.onUpdateReady) return;
  const info = await getInfo(waitingWorker);
  handlers.onUpdateReady(info ? info.version : null);
}

/* Ask a service worker for its version and file list. */
export function getInfo(worker) {
  return new Promise((resolve) => {
    let target = worker;
    try {
      if (!target && sw) target = sw.controller || (registration && registration.active);
    } catch (e) { target = null; }
    if (!target) { resolve(null); return; }
    const channel = new MessageChannel();
    const timer = setTimeout(() => resolve(null), 4000);
    channel.port1.onmessage = (event) => { clearTimeout(timer); resolve(event.data); };
    try {
      target.postMessage({ type: 'GET_INFO' }, [channel.port2]);
    } catch (e) {
      clearTimeout(timer);
      resolve(null);
    }
  });
}

export function hasWaitingUpdate() {
  return !!waitingWorker;
}

export function applyUpdate() {
  if (!waitingWorker) return false;
  updateRequested = true;
  waitingWorker.postMessage({ type: 'SKIP_WAITING' });
  return true;
}

/* Returns 'found', 'none', 'unavailable' or 'failed'. Needs a connection. */
export async function checkForUpdate() {
  if (!registration) return 'unavailable';
  if (navigator.onLine === false) return 'failed';
  try {
    await registration.update();
  } catch (e) {
    return 'failed';
  }
  return (registration.installing || registration.waiting) ? 'found' : 'none';
}

export function isInstalled() {
  try {
    if (window.matchMedia('(display-mode: standalone)').matches) return true;
  } catch (e) { /* ignore */ }
  return window.navigator.standalone === true;
}

export function isAppleTouchDevice() {
  const ua = navigator.userAgent || '';
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

/* Ask the browser to protect this app's data from automatic clearing. */
export async function requestPersistence() {
  try {
    if (!navigator.storage || !navigator.storage.persist) return { supported: false, granted: false };
    if (await navigator.storage.persisted()) return { supported: true, granted: true };
    const granted = await navigator.storage.persist();
    return { supported: true, granted };
  } catch (e) {
    return { supported: false, granted: false };
  }
}

async function countCached(info) {
  const result = { total: info.files.length, cached: 0, missing: [] };
  const cache = await caches.open(info.cacheName);
  for (const file of info.files) {
    const hit = await cache.match(file);
    if (hit) result.cached += 1; else result.missing.push(file);
  }
  return result;
}

/*
  Run every readiness check. Each result is { id, level, title, detail }
  where level is 'pass', 'fail' or 'warn'.
*/
export async function runChecks(context = {}) {
  const checks = [];
  const info = await getInfo();
  let controlling = false;
  try { controlling = !!(sw && sw.controller); } catch (e) { controlling = false; }

  // 1. Service worker
  if (info && controlling) {
    checks.push({ id: 'sw', level: 'pass', title: 'Offline engine is running',
      detail: `Version ${info.version} is installed and is answering requests from this device.` });
  } else if (info) {
    checks.push({ id: 'sw', level: 'fail', title: 'Offline engine installed but not in control yet',
      detail: 'Close the app fully and open it again, then re-check.' });
  } else {
    checks.push({ id: 'sw', level: 'fail', title: 'Offline engine is not running',
      detail: swState.error || 'The app has not finished installing. Stay online, wait a few seconds, then re-check.' });
  }

  // 2. Files stored on the device
  let cacheOk = false;
  if (info && info.error) {
    checks.push({ id: 'cache', level: 'fail', title: 'Content list could not be read',
      detail: info.error });
  } else if (info) {
    try {
      const counted = await countCached(info);
      cacheOk = counted.cached === counted.total;
      checks.push(cacheOk
        ? { id: 'cache', level: 'pass', title: 'App and content stored on this device',
            detail: `All ${counted.total} files are in the offline store.` }
        : { id: 'cache', level: 'fail', title: 'Some files are missing from the offline store',
            detail: `${counted.cached} of ${counted.total} stored. Missing: ${counted.missing.slice(0, 5).join(', ')}${counted.missing.length > 5 ? ' and more' : ''}. Go online and reopen the app.` });
    } catch (e) {
      checks.push({ id: 'cache', level: 'fail', title: 'Offline store could not be read',
        detail: String(e && e.message || e) });
    }
  } else {
    checks.push({ id: 'cache', level: 'fail', title: 'App and content are not stored on this device',
      detail: 'Nothing is in the offline store yet.' });
  }

  // 3. Your data store
  const test = await db.selfTest();
  checks.push(test.ok
    ? { id: 'db', level: 'pass', title: 'Your notes store is working', detail: test.detail + '.' }
    : { id: 'db', level: 'fail', title: 'Your notes store is not working',
        detail: test.detail + '. Anything you type will be lost when the app closes.' });

  // 4. Persistent storage
  const persistence = await requestPersistence();
  if (persistence.granted) {
    checks.push({ id: 'persist', level: 'pass', title: 'Persistent storage granted',
      detail: 'The system has agreed not to clear this app\'s data automatically.' });
  } else {
    checks.push({ id: 'persist', level: 'fail', title: 'Persistent storage not granted',
      detail: persistence.supported
        ? 'The phone decides this itself and does not ask you. Installing to the Home Screen and using the app makes it more likely. Your data is still saved, but it could be cleared if the phone runs very short of space. Keep backups.'
        : 'This browser view cannot report or request it. Keep backups.' });
  }

  // 5. Space
  try {
    const estimate = await navigator.storage.estimate();
    const free = (estimate.quota || 0) - (estimate.usage || 0);
    const enough = free >= 100 * 1024 * 1024;
    checks.push({ id: 'space', level: enough ? 'pass' : 'fail',
      title: enough ? 'Enough space for notes and photos' : 'Low on space',
      detail: `${formatBytes(free)} available to this app, ${formatBytes(estimate.usage || 0)} used. This is the browser's allowance for the app, not the phone's total free space.` });
  } catch (e) {
    checks.push({ id: 'space', level: 'warn', title: 'Space cannot be measured here',
      detail: 'This browser view does not report storage space.' });
  }

  // 6. Installed to the Home Screen
  if (isInstalled()) {
    checks.push({ id: 'installed', level: 'pass', title: 'Installed as a Home Screen app',
      detail: 'Always open the guide from its Home Screen icon, not from Safari.' });
  } else if (isAppleTouchDevice()) {
    checks.push({ id: 'installed', level: 'fail', title: 'Not installed to the Home Screen',
      detail: 'You are in a Safari tab. Safari can delete a website\'s stored data after a week without use. Add the guide to the Home Screen (see Install help), then open it from the icon. The Home Screen app keeps its own separate data.' });
  } else {
    checks.push({ id: 'installed', level: 'warn', title: 'Running in a browser tab',
      detail: 'Fine on a laptop. On the iPhone, add it to the Home Screen.' });
  }

  // 7. Last opened
  if (typeof context.daysSinceOpened === 'number' && context.daysSinceOpened >= context.staleAfterDays) {
    checks.push({ id: 'opened', level: 'warn', title: `Not opened for ${context.daysSinceOpened} days`,
      detail: 'After a long gap, run Test offline and make a backup before you rely on the guide.' });
  }

  // 8. Backup of what you have typed
  const lastBackup = await db.getValue('meta', 'lastBackup');
  const unsavedSince = await db.getValue('meta', 'unsavedSince');
  if (unsavedSince) {
    const days = Math.floor((Date.now() - unsavedSince) / 86400000);
    checks.push({ id: 'backup', level: days >= 7 ? 'fail' : 'warn',
      title: lastBackup ? 'Changes since your last backup' : 'Your records have never been backed up',
      detail: `${days >= 1 ? `The oldest change not backed up is ${days} ${days === 1 ? 'day' : 'days'} old.` : 'You changed something today.'} Go to More, Backup, and save a backup file.` });
  } else if (lastBackup) {
    checks.push({ id: 'backup', level: 'pass', title: 'Your records are backed up',
      detail: 'Nothing has changed since the last backup file was saved.' });
  } else {
    checks.push({ id: 'backup', level: 'warn', title: 'No backup yet',
      detail: 'Nothing of yours is stored yet. Once you add notes, log entries or verified values, save a backup file: More, Backup.' });
  }

  const offlineReady = !!(info && controlling && cacheOk);
  return { checks, offlineReady, dataReady: test.ok, version: info ? info.version : null };
}

/*
  "Test offline": ask for every file with the network blocked for that request.
  A file that is not in the offline store fails loudly.
*/
export async function runOfflineTest(onProgress) {
  let controlling = false;
  try { controlling = !!(sw && sw.controller); } catch (e) { controlling = false; }
  const info = await getInfo();
  if (!info || !controlling) {
    return { ran: false, reason: swState.error || 'The offline engine is not running yet, so there is nothing to test.' };
  }
  const failures = [];
  let passed = 0;
  for (let i = 0; i < info.files.length; i += 1) {
    const file = info.files[i];
    try {
      const response = await fetch(file + '?offline-test=1', { cache: 'no-store' });
      if (!response.ok) throw new Error('not in the offline store');
      if (file.endsWith('.json') || file.endsWith('.webmanifest')) {
        try { JSON.parse(await response.text()); } catch (e) { throw new Error('stored, but the file is not valid JSON'); }
      }
      passed += 1;
    } catch (e) {
      failures.push({ file, reason: String(e && e.message || e) });
    }
    if (onProgress) onProgress(i + 1, info.files.length);
  }
  return { ran: true, total: info.files.length, passed, failures, version: info.version };
}
