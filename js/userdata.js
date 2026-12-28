/*
  Everything you type or photograph: job notes, photos, verified values, the
  service log and your own faults and jobs. All of it is kept in IndexedDB on
  this device (js/db.js). Nothing here uses the network.

  RECORDS
    jobNotes        { id, kind, jobId, sessionAt, title,
                      established, ruledOut, kit, question,      text you typed
                      lines:   [{ at, text, step, stepLabel }]    dated notes
                      answers: [{ at, text }]                     useful answers pasted back in
                      photos:  [{ id, at, caption, step, stepLabel, size }]
                      snapshot: { at, facts }                     what the guide knew, kept so an old note still reads
                      createdAt, updatedAt }
                    id is "dx:<time the diagnosis started>", "job:<job id>" or "note:<time>"
    photos          { id, noteId, type, data (ArrayBuffer), width, height, size, createdAt }
    verifiedValues  { id, value, unit, source, note, verifiedAt, updatedAt }
                    plus { own: true, label, kind } for a figure you added yourself
    serviceLog      see js/servicelog.js
    customContent   { id: "fault/<id>" or "job/<id>", kind, draft, data, valid, problems, createdAt, updatedAt }
*/

import * as db from './db.js';

/* ---------- "have I backed this up?" ---------- */

/* Called after every change to your records. Remembers when the first change
   since the last backup was made, so Home can remind you to back up. */
export async function markChanged(now = Date.now()) {
  try {
    await db.setValue('meta', 'lastChange', now);
    if (!(await db.getValue('meta', 'unsavedSince'))) await db.setValue('meta', 'unsavedSince', now);
  } catch (e) { /* a reminder is not worth failing a save for */ }
}

export async function markBackedUp(now = Date.now()) {
  await db.setValue('meta', 'lastBackup', now);
  try { await db.remove('meta', 'unsavedSince'); } catch (e) { /* nothing to remove */ }
}

export async function backupState() {
  return {
    lastBackup: await db.getValue('meta', 'lastBackup'),
    unsavedSince: await db.getValue('meta', 'unsavedSince'),
    lastChange: await db.getValue('meta', 'lastChange')
  };
}

/* ---------- job notes ---------- */

const NOTE_TEXT = ['title', 'established', 'ruledOut', 'kit', 'question'];
const isObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);

export function noteId(kind, key) {
  return kind + ':' + key;
}

export function emptyNote(id, extra = {}) {
  const kind = id.split(':')[0];
  return {
    id, kind, jobId: kind === 'job' ? id.slice(4) : null, sessionAt: null,
    title: '', established: '', ruledOut: '', kit: '', question: '',
    lines: [], answers: [], photos: [], snapshot: null,
    createdAt: null, updatedAt: null, ...extra
  };
}

/* Make a saved note safe to use, whatever state it was saved in. */
export function tidyNote(id, saved) {
  const note = { ...emptyNote(id), ...(isObject(saved) ? saved : {}), id };
  for (const key of NOTE_TEXT) if (typeof note[key] !== 'string') note[key] = '';
  note.lines = Array.isArray(note.lines) ? note.lines.filter((l) => isObject(l) && typeof l.text === 'string') : [];
  note.answers = Array.isArray(note.answers) ? note.answers.filter((a) => isObject(a) && typeof a.text === 'string') : [];
  note.photos = Array.isArray(note.photos) ? note.photos.filter((p) => isObject(p) && typeof p.id === 'string') : [];
  if (!isObject(note.snapshot)) note.snapshot = null;
  return note;
}

/* True when you have put anything of your own into the note. */
export function noteHasContent(note) {
  return ['established', 'ruledOut', 'kit', 'question'].some((key) => note[key].trim())
    || note.lines.length > 0 || note.answers.length > 0 || note.photos.length > 0
    || (note.kind === 'note' && note.title.trim().length > 0);
}

export async function getNote(id) {
  let saved = null;
  try { saved = await db.get('jobNotes', id); } catch (e) { saved = null; }
  return { note: tidyNote(id, saved), exists: !!saved };
}

export async function saveNote(note, now = Date.now()) {
  if (!note.createdAt) note.createdAt = now;
  note.updatedAt = now;
  await db.put('jobNotes', note);
  await markChanged(now);
  return note;
}

export async function allNotes() {
  let records = [];
  try { records = await db.all('jobNotes'); } catch (e) { records = []; }
  return records.filter((r) => isObject(r) && typeof r.id === 'string').map((r) => tidyNote(r.id, r));
}

export async function deleteNote(note) {
  for (const photo of note.photos) {
    try { await db.remove('photos', photo.id); } catch (e) { /* already gone */ }
  }
  await db.remove('jobNotes', note.id);
  await markChanged();
}

/* ---------- photos ---------- */

const PHOTO_MAX_SIDE = 1600;   // longest side in pixels: readable, and small enough to back up
const PHOTO_QUALITY = 0.8;
const PHOTO_MAX_RAW = 12 * 1024 * 1024;

