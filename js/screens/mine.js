/*
  Your own faults and jobs. Views, chosen by the address:
    #/mine                   the list, and "paste as JSON"
    #/mine/fault/new         the form for a new fault
    #/mine/job/new           the form for a new job
    #/mine/fault/<id>        change, copy or delete one of your faults
    #/mine/job/<id>          change, copy or delete one of your jobs

  What you add is kept on this device, checked by the same rules as the files
  in the content folder (js/kb.js), and shown by the same screens. "Copy as
  JSON" gives you the file to put in the content folder on a laptop.
  The form is turned into a fault or a job by js/custom.js.
*/

import { esc, icon, toast, formatDate } from '../ui.js';
import { getContent, reloadContent, customFileName as fileName } from '../content.js';
import { SYSTEMS } from '../schema.js';
import * as store from '../userdata.js';
import * as custom from '../custom.js';

let draft = null;          // the form being filled in
let draftFor = '';         // the address the draft belongs to
let problems = [];         // what was missing the last time Save was tapped
let confirmDelete = false;

const DIFFICULTY = ['', '1 Very easy', '2 Easy', '3 Moderate', '4 Hard', '5 Specialist'];

/* ---------- small form pieces ---------- */

function textBox(key, label, value, { hint = '', placeholder = '', rows = 0, mode = 'text', path = '' } = {}) {
  const id = 'f-' + (path ? path.replace(/\W+/g, '-') + '-' : '') + key;
  const field = rows
    ? `<textarea id="${id}" data-key="${key}" data-path="${path}" rows="${rows}" placeholder="${esc(placeholder)}">${esc(value)}</textarea>`
    : `<input id="${id}" data-key="${key}" data-path="${path}" type="text" inputmode="${mode}" autocomplete="off" value="${esc(value)}" placeholder="${esc(placeholder)}">`;
  return `<label for="${id}">${label}</label>${field}${hint ? `<p class="hint">${hint}</p>` : ''}`;
}

