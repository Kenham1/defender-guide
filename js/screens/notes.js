/*
  Job notes. Views, chosen by the address:
    #/notes                          every note, newest first, and the work in progress
    #/notes/dx/now                   the note for the diagnosis in progress
    #/notes/dx/<time>                the note for a diagnosis (the time it was started)
    #/notes/job/<job>                the note for a guided job  (?step=3 labels what you add with that step)
    #/notes/note/new                 a new loose note, not tied to a fault or a job
    #/notes/note/<time>              a loose note
    .../photo/<photo>                one photo, full width, with its caption

  A note holds what you typed (js/userdata.js). What the guide already knows
  (symptoms, answers, steps done) is read live and added to the summary text
  by js/summary.js. Everything is saved as you type.
*/

import { esc, icon, toast, formatDate, formatBytes } from '../ui.js';
import { getContent, getUserData, itemInfo } from '../content.js';
import { getSession, sessionInUse } from '../session.js';
import { getProgress, allProgress } from '../jobstore.js';
import * as run from '../jobrun.js';
import * as store from '../userdata.js';
import { diagnosisFacts, jobFacts, buildSummary } from '../summary.js';

let view = null;          // what the note screen on show is working with
let confirmDelete = false; // deleting needs two taps
let pictureUrls = [];      // released when the screen is drawn again

const FIELDS = [
  { key: 'established', label: 'What I have established', hint: 'Facts you are sure of. One per line.', placeholder: 'For example: fuel reaches the pump. Lift pump lever feels firm.' },
  { key: 'ruledOut', label: 'What I have ruled out', hint: 'One per line.', placeholder: 'For example: not the fuel filter, changed it today.' },
  { key: 'kit', label: 'Tools and parts I have', hint: 'Only what matters for this problem.', placeholder: 'For example: spare lift pump, no injector pipe spanner.' }
];

/* ---------- which note, and what the guide knows about it ---------- */

function lookups(kb, user) {
  return {
    carriedOf: (id) => { const item = itemInfo(kb, user, id); return item.known ? item.carried : undefined; },
    nameOf: (id) => itemInfo(kb, user, id).name
  };
}

/* Keeps a copy of what the guide knows in the diagnosis note, before the diagnosis is cleared. */
export async function freezeDiagnosisNote(kb, session) {
  if (!session || !session.startedAt || !sessionInUse(session)) return;
  const { note, exists } = await store.getNote(store.noteId('dx', session.startedAt));
  if (!exists) return;
  note.snapshot = { at: Date.now(), facts: diagnosisFacts(kb, session) };
  await store.saveNote(note);
}

async function load(ctx) {
  const { kb } = await getContent();
  const user = await getUserData();
  const [kind, rawKey] = ctx.params;
  const session = await getSession();
  let key = rawKey;
  if (kind === 'dx' && key === 'now') {
    if (!sessionInUse(session)) return { kb, missing: 'dx' };
    if (!session.startedAt) session.startedAt = Date.now();
    key = String(session.startedAt);
  }
  if (!['dx', 'job', 'note'].includes(kind) || !key) return { kb, missing: 'note' };

  const id = store.noteId(kind, key);
  const { note, exists } = await store.getNote(id);
  let facts = note.snapshot ? note.snapshot.facts : null;
  let live = false;
  let job = null;
  if (kind === 'dx') {
    note.sessionAt = Number(key) || null;
    if (sessionInUse(session) && String(session.startedAt) === key) { facts = diagnosisFacts(kb, session); live = true; }
    else if (!exists) return { kb, missing: 'dx' };
  } else if (kind === 'job') {
    job = kb.jobs.get(key) || null;
    if (job) {
      const progress = await getProgress(job);
      const { carriedOf, nameOf } = lookups(kb, user);
      facts = jobFacts(job, progress, run.needs(job, progress, carriedOf, nameOf));
      live = true;
    } else if (!exists) return { kb, missing: 'job' };
  } else if (!exists && !/^\d+$/.test(key)) {
    return { kb, missing: 'note' };
  }

  let stepLabel = '';
  let stepId = '';
  if (job && ctx.query.step) {
    const n = Number(ctx.query.step);
    if (Number.isInteger(n) && n >= 1 && n <= job.steps.length) {
      stepId = job.steps[n - 1].id;
      stepLabel = `Step ${n}: ${job.steps[n - 1].title}`;
    }
  }
  return { kb, user, kind, key, id, note, exists, facts, live, job, stepLabel, stepId, stepNumber: stepLabel ? Number(ctx.query.step) : 0, base: `#/notes/${kind}/${encodeURIComponent(key)}` };
}

