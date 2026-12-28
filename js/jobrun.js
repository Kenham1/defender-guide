/*
  The guided walkthrough: where you are in a job, what is ticked off, and what
  you said you have with you. No screen code and no storage here, so it can be
  tested on its own (tools/test.mjs).

  A "progress" record is what gets saved for one job:
    jobId       which job
    startedAt   when you first pressed Start (null = not started)
    updatedAt   when anything last changed
    finishedAt  when you pressed Finish (null = not finished)
    safetyRead  true once you ticked "I have read these"
    have        what you said you have for this job: { "spanner-set": true, "also:0": false }
    at          the step you were last on (0 = the first step)
    done        steps ticked off:  { "step-id": time }
    skipped     steps skipped because they do not apply: { "step-id": time }
    stuck       notes you wrote when stuck: [{ step, option, text, at }]
    tried       stuck options you marked as no good: { "step-id": { "option|title": "failed" } }
    blocked     set when no pre-written help fitted: { step, option, at }  (null = not blocked)
    worked      "how do I know it worked" checks ticked: { "0": true }
*/

export function emptyProgress(jobId) {
  return {
    jobId, startedAt: null, updatedAt: null, finishedAt: null,
    safetyRead: false, have: {}, at: 0, done: {}, skipped: {}, stuck: [], worked: {}, tried: {}, blocked: null
  };
}

const isPlainObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);

/* Make a saved record safe to use with the job as it is now. If the job file
   has been edited since (steps removed or renamed), ticks for steps that no
   longer exist are dropped and the place is moved back inside the job. */
export function normalise(job, saved) {
  const base = emptyProgress(job.id);
  const progress = isPlainObject(saved) ? { ...base, ...saved, jobId: job.id } : base;
  for (const key of ['have', 'done', 'skipped', 'worked']) {
    if (!isPlainObject(progress[key])) progress[key] = {};
    else progress[key] = { ...progress[key] };
  }
  progress.stuck = Array.isArray(progress.stuck) ? progress.stuck.filter((n) => isPlainObject(n) && typeof n.text === 'string') : [];
  const ids = new Set(job.steps.map((step) => step.id));
  for (const key of ['done', 'skipped']) {
    for (const id of Object.keys(progress[key])) if (!ids.has(id)) delete progress[key][id];
  }
  for (const id of Object.keys(progress.done)) delete progress.skipped[id]; // a step is one or the other
  for (const key of Object.keys(progress.worked)) {
    if (!(Number(key) >= 0 && Number(key) < job.worked.checks.length)) delete progress.worked[key];
  }
  const tried = {};
  if (isPlainObject(progress.tried)) {
    for (const [id, marks] of Object.entries(progress.tried)) {
      if (ids.has(id) && isPlainObject(marks)) tried[id] = { ...marks };
    }
  }
  progress.tried = tried;
  const blocked = progress.blocked;
  progress.blocked = isPlainObject(blocked) && ids.has(blocked.step) && !progress.done[blocked.step] && !progress.skipped[blocked.step]
    ? { step: blocked.step, option: String(blocked.option || ''), at: blocked.at || null }
    : null;
  progress.at = clampIndex(job, progress.at);
  progress.safetyRead = progress.safetyRead === true;
  return progress;
}

export function clampIndex(job, index) {
  const n = Number.isInteger(index) ? index : parseInt(index, 10);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(n, job.steps.length - 1);
}

/* 'done', 'skipped' or 'todo' */
export function stepState(job, progress, index) {
  const step = job.steps[index];
  if (!step) return 'todo';
  if (progress.done[step.id]) return 'done';
  if (progress.skipped[step.id]) return 'skipped';
  return 'todo';
}

export function counts(job, progress) {
  const total = job.steps.length;
  let done = 0;
  let skipped = 0;
  job.steps.forEach((step) => {
    if (progress.done[step.id]) done += 1;
    else if (progress.skipped[step.id]) skipped += 1;
  });
  const handled = done + skipped;
  return { total, done, skipped, handled, left: total - handled, percent: total ? Math.round((handled / total) * 100) : 0 };
}

/* The first step that is neither ticked nor skipped, or -1 when none is left. */
export function firstOpen(job, progress) {
  return job.steps.findIndex((step) => !progress.done[step.id] && !progress.skipped[step.id]);
}

export function allHandled(job, progress) {
  return firstOpen(job, progress) === -1;
}

function touch(progress, now) {
  if (!progress.startedAt) progress.startedAt = now;
  progress.updatedAt = now;
  return progress;
}

export function start(job, progress, now = Date.now()) {
  progress.finishedAt = null;
  return touch(progress, now);
}

/* Remember which step is on screen, so "resume" comes back to it. */
export function visit(job, progress, index, now = Date.now()) {
  progress.at = clampIndex(job, index);
  return touch(progress, now);
}

export function tick(job, progress, index, now = Date.now()) {
  const step = job.steps[clampIndex(job, index)];
  progress.done[step.id] = now;
  delete progress.skipped[step.id];
  if (progress.blocked && progress.blocked.step === step.id) progress.blocked = null; // you got past it
  return touch(progress, now);
}

export function skip(job, progress, index, now = Date.now()) {
  const step = job.steps[clampIndex(job, index)];
  progress.skipped[step.id] = now;
  delete progress.done[step.id];
  if (progress.blocked && progress.blocked.step === step.id) progress.blocked = null;
  return touch(progress, now);
}

