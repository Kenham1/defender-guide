/*
  Loads the content files (content/*.json), checks them, and keeps the result
  in memory. Also reads what you have typed in on this device: verified values
  and changes to what you carry.

  Nothing here uses the network once the guide is installed: the service worker
  answers these requests from the device.
*/

import { buildKnowledgeBase } from './kb.js';
import * as db from './db.js';

let loading = null;

async function readJson(name) {
  let response;
  try {
    response = await fetch(name);
  } catch (e) {
    return { name, error: 'the file could not be read (' + String(e && e.message || e) + ')' };
  }
  if (!response.ok) return { name, error: `the file is missing (the server answered ${response.status})` };
  let text = '';
  try {
    text = await response.text();
    if (/\.svg$/i.test(name)) return { name, text }; // a drawing: checked in js/kb.js
    return { name, data: JSON.parse(text) };
  } catch (e) {
    return { name, error: 'this is not valid JSON: ' + String(e && e.message || e) };
  }
}

async function load() {
  const index = await readJson('content/index.json');
  const problems = [];
  let files = [];
  if (index.error || !index.data || !Array.isArray(index.data.files)) {
    problems.push({ level: 'error', file: 'content/index.json', message: index.error || 'it must contain a "files" list' });
  } else {
    files = await Promise.all(index.data.files.map(readJson));
  }
  const built = buildKnowledgeBase(files);
  return {
    kb: built.kb,
    problems: [...problems, ...built.problems],
    errors: [...problems, ...built.problems].filter((p) => p.level === 'error'),
    warnings: built.problems.filter((p) => p.level === 'warning')
  };
}

/* The checked knowledge base. Loaded once, then reused. */
export function getContent() {
  if (!loading) loading = load();
  return loading;
}

/* What you have typed in on this device. Read fresh each time, so edits show at once. */
export async function getUserData() {
  const verified = new Map();
  const carried = new Map();
  try {
    for (const record of await db.all('verifiedValues')) verified.set(record.id, record);
    for (const record of await db.all('inventory')) {
      if (typeof record.carried === 'boolean') carried.set(record.id, record.carried);
    }
  } catch (e) { /* storage not available: use the built-in lists only */ }
  return { verified, carried };
}

/* An item from the carried list, with your own changes applied. */
export function itemInfo(kb, user, id) {
  const item = kb.inventory.get(id);
  if (!item) return { id, name: id, carried: false, known: false };
  const carried = user && user.carried.has(id) ? user.carried.get(id) : item.carried;
  return { ...item, carried, known: true };
}