/* The largest size that fits inside the limit, keeping the shape of the picture. */
export function fitInside(width, height, max = PHOTO_MAX_SIDE) {
  if (!(width > 0) || !(height > 0)) return { width: 0, height: 0 };
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('this picture could not be read')); };
    image.src = url;
  });
}

/* Shrinks a photo so that fifty of them do not fill the phone or the backup file. */
async function shrink(file) {
  const image = await loadImage(file);
  const size = fitInside(image.naturalWidth, image.naturalHeight);
  if (!size.width) throw new Error('this picture has no size');
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  canvas.getContext('2d').drawImage(image, 0, 0, size.width, size.height);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', PHOTO_QUALITY));
  if (!blob) throw new Error('this picture could not be made smaller');
  return { type: 'image/jpeg', data: await blob.arrayBuffer(), width: size.width, height: size.height };
}

/* Stores a photo and lists it in its note. Returns the entry added to note.photos. */
export async function addPhoto(note, file, extra = {}, now = Date.now()) {
  let picture;
  try {
    picture = await shrink(file);
  } catch (e) {
    // A format this browser cannot draw: keep the file as it is, if it is not huge.
    if (!file || file.size > PHOTO_MAX_RAW) throw e;
    picture = { type: file.type || 'application/octet-stream', data: await file.arrayBuffer(), width: 0, height: 0 };
  }
  const id = 'photo:' + now + ':' + Math.random().toString(36).slice(2, 8);
  await db.put('photos', { id, noteId: note.id, ...picture, size: picture.data.byteLength, createdAt: now });
  const entry = { id, at: now, caption: '', step: extra.step || '', stepLabel: extra.stepLabel || '', size: picture.data.byteLength };
  note.photos.push(entry);
  await saveNote(note, now);
  return entry;
}

export async function getPhoto(id) {
  try { return (await db.get('photos', id)) || null; } catch (e) { return null; }
}

export async function removePhoto(note, id) {
  note.photos = note.photos.filter((p) => p.id !== id);
  try { await db.remove('photos', id); } catch (e) { /* already gone */ }
  await saveNote(note);
}

/* ---------- verified values ---------- */

export async function getVerified(id) {
  try { return (await db.get('verifiedValues', id)) || null; } catch (e) { return null; }
}

export async function saveVerified(record, now = Date.now()) {
  const clean = {
    ...record,
    value: String(record.value ?? '').trim(),
    unit: String(record.unit ?? '').trim(),
    source: String(record.source ?? '').trim(),
    note: String(record.note ?? '').trim(),
    verifiedAt: record.verifiedAt || now,
    updatedAt: now
  };
  await db.put('verifiedValues', clean);
  await markChanged(now);
  return clean;
}

export async function removeVerified(id) {
  await db.remove('verifiedValues', id);
  await markChanged();
}

export async function allVerified() {
  try { return (await db.all('verifiedValues')).filter((r) => isObject(r) && typeof r.id === 'string'); } catch (e) { return []; }
}

/* ---------- service log ---------- */

export async function allLog() {
  try { return (await db.all('serviceLog')).filter((r) => isObject(r) && typeof r.id === 'string'); } catch (e) { return []; }
}

export async function getLog(id) {
  try { return (await db.get('serviceLog', id)) || null; } catch (e) { return null; }
}

export async function saveLog(entry, now = Date.now()) {
  if (!entry.createdAt) entry.createdAt = now;
  entry.updatedAt = now;
  await db.put('serviceLog', entry);
  await markChanged(now);
  return entry;
}

export async function removeLog(id) {
  await db.remove('serviceLog', id);
  await markChanged();
}

/* The odometer: { value, unit: 'km' or 'miles', at } */
export async function getOdometer() {
  const saved = await db.getValue('settings', 'odometer', null);
  const unit = saved && saved.unit === 'miles' ? 'miles' : 'km';
  const value = saved && Number.isFinite(saved.value) ? saved.value : null;
  return { value, unit, at: saved && saved.at ? saved.at : null };
}

export async function setOdometer(odometer, now = Date.now()) {
  await db.setValue('settings', 'odometer', { value: odometer.value, unit: odometer.unit, at: now });
  await markChanged(now);
}

/* ---------- your own faults and jobs ---------- */

export async function allCustom() {
  try { return (await db.all('customContent')).filter((r) => isObject(r) && typeof r.id === 'string'); } catch (e) { return []; }
}

export async function getCustom(id) {
  try { return (await db.get('customContent', id)) || null; } catch (e) { return null; }
}

export async function saveCustom(record, now = Date.now()) {
  if (!record.createdAt) record.createdAt = now;
  record.updatedAt = now;
  await db.put('customContent', record);
  await markChanged(now);
  return record;
}

export async function removeCustom(id) {
  await db.remove('customContent', id);
  await markChanged();
}
