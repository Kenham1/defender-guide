/*
  Backup: everything you have typed or photographed, as ONE file that you save
  to Files or iCloud Drive, and read back in again.

  The file is plain JSON:
    { app: "d110-guide", format: 1, exportedAt, appVersion, photosIncluded,
      counts: { jobNotes: 3, ... },
      stores: { jobNotes: [...], photos: [...], ... } }
  Photos are stored as base64 text inside it.

  The first half of this file has no screen code and no storage, so it can be
  tested on its own. The second half reads and writes the device's store.
*/

import * as db from './db.js';

export const APP_ID = 'd110-guide';
export const FORMAT = 1;

/* What goes into a backup. "meta" (first run, last opened) is left out: it belongs to the device. */
export const BACKUP_STORES = ['settings', 'vehicle', 'jobNotes', 'progress', 'serviceLog', 'verifiedValues', 'inventory', 'customContent', 'photos'];

export const STORE_LABEL = {
  settings: 'settings',
  vehicle: 'vehicle details',
  jobNotes: 'job notes',
  progress: 'jobs and diagnosis in progress',
  serviceLog: 'service log entries',
  verifiedValues: 'verified values',
  inventory: 'changes to the carried list',
  customContent: 'faults and jobs of your own',
  photos: 'photos'
};

/* ---------- base64 for photo data ---------- */