function selectBox(key, label, value, options, hint = '') {
  return `
    <label for="f-${key}">${label}</label>
    <select id="f-${key}" data-key="${key}">
      ${options.map((o) => `<option value="${esc(o.value)}" ${String(o.value) === String(value) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}
    </select>${hint ? `<p class="hint">${hint}</p>` : ''}`;
}

function tickBox(key, label, on) {
  return `
    <button type="button" class="tick-row" data-tick="${key}" aria-pressed="${!!on}">
      <span class="tick-box" aria-hidden="true">${on ? icon('check', 20) : ''}</span>
      <span>${label}</span>
    </button>`;
}

const systemOptions = SYSTEMS.map((s) => ({ value: s, label: s.charAt(0).toUpperCase() + s.slice(1) }));
const difficultyOptions = [1, 2, 3, 4, 5].map((n) => ({ value: n, label: DIFFICULTY[n] }));

function bushFields(d) {
  return `
    <h2>Bush option</h2>
    <p class="hint">Every entry must have a temporary bush fix, or say plainly that there is no safe one.</p>
    ${tickBox('noBush', 'There is no safe bush option', d.noBush)}
    ${d.noBush
      ? textBox('noBushWhy', 'Why not, and what to do instead', d.noBushWhy, { rows: 3, placeholder: 'For example: the vehicle must not be driven. Recover it.' })
      : `
      ${textBox('bushAchieves', 'What the bush fix achieves', d.bushAchieves, { rows: 2 })}
      ${textBox('bushSteps', 'Steps', d.bushSteps, { rows: 4, hint: 'One step per line.' })}
      ${textBox('bushLasts', 'How long it should last', d.bushLasts)}
      ${textBox('bushRisks', 'Risks', d.bushRisks, { rows: 3, hint: 'One per line.' })}
      ${textBox('bushSpeed', 'Maximum safe speed', d.bushSpeed, { placeholder: 'Write it in words if you are not sure of a number' })}
      ${textBox('bushDistance', 'Maximum safe distance', d.bushDistance)}`}`;
}

function symptomPicker(kb, d) {
  const groups = kb.groups.map((group) => {
    const symptoms = [...kb.symptoms.values()].filter((s) => s.group === group.id);
    if (!symptoms.length) return '';
    const picked = symptoms.filter((s) => d.symptoms.includes(s.id)).length;
    return `
      <details class="fold" ${picked ? 'open' : ''}>
        <summary>${esc(group.label)}${picked ? ` (${picked} picked)` : ''}</summary>
        <div class="fold-body"><div class="chips">
          ${symptoms.map((s) => `<button type="button" class="chip" data-symptom-pick="${esc(s.id)}" aria-pressed="${d.symptoms.includes(s.id)}">${esc(s.label)}</button>`).join('')}
        </div></div>
      </details>`;
  }).join('');
  return `
    <h2>Symptoms</h2>
    <p class="hint">Pick the symptom chips this fault should be found by. Diagnose lists it when one of them is picked.</p>
    ${groups}
    ${textBox('keywords', 'Words to find it by', d.keywords, { hint: 'Separate with commas. Used when you describe a fault in your own words.', placeholder: 'For example: door lock, latch' })}`;
}

function faultForm(kb, d) {
  return `
    ${textBox('title', 'Title', d.title, { placeholder: 'For example: rear door will not latch' })}
    ${selectBox('system', 'System', d.system, systemOptions)}
    ${textBox('summary', 'What goes wrong', d.summary, { rows: 3 })}
    ${textBox('why', 'Why it happens', d.why, { rows: 3 })}
    ${selectBox('commonness', 'How common is it?', d.commonness, custom.COMMONNESS_WORDS.map((w) => ({ value: w, label: w.charAt(0).toUpperCase() + w.slice(1) })))}
    ${textBox('safety', 'Safety warnings', d.safety, { rows: 3, hint: 'One per line. At least one.' })}
    ${symptomPicker(kb, d)}

    <h2>Quick test</h2>
    ${textBox('testSteps', 'Steps', d.testSteps, { rows: 4, hint: 'One step per line.' })}
    ${textBox('testFail', 'What you see if this IS the cause', d.testFail, { rows: 2 })}
    ${textBox('testPass', 'What you see if it is NOT the cause', d.testPass, { rows: 2 })}
    ${tickBox('testSure', 'The test is conclusive: it confirms or rules out this cause', d.testSure)}
    ${textBox('testMinutes', 'Minutes', d.testMinutes, { mode: 'numeric' })}
    ${selectBox('testDifficulty', 'Difficulty', d.testDifficulty, difficultyOptions)}
    ${textBox('needs', 'Tools and parts needed', d.needs, { rows: 2, hint: 'One per line. Optional.' })}

    <h2>Repair</h2>
    ${selectBox('fieldFix', 'Can it be fixed in the field?', d.fieldFix, [
      { value: 'yes', label: 'Yes, properly' }, { value: 'temporary', label: 'Temporarily' }, { value: 'no', label: 'No' }])}
    ${textBox('workshopSummary', 'The proper repair', d.workshopSummary, { rows: 3 })}
    ${textBox('workshopSteps', 'Steps of the proper repair', d.workshopSteps, { rows: 4, hint: 'One step per line. Optional.' })}
    ${textBox('garage', 'What to tell a garage', d.garage, { rows: 3 })}
    ${bushFields(d)}`;
}

function jobForm(d) {
  return `
    ${textBox('title', 'Title', d.title, { placeholder: 'For example: change the cab air filter' })}
    ${selectBox('system', 'System', d.system, systemOptions)}
    ${textBox('summary', 'What the job is for', d.summary, { rows: 3 })}
    ${textBox('minutes', 'Time, in minutes', d.minutes, { mode: 'numeric' })}
    ${selectBox('difficulty', 'Difficulty', d.difficulty, difficultyOptions)}
    ${textBox('safety', 'Safety warnings', d.safety, { rows: 3, hint: 'One per line. At least one.' })}
    ${textBox('needs', 'Tools, parts and consumables', d.needs, { rows: 3, hint: 'One per line. Optional.' })}
    ${textBox('before', 'Before you start', d.before, { rows: 2, hint: 'One per line. Optional.' })}

    <h2>Steps</h2>
    ${d.steps.map((step, i) => `
      <section class="card form stack" data-step-card="${i}">
        <p class="step-label">Step ${i + 1}</p>
        ${textBox('title', 'Title', step.title, { path: 'steps.' + i })}
        ${textBox('do', 'What to do', step.do, { rows: 4, hint: 'One instruction per line.', path: 'steps.' + i })}
        ${textBox('expect', 'What you should see or feel', step.expect, { rows: 2, path: 'steps.' + i })}
        ${textBox('mistake', 'What a mistake looks like', step.mistake, { rows: 2, path: 'steps.' + i })}
        ${textBox('warning', 'Warning', step.warning, { rows: 2, hint: 'Shown in red above the step. Optional.', path: 'steps.' + i })}
        ${textBox('ifStop', 'If you stop here', step.ifStop, { rows: 2, hint: 'The state the vehicle is in if you stop at this step. Optional.', path: 'steps.' + i })}
        ${d.steps.length > 1 ? `<button type="button" class="btn btn-quiet btn-small" data-drop-step="${i}">Remove step ${i + 1}</button>` : ''}
      </section>`).join('')}
    <button type="button" class="btn btn-secondary" id="add-step">Add a step</button>

    <h2>How do I know it worked?</h2>
    ${textBox('checks', 'Checks', d.checks, { rows: 3, hint: 'One per line. At least one.' })}
    ${textBox('ifNot', 'If a check fails', d.ifNot, { rows: 2, hint: 'Optional.' })}
    ${textBox('garage', 'What to tell a garage', d.garage, { rows: 3 })}
    ${bushFields(d)}`;
}

/* ---------- view: the list ---------- */

async function renderList() {
  const { kb } = await getContent();
  const records = (await store.allCustom()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const row = (record) => {
    const loaded = record.kind === 'fault' ? kb.faults.has(record.data.id) : kb.jobs.has(record.data.id);
    return `
      <li><a class="row-link" href="#/mine/${record.kind}/${encodeURIComponent(record.data.id)}">
        <span>
          <span class="row-label">${esc(record.data.title || record.data.id)}</span>
          <span class="row-note">${record.kind === 'fault' ? 'Fault' : 'Job'} · ${loaded ? 'in use' : 'LEFT OUT: it has a mistake'} · changed ${esc(formatDate(record.updatedAt))}</span>
        </span>
        ${icon('chevron-right', 20)}
      </a></li>`;
  };
  return `
    <a class="back-link" href="#/more">${icon('chevron-left', 20)} More</a>
    <h1>My own faults and jobs</h1>
    <p class="lede">Add a fault or a job the guide does not have. It is kept on this device and included in a backup.</p>
    ${records.length ? `<ul class="link-list">${records.map(row).join('')}</ul>` : '<section class="card"><p>You have not added anything yet.</p></section>'}
    <div class="button-stack">
      <a class="btn" href="#/mine/fault/new">Add a fault</a>
      <a class="btn btn-secondary" href="#/mine/job/new">Add a job</a>
    </div>

    <details class="fold">
      <summary>Paste a fault or a job as JSON</summary>
      <div class="fold-body form stack">
        <p class="hint">For an entry written on a laptop in the format described in docs/CONTENT-FORMAT.md. It is checked before it is used.</p>
        <label for="paste-json">The JSON text</label>
        <textarea id="paste-json" rows="6" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder='{ "schema": "fault/1", ...'></textarea>
        <button type="button" class="btn btn-secondary" id="paste-save">Check and add</button>
        <div id="paste-problems"></div>
      </div>
    </details>

    <section class="notice notice-warn">
      <p class="notice-title">Your own entries are not reviewed by anyone</p>
      <p>They show the tag "My own entry". Anything you write as a figure is your own responsibility: check it in the workshop manual.</p>
    </section>
    <p class="hint">To make an entry part of the guide for good, open it, tap "Copy as JSON", and on a laptop save the text as a file in content/faults or content/jobs and list it in content/index.json.</p>`;
}

async function addRecord(data, draftOf = null) {
  const kind = data.schema === 'job/1' ? 'job' : 'fault';
  const id = custom.recordId(kind, data.id);
  const existing = await store.getCustom(id);
  const record = { ...(existing || {}), id, kind, data, draft: draftOf };
  await store.saveCustom(record);
  const content = await reloadContent();
  const errors = content.errors.filter((p) => p.file === fileName(record)).map((p) => p.message);
  return { record, errors };
}

function mountList(screen, ctx) {
  screen.addEventListener('click', async (event) => {
    if (!event.target.closest('#paste-save')) return;
    const out = screen.querySelector('#paste-problems');
    const fail = (messages) => {
      out.innerHTML = `<section class="notice notice-bad"><p class="notice-title">Not added</p><ul class="plain-list">${messages.map((m) => `<li>${esc(m)}</li>`).join('')}</ul></section>`;
    };
    let data;
    try { data = JSON.parse(screen.querySelector('#paste-json').value); }
    catch (e) { fail(['This is not valid JSON: ' + String(e && e.message || e)]); return; }
    if (!data || typeof data !== 'object' || Array.isArray(data) || !['fault/1', 'job/1'].includes(data.schema)) {
      fail(['"schema" must be "fault/1" or "job/1".']); return;
    }
    if (typeof data.id !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(data.id)) { fail(['"id" must be lower-case letters, numbers and hyphens.']); return; }
    const { kb } = await getContent();
    const kind = data.schema === 'job/1' ? 'job' : 'fault';
    const builtIn = kind === 'job' ? kb.jobs.get(data.id) : kb.faults.get(data.id);
    if (builtIn && !builtIn.custom) { fail([`The id "${data.id}" is already used by a ${kind} that came with the guide. Change the id.`]); return; }
    const { errors } = await addRecord(data);
    if (errors.length) {
      await store.removeCustom(custom.recordId(kind, data.id));
      await reloadContent();
      fail(errors);
      return;
    }
    toast('Added.');
    ctx.navigate(`mine/${kind}/${encodeURIComponent(data.id)}`);
  });
}

/* ---------- view: one entry ---------- */

async function renderOne(ctx) {
  const { kb } = await getContent();
  const [kind, id] = ctx.params;
  if (!['fault', 'job'].includes(kind) || !id) return renderList();
  const isNew = id === 'new';
  const record = isNew ? null : await store.getCustom(custom.recordId(kind, id));
  if (!isNew && !record) {
    return `
      <a class="back-link" href="#/mine">${icon('chevron-left', 20)} My own faults and jobs</a>
      <h1>Not found</h1>
      <a class="btn" href="#/mine">Back</a>`;
  }
  const address = kind + '/' + id;
  if (draftFor !== address) {
    draft = isNew ? (kind === 'job' ? custom.emptyJobDraft() : custom.emptyFaultDraft()) : (record.draft ? JSON.parse(JSON.stringify(record.draft)) : null);
    draftFor = address;
    problems = [];
  }
  const loaded = record && (kind === 'fault' ? kb.faults.has(id) : kb.jobs.has(id));
  const openHref = kind === 'fault' ? `#/diagnose/fault/${encodeURIComponent(id)}` : `#/jobs/${encodeURIComponent(id)}`;
  const content = await getContent();
  const errors = record ? content.errors.filter((p) => p.file === fileName(record)).map((p) => p.message) : [];

  return `
    <a class="back-link" href="#/mine">${icon('chevron-left', 20)} My own faults and jobs</a>
    <h1>${isNew ? (kind === 'job' ? 'Add a job' : 'Add a fault') : esc(record.data.title || id)}</h1>
    ${record ? `
      ${errors.length ? `
        <section class="notice notice-bad">
          <p class="notice-title">This entry has a mistake and is left out of the guide</p>
          <ul class="plain-list">${errors.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>
        </section>` : ''}
      <div class="button-stack">
        ${loaded ? `<a class="btn btn-secondary" href="${openHref}">Open it in the guide</a>` : ''}
        <button type="button" class="btn btn-secondary" id="copy-json">Copy as JSON</button>
      </div>` : ''}
    ${problems.length ? `
      <section class="notice notice-bad" id="draft-problems">
        <p class="notice-title">Not saved yet: ${problems.length} ${problems.length === 1 ? 'thing is' : 'things are'} missing</p>
        <ul class="plain-list">${problems.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
      </section>` : ''}

    ${draft ? `
      <p class="hint">Write plain English, metric first with imperial in brackets. Do not type a torque, clearance or capacity from memory: write "look this up in the manual" and name the section.</p>
      <div class="form stack" id="draft-form">${kind === 'job' ? jobForm(draft) : faultForm(kb, draft)}</div>
      <div class="sticky-bar"><button type="button" class="btn" id="draft-save">${isNew ? 'Save and add to the guide' : 'Save changes'}</button></div>` : `
      <p class="hint">This entry was pasted as JSON, so it has no form. To change it, delete it and paste the corrected text.</p>`}
    ${record ? `<button type="button" class="btn btn-quiet" id="delete-entry">${confirmDelete ? 'Tap again to delete this entry' : 'Delete this entry'}</button>` : ''}`;
}

function readForm(screen) {
  for (const box of screen.querySelectorAll('#draft-form [data-key]')) {
    const path = box.dataset.path;
    if (path) { const [, index] = path.split('.'); if (draft.steps[Number(index)]) draft.steps[Number(index)][box.dataset.key] = box.value; }
    else draft[box.dataset.key] = box.value;
  }
}

function mountOne(screen, ctx) {
  const [kind, id] = ctx.params;
  const isNew = id === 'new';
  const warned = screen.querySelector('#draft-problems');
  if (warned) warned.scrollIntoView({ block: 'start' });

  screen.addEventListener('input', () => { if (draft) readForm(screen); });
  screen.addEventListener('click', async (event) => {
    const tick = event.target.closest('[data-tick]');
    if (tick && draft) { readForm(screen); draft[tick.dataset.tick] = !draft[tick.dataset.tick]; ctx.rerender(); return; }
    const pick = event.target.closest('[data-symptom-pick]');
    if (pick && draft) {
      const symptom = pick.dataset.symptomPick;
      const on = draft.symptoms.includes(symptom);
      draft.symptoms = on ? draft.symptoms.filter((s) => s !== symptom) : [...draft.symptoms, symptom];
      pick.setAttribute('aria-pressed', String(!on));
      return;
    }
    if (event.target.closest('#add-step') && draft) {
      readForm(screen);
      draft.steps.push(custom.emptyStepDraft(draft.nextStep));
      draft.nextStep += 1;
      await ctx.rerender();
      const cards = document.querySelectorAll('[data-step-card]');
      if (cards.length) cards[cards.length - 1].scrollIntoView({ block: 'start' });
      return;
    }
    const drop = event.target.closest('[data-drop-step]');
    if (drop && draft) { readForm(screen); draft.steps.splice(Number(drop.dataset.dropStep), 1); ctx.rerender(); return; }

    if (event.target.closest('#draft-save') && draft) {
      readForm(screen);
      problems = custom.draftProblems(draft);
      if (problems.length) { ctx.rerender(); return; }
      const { kb } = await getContent();
      if (isNew) {
        const taken = (candidate) => (kind === 'job' ? kb.jobs.has(candidate) : kb.faults.has(candidate));
        draft.id = custom.freeId(draft.title, taken);
      }
      const { errors } = await addRecord(custom.build(draft), JSON.parse(JSON.stringify(draft)));
      const target = `mine/${kind}/${encodeURIComponent(draft.id)}`;
      draftFor = kind + '/' + draft.id; // keep the form as it is on the entry's own page
      toast(errors.length ? 'Saved, but it has a mistake and is left out. See the list.' : 'Saved. It is now part of the guide on this device.');
      if (isNew) ctx.navigate(target); else ctx.rerender();
      return;
    }
    if (event.target.closest('#copy-json')) {
      const record = await store.getCustom(custom.recordId(kind, id));
      try { await navigator.clipboard.writeText(JSON.stringify(record.data, null, 2)); toast('Copied. Save it as a .json file in the content folder on a laptop.'); }
      catch (e) { toast('Could not copy on this device.'); }
      return;
    }
    if (event.target.closest('#delete-entry')) {
      if (!confirmDelete) { if (draft) readForm(screen); confirmDelete = true; ctx.rerender(); return; }
      confirmDelete = false;
      await store.removeCustom(custom.recordId(kind, id));
      await reloadContent();
      draftFor = '';
      toast('Deleted.');
      ctx.navigate('mine');
    }
  });
}

export default {
  title: 'My own faults and jobs',
  tab: 'more',
  hasForm: true,

  async render(ctx) {
    if (ctx.fresh) confirmDelete = false;
    if (!ctx.params.length) return renderList();
    return renderOne(ctx);
  },

  mount(root, ctx) {
    const screen = root.querySelector('.screen');
    if (ctx.params.length >= 2) mountOne(screen, ctx);
    else mountList(screen, ctx);
  }
};