function noteTitle(kb, note) {
  if (note.kind === 'job') {
    const job = kb.jobs.get(note.jobId);
    return 'Job: ' + (job ? job.title : (note.snapshot && note.snapshot.facts && note.snapshot.facts.title) || note.jobId);
  }
  if (note.kind === 'dx') {
    const facts = note.snapshot && note.snapshot.facts;
    const first = facts && facts.symptoms && facts.symptoms.length ? facts.symptoms[0] : (facts && facts.text) || '';
    return 'Diagnosis' + (first ? ': ' + first : '');
  }
  return note.title.trim() || 'Untitled note';
}

/* The note as it stands, with what the guide knows kept beside it. */
async function save() {
  if (!view) return;
  if (view.live && view.facts) view.note.snapshot = { at: Date.now(), facts: view.facts };
  await store.saveNote(view.note);
  view.exists = true;
}

function summaryText(ctx) {
  return buildSummary({ note: view.note, facts: view.facts, vehicle: view.kb.vehicle, mode: ctx.state.mode });
}

/* ---------- view: the list ---------- */

async function renderList() {
  const { kb } = await getContent();
  const session = await getSession();
  const progressMap = await allProgress(kb);
  const notes = (await store.allNotes()).filter(store.noteHasContent).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const hasNote = new Set(notes.map((n) => n.id));

  const current = [];
  if (sessionInUse(session)) {
    current.push({ href: '#/notes/dx/now', label: 'Diagnosis in progress', note: hasNote.has('dx:' + session.startedAt) ? 'You have notes on it' : 'No notes yet' });
  }
  for (const job of kb.jobs.values()) {
    const progress = progressMap.get(job.id);
    if (progress && run.inProgress(progress)) {
      current.push({ href: '#/notes/job/' + encodeURIComponent(job.id), label: 'Job: ' + job.title, note: hasNote.has('job:' + job.id) ? 'You have notes on it' : 'No notes yet' });
    }
  }
  const row = (item) => `
    <li><a class="row-link" href="${item.href}">
      <span><span class="row-label">${esc(item.label)}</span><span class="row-note">${esc(item.note)}</span></span>
      ${icon('chevron-right', 20)}
    </a></li>`;
  const saved = notes.map((note) => {
    const bits = [];
    if (note.lines.length) bits.push(`${note.lines.length} dated ${note.lines.length === 1 ? 'note' : 'notes'}`);
    if (note.photos.length) bits.push(`${note.photos.length} ${note.photos.length === 1 ? 'photo' : 'photos'}`);
    if (note.answers.length) bits.push(`${note.answers.length} ${note.answers.length === 1 ? 'answer' : 'answers'}`);
    bits.push('changed ' + formatDate(note.updatedAt));
    const key = note.id.slice(note.kind.length + 1);
    return row({ href: `#/notes/${note.kind}/${encodeURIComponent(key)}`, label: noteTitle(kb, note), note: bits.join(' · ') });
  });

  return `
    <h1>Job notes</h1>
    <p class="lede">What you found, what you ruled out, photos, and a summary you can copy into a message when you have signal.</p>

    ${current.length ? `
      <h2>Work in progress</h2>
      <ul class="link-list">${current.map(row).join('')}</ul>` : ''}

    <h2>Saved notes</h2>
    ${saved.length ? `<ul class="link-list">${saved.join('')}</ul>` : `
      <section class="card">
        <p>No notes yet.</p>
        <p class="hint">Notes are started from a diagnosis or a job: look for "Notes and job summary" there. Or start a loose note below.</p>
      </section>`}

    <div class="button-stack">
      <a class="btn" href="#/notes/note/new">New note</a>
      ${current.length ? '' : '<a class="btn btn-secondary" href="#/diagnose">Diagnose a fault</a>'}
    </div>
    <p class="hint">Notes are kept on this device only. Back them up: More, Backup.</p>`;
}

