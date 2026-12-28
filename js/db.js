/*
  Storage layer. Everything you type into the app (notes, log, verified values,
  photos, progress) is kept in IndexedDB on this device. Nothing is sent anywhere.

  If IndexedDB is not available (for example inside a locked-down preview frame)
  the app falls back to memory so it still runs, and the Offline readiness
  screen shows a red check.

  STORES (each record is a plain object with an "id")
    meta            small app facts: first run, last opened, last backup
    settings        repair mode, theme
    vehicle         your own vehicle details (VIN, notes)
    jobNotes        one record per diagnosis, job or loose note (js/userdata.js)
    progress        walkthrough position, ticked steps
    serviceLog      date, odometer reading, work done, due next
    verifiedValues  figures you typed in from your paper manual
    inventory       tools and parts you carry
    photos          the picture data of each photo; its caption is kept in the note
    customContent   faults and jobs you add with the in-app form

  What each record looks like is described at the top of js/userdata.js.
*/

const DB_NAME = 'd110-guide';
const DB_VERSION = 1;
export const STORES = [
  'meta', 'settings', 'vehicle', 'jobNotes', 'progress',
  'serviceLog', 'verifiedValues', 'inventory', 'photos', 'customContent'
];

let dbPromise = null;
const memory = new Map(STORES.map((name) => [name, new Map()]));

export const storageState = { mode: 'unknown', error: null };

function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    let request;
    try {
      request = self.indexedDB.open(DB_NAME, DB_VERSION);
    } catch (e) {
      storageState.mode = 'memory';
      storageState.error = String(e && e.message || e);
      resolve(null);
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const name of STORES) {
        if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => {
      storageState.mode = 'indexeddb';
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onerror = () => {
      storageState.mode = 'memory';
      storageState.error = String(request.error && request.error.message || 'IndexedDB failed to open');
      resolve(null);
    };
    request.onblocked = () => {
      storageState.mode = 'memory';
      storageState.error = 'IndexedDB is blocked by another open copy of the app';
      resolve(null);
    };
  });
  return dbPromise;
}

function run(db, store, mode, work) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const request = work(tx.objectStore(store));
    tx.oncomplete = () => resolve(request ? request.result : undefined);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function get(store, id) {
  const db = await open();
  if (!db) return memory.get(store).get(id);
  return run(db, store, 'readonly', (s) => s.get(id));
}

export async function put(store, record) {
  const db = await open();
  if (!db) { memory.get(store).set(record.id, record); return record; }
  await run(db, store, 'readwrite', (s) => s.put(record));
  return record;
}

export async function remove(store, id) {
  const db = await open();
  if (!db) { memory.get(store).delete(id); return; }
  await run(db, store, 'readwrite', (s) => s.delete(id));
}

export async function all(store) {
  const db = await open();
  if (!db) return [...memory.get(store).values()];
  return run(db, store, 'readonly', (s) => s.getAll());
}

/* Empties one store. Used when a backup replaces everything on this device. */
export async function clear(store) {
  const db = await open();
  if (!db) { memory.get(store).clear(); return; }
  await run(db, store, 'readwrite', (s) => s.clear());
}

/* Small helpers for single values */
export async function getValue(store, id, fallback = null) {
  try {
    const record = await get(store, id);
    return record && 'value' in record ? record.value : fallback;
  } catch (e) {
    return fallback;
  }
}

export async function setValue(store, id, value) {
  try {
    await put(store, { id, value, updatedAt: Date.now() });
    return true;
  } catch (e) {
    return false;
  }
}

/* Write a record, read it back, delete it. Used by Offline readiness. */
export async function selfTest() {
  await open();
  if (storageState.mode !== 'indexeddb') {
    return { ok: false, detail: storageState.error || 'IndexedDB is not available here' };
  }
  try {
    // A fresh id each time, so two checks running at once cannot trip each other up.
    const stamp = Date.now();
    const id = '__selftest_' + stamp + '_' + Math.random().toString(36).slice(2);
    await put('meta', { id, value: stamp });
    const back = await get('meta', id);
    await remove('meta', id);
    if (!back || back.value !== stamp) return { ok: false, detail: 'Wrote a test record but could not read it back' };
    return { ok: true, detail: 'Wrote, read back and deleted a test record' };
  } catch (e) {
    return { ok: false, detail: String(e && e.message || e) };
  }
}

export async function ready() {
  await open();
  return storageState;
}