export function untick(job, progress, index, now = Date.now()) {
  const step = job.steps[clampIndex(job, index)];
  delete progress.done[step.id];
  delete progress.skipped[step.id];
  progress.finishedAt = null; // a job with an open step is not finished
  return touch(progress, now);
}

/* Where "Next" goes from a step: the following step, or 'finish' after the last one. */
export function nextTarget(job, index) {
  return index + 1 < job.steps.length ? index + 1 : 'finish';
}

export function addStuckNote(job, progress, index, text, now = Date.now(), option = '') {
  const clean = String(text || '').trim();
  if (!clean) return progress;
  const step = job.steps[clampIndex(job, index)];
  progress.stuck.push({ step: step.id, option: option || '', text: clean, at: now });
  return touch(progress, now);
}

/* ---------- stuck: what you tried, and where you had to stop ---------- */

/* The stuck options you marked as no good on one step: { "option|title": "failed" } */
export function triedOn(job, progress, index) {
  const step = job.steps[clampIndex(job, index)];
  return progress.tried[step.id] || {};
}

export function setTried(job, progress, index, key, failed, now = Date.now()) {
  const step = job.steps[clampIndex(job, index)];
  const marks = { ...(progress.tried[step.id] || {}) };
  if (failed) marks[key] = 'failed';
  else delete marks[key];
  if (Object.keys(marks).length) progress.tried[step.id] = marks;
  else delete progress.tried[step.id];
  return touch(progress, now);
}

/* No pre-written help fitted. The job is marked as stopped at this step until the step is ticked or skipped. */
export function block(job, progress, index, option, now = Date.now()) {
  const step = job.steps[clampIndex(job, index)];
  progress.blocked = { step: step.id, option: option || '', at: now };
  return touch(progress, now);
}

export function unblock(progress, now = Date.now()) {
  progress.blocked = null;
  progress.updatedAt = now;
  return progress;
}

/* The step number (from 0) you are stopped at, or -1. */
export function blockedIndex(job, progress) {
  return progress.blocked ? job.steps.findIndex((step) => step.id === progress.blocked.step) : -1;
}

export function removeStuckNote(progress, at, now = Date.now()) {
  progress.stuck = progress.stuck.filter((note) => note.at !== at);
  progress.updatedAt = now;
  return progress;
}

export function setWorked(job, progress, checkIndex, value, now = Date.now()) {
  if (value) progress.worked[String(checkIndex)] = true;
  else delete progress.worked[String(checkIndex)];
  if (!value) progress.finishedAt = null;
  return touch(progress, now);
}

export function workedCount(job, progress) {
  return job.worked.checks.filter((_, i) => progress.worked[String(i)]).length;
}

export function finish(job, progress, now = Date.now()) {
  progress.finishedAt = now;
  return touch(progress, now);
}

export function inProgress(progress) {
  return !!progress.startedAt && !progress.finishedAt;
}

/* ---------- what you have with you ---------- */

/*
  Everything the job needs, each with "have": true, false or null (not answered).
  For things on your carried list the answer starts from the list and you can
  change it for this job. For things that are not on the list ("also" and
  special tools) there is no starting answer.
    carriedOf(id) -> true / false / undefined, from the carried list and your own changes to it
*/
export function needs(job, progress, carriedOf, nameOf) {
  const rows = [];
  const add = (kind, ids) => {
    for (const id of ids || []) {
      const listed = carriedOf(id);
      const said = progress.have[id];
      rows.push({
        key: id, id, kind, name: nameOf(id),
        have: typeof said === 'boolean' ? said : (typeof listed === 'boolean' ? listed : null),
        from: typeof said === 'boolean' ? 'you' : 'list',
        onList: true
      });
    }
  };
  add('tool', job.tools);
  add('part', job.parts);
  add('consumable', job.consumables);
  (job.specialTools || []).forEach((text, i) => {
    const key = 'special:' + i;
    const said = progress.have[key];
    rows.push({ key, id: null, kind: 'special tool', name: text, have: typeof said === 'boolean' ? said : null, from: 'you', onList: false });
  });
  (job.also || []).forEach((text, i) => {
    const key = 'also:' + i;
    const said = progress.have[key];
    rows.push({ key, id: null, kind: 'also', name: text, have: typeof said === 'boolean' ? said : null, from: 'you', onList: false });
  });
  return rows;
}

export function setHave(progress, key, value, now = Date.now()) {
  if (typeof value === 'boolean') progress.have[key] = value;
  else delete progress.have[key];
  progress.updatedAt = now;
  return progress;
}

/* The things a single step uses that you do not have. */
export function stepMissing(job, progress, step, carriedOf, nameOf) {
  const rows = needs(job, progress, carriedOf, nameOf);
  return (step.needs || []).map((id) => rows.find((row) => row.id === id)).filter((row) => row && row.have === false);
}

/* One line for the job menu. */
export function statusLine(job, progress, formatDate = (ms) => new Date(ms).toDateString()) {
  if (progress.finishedAt) return 'Finished ' + formatDate(progress.finishedAt);
  if (!progress.startedAt) return 'Not started';
  const c = counts(job, progress);
  if (c.left === 0) return 'All steps ticked. Check that it worked';
  const stopped = blockedIndex(job, progress);
  if (stopped !== -1) return `Stopped at step ${stopped + 1} of ${c.total}: stuck`;
  return `Step ${clampIndex(job, progress.at) + 1} of ${c.total} · ${c.handled} ticked`;
}
