/* Saves the progress of each guided job on the device, so a job can be resumed after a restart. */

import * as db from './db.js';
import { normalise, emptyProgress } from './jobrun.js';

const STORE = 'progress';
const key = (jobId) => 'job:' + jobId;

export async function getProgress(job) {
  const saved = await db.getValue(STORE, key(job.id), null);
  return normalise(job, saved);
}

export async function saveProgress(progress) {
  return db.setValue(STORE, key(progress.jobId), progress);
}

export async function clearProgress(jobId) {
  try { await db.remove(STORE, key(jobId)); } catch (e) { /* nothing to clear */ }
  return emptyProgress(jobId);
}

/* Progress for every job that is loaded: Map of jobId -> progress. */
export async function allProgress(kb) {
  const out = new Map();
  let records = [];
  try { records = await db.all(STORE); } catch (e) { records = []; }
  for (const record of records) {
    if (!record || typeof record.id !== 'string' || !record.id.startsWith('job:')) continue;
    const job = kb.jobs.get(record.id.slice(4));
    if (job) out.set(job.id, normalise(job, record.value));
  }
  return out;
}