/* ---------- view: one note ---------- */

function missingMarkup(what) {
  const text = what === 'dx' ? 'There is no diagnosis in progress, and no note is saved for that one.'
    : what === 'job' ? 'That job is not in the content that is loaded, and no note is saved for it.'
      : 'That note does not exist.';
  return `
    <a class="back-link" href="#/notes">${icon('chevron-left', 20)} Job notes</a>
    <h1>Note not found</h1>
    <p>${text}</p>
    <div class="button-stack">
      <a class="btn" href="#/notes">Back to Job notes</a>
      ${what === 'dx' ? '<a class="btn btn-secondary" href="#/diagnose">Diagnose a fault</a>' : ''}
    </div>`;
}

function list(items) {
  return `<ul class="plain-list">${items.map((item) => `<li>${esc(item)}</li>`).join('')}</ul>`;
}

function factsMarkup(v) {
  const f = v.facts;
  if (!f) return '';
  const parts = [];
  const block = (title, items) => { if (items.length) parts.push(`<h3 class="sub">${esc(title)}</h3>${list(items)}`); };
  if (f.kind === 'dx') {
    block('Symptoms', [...f.symptoms, ...(f.text ? ['In your words: ' + f.text] : [])]);
    block('Your answers', f.answers.map((a) => `${a.text} ${a.answer}.`));
    block('Quick tests', f.tests.map((t) => `${t.title}: ${t.result === 'fail' ? 'fault found' : 'looked OK'}`));
    block('Ruled out', f.ruledOut.map((r) => r.title));
    block('Most likely causes', f.likely.map((c) => `${c.title} (${c.band})`));
    block('Where you stopped', f.stopped.map((s) => `${s.title}: ${s.option}`));
  } else {
    const state = f.finishedAt ? `Finished ${formatDate(f.finishedAt)}.` : !f.started ? 'Not started.'
      : `${f.done.length} of ${f.total} steps done${f.skipped.length ? `, ${f.skipped.length} skipped` : ''}.${f.at ? ` Now on step ${f.at.n}: ${f.at.title}.` : ''}`;
    parts.push(`<p>${esc(state)}</p>`);
    block('Steps done', f.done.map((s) => `${s.n}. ${s.title}`));
    block('Stuck', [
      ...(f.blocked ? [`Stopped at step ${f.blocked.n}: ${f.blocked.option}`] : []),
      ...f.stuckNotes.map((s) => `${s.n ? 'Step ' + s.n + ': ' : ''}${s.text}`)
    ]);
    block('You said you do not have', f.missing);
  }
  if (!parts.length) return '';
  return `
    <details class="fold">
      <summary>What the guide already knows${v.live ? '' : ' (as it was when last saved)'}</summary>
      <div class="fold-body">
        <p class="hint">This goes into the job summary by itself. You do not need to type it again.</p>
        ${parts.join('')}
      </div>
    </details>`;
}

function linesMarkup(note) {
  if (!note.lines.length) return '';
  return `
    <ul class="stuck-notes">
      ${note.lines.map((line) => `
        <li class="card">
          <p class="pre">${esc(line.text)}</p>
          <p class="hint">${esc(formatDate(line.at))}${line.stepLabel ? ' · ' + esc(line.stepLabel) : ''}</p>
          <button type="button" class="btn btn-quiet btn-small" data-drop-line="${line.at}">Delete this note</button>
        </li>`).join('')}
    </ul>`;
}

function photosMarkup(v) {
  const note = v.note;
  if (!note.photos.length) return '';
  return `
    <ul class="photo-grid">
      ${note.photos.map((photo) => `
        <li><a class="photo-tile" href="${v.base}/photo/${encodeURIComponent(photo.id)}">
          <img data-photo="${esc(photo.id)}" alt="${esc(photo.caption || 'Photo, no caption')}">
          <span class="photo-caption">${esc(photo.caption || photo.stepLabel || formatDate(photo.at))}</span>
        </a></li>`).join('')}
    </ul>`;
}