export function bytesToBase64(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function base64ToBytes(text) {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/* ---------- making the file ---------- */

export function fileName(now = Date.now()) {
  const d = new Date(now);
  const two = (n) => String(n).padStart(2, '0');
  return `defender-guide-backup-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}.json`;
}

/* "stores" is { storeName: [records] }. Photo records carry "data" as an ArrayBuffer. */
export function buildBackup(stores, { appVersion = null, now = Date.now(), includePhotos = true } = {}) {
  const out = { app: APP_ID, format: FORMAT, exportedAt: now, appVersion, photosIncluded: !!includePhotos, counts: {}, stores: {} };
  for (const name of BACKUP_STORES) {
    let records = Array.isArray(stores[name]) ? stores[name] : [];
    if (name === 'photos') {
      records = includePhotos
        ? records.map((photo) => ({ ...photo, data: bytesToBase64(photo.data) }))
        : [];
    }
    out.stores[name] = records;
    out.counts[name] = records.length;
  }
  return out;
}

/* ---------- reading a file ---------- */

const isObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);

/*
  Checks a file before anything is written. Returns
    { ok, problems: [plain words], notes: [plain words], counts, exportedAt, appVersion, photosIncluded, stores }
  "stores" holds only the records that are safe to write.
*/
export function checkBackup(input) {
  const problems = [];
  const notes = [];
  let data = input;
  if (typeof input === 'string') {
    try { data = JSON.parse(input); }
    catch (e) { return { ok: false, problems: ['This is not a backup file: it cannot be read as JSON (' + String(e && e.message || e) + ').'], notes, counts: {}, stores: {} }; }
  }
  if (!isObject(data)) return { ok: false, problems: ['This is not a backup file.'], notes, counts: {}, stores: {} };
  if (data.app !== APP_ID) problems.push('This file was not made by the Defender field guide.');
  if (typeof data.format !== 'number') problems.push('The file does not say which backup format it uses.');
  else if (data.format > FORMAT) problems.push('This backup was made by a newer version of the guide. Update the guide first, then import it.');
  if (!isObject(data.stores)) problems.push('The file has no "stores" section.');
  if (problems.length) return { ok: false, problems, notes, counts: {}, stores: {} };

  const stores = {};
  const counts = {};
  for (const name of BACKUP_STORES) {
    const list = data.stores[name];
    if (list === undefined) { stores[name] = []; counts[name] = 0; continue; }
    if (!Array.isArray(list)) { problems.push(`The "${name}" section is not a list.`); continue; }
    const kept = [];
    let dropped = 0;
    for (const record of list) {
      if (!isObject(record) || typeof record.id !== 'string' || !record.id) { dropped += 1; continue; }
      if (name === 'photos') {
        if (typeof record.data !== 'string' || !/^[A-Za-z0-9+/]*={0,2}$/.test(record.data) || !record.data.length) { dropped += 1; continue; }
      }
      kept.push(record);
    }
    if (dropped) notes.push(`${dropped} ${dropped === 1 ? 'record' : 'records'} in "${STORE_LABEL[name]}" could not be read and will be left out.`);
    stores[name] = kept;
    counts[name] = kept.length;
  }
  for (const name of Object.keys(data.stores)) {
    if (!BACKUP_STORES.includes(name)) notes.push(`The section "${name}" is not known to this version and will be ignored.`);
  }
  if (data.photosIncluded === false) notes.push('This backup was made without photos.');
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  if (!problems.length && total === 0) problems.push('The backup is empty.');
  return {
    ok: problems.length === 0, problems, notes, counts, stores,
    exportedAt: typeof data.exportedAt === 'number' ? data.exportedAt : null,
    appVersion: typeof data.appVersion === 'string' ? data.appVersion : null,
    photosIncluded: data.photosIncluded !== false
  };
}

const stamp = (record) => Math.max(record.updatedAt || 0, record.verifiedAt || 0, record.createdAt || 0);

/*
  "Add to what is here": for each record in the file,
    - not on the device yet        -> added
    - on the device, file is newer -> the file's copy replaces it
    - otherwise                    -> the device's copy is kept
  Returns { write: [records to write], added, replaced, kept }.
*/
export function mergeRecords(existing, incoming) {
  const here = new Map(existing.map((record) => [record.id, record]));
  const result = { write: [], added: 0, replaced: 0, kept: 0 };
  for (const record of incoming) {
    const mine = here.get(record.id);
    if (!mine) { result.write.push(record); result.added += 1; }
    else if (stamp(record) > stamp(mine)) { result.write.push(record); result.replaced += 1; }
    else result.kept += 1;
  }
  return result;
}

/* ---------- the device's store ---------- */

export async function countStores() {
  const counts = {};
  for (const name of BACKUP_STORES) {
    try { counts[name] = (await db.all(name)).length; } catch (e) { counts[name] = 0; }
  }
  return counts;
}

/* How much photo data is on the device, without building the backup. */
export async function photoBytes() {
  let total = 0;
  try { for (const note of await db.all('jobNotes')) for (const photo of note.photos || []) total += photo.size || 0; } catch (e) { /* none */ }
  return total;
}

export async function gather({ appVersion = null, includePhotos = true, now = Date.now() } = {}) {
  const stores = {};
  for (const name of BACKUP_STORES) {
    if (name === 'photos' && !includePhotos) { stores[name] = []; continue; }
    stores[name] = await db.all(name);
  }
  return buildBackup(stores, { appVersion, now, includePhotos });
}

/*
  Writes a checked backup to the device.
    mode 'merge'    add to what is here (see mergeRecords)
    mode 'replace'  empty each store first, then write the file's records
  Returns { added, replaced, kept } totals.
*/
export async function restore(checked, mode) {
  const totals = { added: 0, replaced: 0, kept: 0 };
  for (const name of BACKUP_STORES) {
    let incoming = checked.stores[name] || [];
    if (name === 'photos') {
      incoming = incoming.map((photo) => ({ ...photo, data: base64ToBytes(photo.data).buffer }));
    }
    if (mode === 'replace') {
      // A backup made without photos must not wipe the photos that are here.
      if (name === 'photos' && !checked.photosIncluded) continue;
      await db.clear(name);
      for (const record of incoming) await db.put(name, record);
      totals.added += incoming.length;
      continue;
    }
    let existing = [];
    if (name === 'photos') {
      // Photo data never changes once stored, so only the ids need comparing.
      for (const photo of incoming) if (await db.get(name, photo.id)) existing.push({ id: photo.id, updatedAt: Infinity });
    } else {
      existing = await db.all(name);
    }
    const plan = mergeRecords(existing, incoming);
    for (const record of plan.write) await db.put(name, record);
    totals.added += plan.added;
    totals.replaced += plan.replaced;
    totals.kept += plan.kept;
  }
  return totals;
}
