/* The diagnosis in progress. Saved on the device after every tap, so it survives a restart. */

import * as db from './db.js';
import { emptySession } from './diagnose.js';

const STORE = 'progress';
const ID = 'diagnosis';
let current = null;

export async function getSession() {
  if (current) return current;
  const saved = await db.getValue(STORE, ID, null);
  current = { ...emptySession(), ranks: {}, stuck: {}, startedAt: null, ...(saved && typeof saved === 'object' ? saved : {}) };
  for (const key of ['symptoms', 'ignored']) if (!Array.isArray(current[key])) current[key] = [];
  for (const key of ['answers', 'tests', 'ranks', 'stuck']) if (!current[key] || typeof current[key] !== 'object') current[key] = {};
  return current;
}

export async function saveSession() {
  if (!current) return;
  if (!current.startedAt) current.startedAt = Date.now();
  await db.setValue(STORE, ID, current);
}

export async function resetSession() {
  const sort = current ? current.sort : 'easy';
  current = { ...emptySession(), ranks: {}, stuck: {}, startedAt: null, sort };
  await db.setValue(STORE, ID, current);
  return current;
}

/* Forget the copy held in memory, so the next read comes from the device. Used after a backup is imported. */
export function forgetSession() {
  current = null;
}

export function sessionInUse(session) {
  return session.symptoms.length > 0 || session.text.trim().length > 0;
}