function answersMarkup(note) {
  if (!note.answers.length) return '';
  return `
    <ul class="stuck-notes">
      ${note.answers.map((answer) => `
        <li class="card">
          <p class="hint">Pasted ${esc(formatDate(answer.at))}</p>
          <p class="pre">${esc(answer.text)}</p>
          <button type="button" class="btn btn-quiet btn-small" data-drop-answer="${answer.at}">Delete this answer</button>
        </li>`).join('')}
    </ul>`;
}

function renderNote(v, ctx) {
  const note = v.note;
  const heading = v.kind === 'job' ? (v.job ? v.job.title : noteTitle(v.kb, note).replace(/^Job: /, ''))
    : v.kind === 'dx' ? 'Diagnosis notes' : 'Note';
  const jobHref = v.job ? `#/jobs/${encodeURIComponent(v.job.id)}` : '';
  const back = v.kind === 'job' && v.job
    ? (v.stepNumber ? { href: `${jobHref}/step/${v.stepNumber}`, label: `Back to step ${v.stepNumber}` } : { href: jobHref, label: 'Back to the job' })
    : v.kind === 'dx' && v.live ? { href: '#/diagnose/results', label: 'Back to the diagnosis' } : null;

  return `
    <a class="back-link" href="#/notes">${icon('chevron-left', 20)} Job notes</a>
    <p class="step-label">${v.kind === 'job' ? 'Job notes' : v.kind === 'dx' ? (v.live ? 'Diagnosis in progress' : 'Earlier diagnosis') : 'Loose note'}</p>
    <h1>${esc(heading)}</h1>
    ${back ? `<a class="row-link" href="${back.href}"><span>${esc(back.label)}</span>${icon('chevron-right', 20)}</a>` : ''}
    ${v.stepLabel ? `<p class="hint">Dated notes and photos you add now are labelled "${esc(v.stepLabel)}".</p>` : ''}

    <div class="form stack" id="note-form">
      ${v.kind === 'note' ? `
        <label for="note-title">Title</label>
        <input id="note-title" data-field="title" type="text" autocomplete="off" value="${esc(note.title)}" placeholder="For example: rear door lock">` : ''}
      ${factsMarkup(v)}
      ${FIELDS.map((field) => `
        <label for="note-${field.key}">${field.label}</label>
        <textarea id="note-${field.key}" data-field="${field.key}" rows="3" placeholder="${esc(field.placeholder)}">${esc(note[field.key])}</textarea>
        <p class="hint">${field.hint}</p>`).join('')}
    </div>
    <p class="hint" id="note-saved" aria-live="polite">${v.exists ? 'Saved on this device ' + esc(formatDate(note.updatedAt)) + '.' : 'Saved on this device as you type.'}</p>

    <h2>Dated notes</h2>
    <form class="form stack" id="line-form">
      <label for="line-text">Add a note with today's date</label>
      <textarea id="line-text" rows="3" placeholder="What you did, saw or measured"></textarea>
      <button type="submit" class="btn btn-secondary">Add note</button>
    </form>
    ${linesMarkup(note)}

    <h2>Photos</h2>
    <p class="hint">Stored on this device, made smaller to save space. They are included in a backup.</p>
    ${photosMarkup(v)}
    <label class="btn btn-secondary file-btn" for="photo-input">Add a photo</label>
    <input class="sr-only" id="photo-input" type="file" accept="image/*" multiple>

    <h2>Job summary</h2>
    <p>One block of text to paste into an AI chat or a message to a mechanic when you have signal. It holds the vehicle, the symptoms, what is established and ruled out, what you have with you, the steps done and where you are stuck.</p>
    <div class="form stack">
      <label for="note-question">My question</label>
      <textarea id="note-question" data-field="question" rows="3" placeholder="For example: what should I check next?">${esc(note.question)}</textarea>
    </div>
    <button type="button" class="btn" id="copy-summary">Copy job summary</button>
    <details class="fold" id="summary-fold">
      <summary>See the summary text</summary>
      <div class="fold-body">
        <p class="hint">If the copy button does not work, tap in the box, choose Select All, then Copy.</p>
        <textarea class="summary-text" id="summary-text" rows="16" readonly aria-label="Job summary text"></textarea>
      </div>
    </details>
    <p class="hint">Your VIN and photos are not in the summary. Copying does not send anything: you choose where to paste it.</p>

    <h2>Answers</h2>
    <section class="notice notice-warn">
      <p class="notice-title">Treat every figure in an answer as UNVERIFIED</p>
      <p>An AI chat or a forum can be wrong. Check any torque, clearance, capacity or part number in your workshop manual before you use it.</p>
    </section>
    <form class="form stack" id="answer-form">
      <label for="answer-text">Paste a useful answer here to keep it with this note</label>
      <textarea id="answer-text" rows="4" placeholder="Paste the answer"></textarea>
      <button type="submit" class="btn btn-secondary">Save answer</button>
    </form>
    ${answersMarkup(note)}

    ${v.exists ? `
      <h2>Delete</h2>
      <button type="button" class="btn btn-quiet" id="delete-note">${confirmDelete ? 'Tap again to delete this note and its photos' : 'Delete this note'}</button>` : ''}`;
}

/* ---------- view: one photo ---------- */

function renderPhoto(v, photoId) {
  const photo = v.note.photos.find((p) => p.id === photoId);
  if (!photo) {
    return `
      <a class="back-link" href="${v.base}">${icon('chevron-left', 20)} Back to the note</a>
      <h1>Photo not found</h1>
      <a class="btn" href="${v.base}">Back to the note</a>`;
  }
  return `
    <a class="back-link" href="${v.base}">${icon('chevron-left', 20)} Back to the note</a>
    <h1>Photo</h1>
    <p class="hint">${esc(formatDate(photo.at))}${photo.stepLabel ? ' · ' + esc(photo.stepLabel) : ''} · ${esc(formatBytes(photo.size))}</p>
    <img class="photo-full" data-photo="${esc(photo.id)}" alt="${esc(photo.caption || 'Photo, no caption')}">
    <form class="form stack" id="caption-form">
      <label for="caption">Caption</label>
      <input id="caption" type="text" autocomplete="off" value="${esc(photo.caption)}" placeholder="What does it show?">
      <button type="submit" class="btn">Save caption</button>
    </form>
    <button type="button" class="btn btn-quiet" id="delete-photo">${confirmDelete ? 'Tap again to delete this photo' : 'Delete this photo'}</button>`;
}

async function showPictures(screen) {
  for (const image of screen.querySelectorAll('img[data-photo]')) {
    const record = await store.getPhoto(image.dataset.photo);
    if (!record || !record.data) { image.alt = 'This photo is missing from the device'; image.classList.add('photo-missing'); continue; }
    const url = URL.createObjectURL(new Blob([record.data], { type: record.type || 'image/jpeg' }));
    pictureUrls.push(url);
    image.src = url;
  }
}

/* ---------- wiring ---------- */

function mountNote(screen, ctx) {
  const v = view;
  const savedLine = screen.querySelector('#note-saved');
  let timer = null;
  const flush = async () => {
    clearTimeout(timer);
    timer = null;
    for (const box of screen.querySelectorAll('[data-field]')) v.note[box.dataset.field] = box.value;
    if (!v.exists && !store.noteHasContent(v.note)) return; // nothing typed yet: do not create an empty note
    try {
      await save();
      if (savedLine) savedLine.textContent = 'Saved on this device.';
    } catch (e) {
      if (savedLine) savedLine.textContent = 'Could not save: ' + String(e && e.message || e);
    }
  };
  const fillSummary = () => {
    for (const box of screen.querySelectorAll('[data-field]')) v.note[box.dataset.field] = box.value;
    const text = summaryText(ctx);
    screen.querySelector('#summary-text').value = text;
    return text;
  };

  screen.addEventListener('input', (event) => {
    if (!event.target.closest('[data-field]')) return;
    if (savedLine) savedLine.textContent = 'Saving…';
    clearTimeout(timer);
    timer = setTimeout(flush, 500);
  });
  screen.addEventListener('focusout', (event) => { if (event.target.closest('[data-field]') && timer) flush(); });
  screen.querySelector('#summary-fold').addEventListener('toggle', fillSummary);

  screen.querySelector('#line-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const box = screen.querySelector('#line-text');
    const text = box.value.trim();
    if (!text) { toast('Type the note first.'); return; }
    await flush();
    v.note.lines.unshift({ at: Date.now(), text, step: v.stepId, stepLabel: v.stepLabel });
    await save();
    toast('Note added.');
    ctx.rerender();
  });

  screen.querySelector('#answer-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const text = screen.querySelector('#answer-text').value.trim();
    if (!text) { toast('Paste the answer first.'); return; }
    await flush();
    v.note.answers.unshift({ at: Date.now(), text });
    await save();
    toast('Answer saved with this note.');
    ctx.rerender();
  });

  screen.querySelector('#photo-input').addEventListener('change', async (event) => {
    const files = [...(event.target.files || [])];
    if (!files.length) return;
    await flush();
    let added = 0;
    let failed = '';
    for (const file of files) {
      try {
        await store.addPhoto(v.note, file, { step: v.stepId, stepLabel: v.stepLabel }, Date.now() + added);
        added += 1;
      } catch (e) { failed = String(e && e.message || e); }
    }
    if (added) { await save(); }
    toast(failed ? `${added} added. One could not be stored: ${failed}.` : added === 1 ? 'Photo added.' : `${added} photos added.`);
    ctx.rerender();
  });

  screen.addEventListener('click', async (event) => {
    if (event.target.closest('#copy-summary')) {
      const text = fillSummary(); // built at once, so the copy still counts as part of your tap
      let copied = false;
      try { await navigator.clipboard.writeText(text); copied = true; } catch (e) { copied = false; }
      if (copied) { toast('Job summary copied. Paste it where you want it.'); }
      else {
        const fold = screen.querySelector('#summary-fold');
        fold.open = true;
        const box = screen.querySelector('#summary-text');
        box.focus();
        box.select();
        toast('Could not copy by itself. The text is selected: choose Copy.');
      }
      flush();
      return;
    }
    const line = event.target.closest('[data-drop-line]');
    if (line) {
      await flush();
      v.note.lines = v.note.lines.filter((l) => String(l.at) !== line.dataset.dropLine);
      await save();
      ctx.rerender();
      return;
    }
    const answer = event.target.closest('[data-drop-answer]');
    if (answer) {
      await flush();
      v.note.answers = v.note.answers.filter((a) => String(a.at) !== answer.dataset.dropAnswer);
      await save();
      ctx.rerender();
      return;
    }
    if (event.target.closest('#delete-note')) {
      if (!confirmDelete) { await flush(); confirmDelete = true; ctx.rerender(); return; }
      confirmDelete = false;
      await store.deleteNote(v.note);
      toast('Note deleted.');
      ctx.navigate('notes');
    }
  });
}

function mountPhoto(screen, ctx, photoId) {
  const v = view;
  const photo = v.note.photos.find((p) => p.id === photoId);
  if (!photo) return;
  screen.querySelector('#caption-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    photo.caption = screen.querySelector('#caption').value.trim();
    await save();
    toast('Caption saved.');
  });
  screen.querySelector('#delete-photo').addEventListener('click', async () => {
    if (!confirmDelete) { confirmDelete = true; ctx.rerender(); return; }
    confirmDelete = false;
    await store.removePhoto(v.note, photoId);
    toast('Photo deleted.');
    ctx.navigate(v.base.slice(2));
  });
}

export default {
  title: 'Job notes',
  tab: 'notes',
  hasForm: (ctx) => ctx.params.length > 0, // a note has text boxes: never redraw it while typing

  async render(ctx) {
    for (const url of pictureUrls) URL.revokeObjectURL(url);
    pictureUrls = [];
    if (ctx.fresh) confirmDelete = false;
    view = null;
    if (!ctx.params.length) return renderList();
    if (ctx.params[0] === 'note' && ctx.params[1] === 'new') {
      // Give the new note its own address, without leaving "new" in the Back history.
      window.location.replace('#/notes/note/' + Date.now());
      return '<p class="loading">Starting a new note…</p>';
    }
    const loaded = await load(ctx);
    if (loaded.missing) return missingMarkup(loaded.missing);
    view = loaded;
    if (ctx.params[2] === 'photo') return renderPhoto(view, ctx.params[3]);
    return renderNote(view, ctx);
  },

  async mount(root, ctx) {
    const screen = root.querySelector('.screen');
    if (!view) return;
    showPictures(screen);
    if (ctx.params[2] === 'photo') mountPhoto(screen, ctx, ctx.params[3]);
    else mountNote(screen, ctx);
  }
};
