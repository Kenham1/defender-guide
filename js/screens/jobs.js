/*
  Jobs: guided walkthroughs. Views, chosen by the address:
    #/jobs                      the job menu, with jobs in progress at the top
    #/jobs/<job>                before you start: safety, time, what you have with you
    #/jobs/<job>/steps          every step in one list, to jump about
    #/jobs/<job>/step/<n>       ONE step, with Back, Stuck and Done
    #/jobs/<job>/stuck/<n>      stuck on step n
    #/jobs/<job>/finish         how do I know it worked
  The rules (ticking, skipping, resuming) are in js/jobrun.js.
  Progress is saved on the device after every tap (js/jobstore.js).
*/

import { esc, icon, toast, formatDate } from '../ui.js';
import { getContent, getUserData, itemInfo } from '../content.js';
import { rich } from '../values.js';
import { effort, statusTag, bushBlock, diagramBlock, DIFFICULTY, minutesText } from '../render.js';
import * as run from '../jobrun.js';
import { getProgress, saveProgress, clearProgress, allProgress } from '../jobstore.js';

export const TOTAL_JOBS_PLANNED = 12;
const KIND_HEADING = {
  tool: 'Tools',
  part: 'Parts',
  consumable: 'Consumables',
  'special tool': 'Special tools',
  also: 'Also needed (not on your carried list)'
};

let confirmReset = false; // "Start again" needs two taps

function lookups(kb, user) {
  return {
    carriedOf: (id) => { const item = itemInfo(kb, user, id); return item.known ? item.carried : undefined; },
    nameOf: (id) => itemInfo(kb, user, id).name
  };
}

function progressBar(c, label) {
  return `
    <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="${c.total}" aria-valuenow="${c.handled}" aria-label="${esc(label)}">
      <span style="width:${c.percent}%"></span>
    </div>`;
}

function jobHref(job, tail = '') {
  return `#/jobs/${encodeURIComponent(job.id)}${tail}`;
}

function notFound() {
  return `
    <h1>Job not found</h1>
    <p>This job is not in the content that is loaded.</p>
    <a class="btn" href="#/jobs">Back to Jobs</a>`;
}

/* ---------- view 1: the job menu ---------- */

function renderMenu(kb, progressMap, errorCount) {
  const jobs = [...kb.jobs.values()].sort((a, b) => (a.number || 99) - (b.number || 99));
  const active = jobs.filter((job) => progressMap.has(job.id) && run.inProgress(progressMap.get(job.id)));

  const row = (job) => {
    const progress = progressMap.get(job.id);
    const state = progress ? run.statusLine(job, progress, formatDate) : 'Not started';
    return `
      <li><a class="row-link" href="${jobHref(job)}">
        <span><span class="row-label">${job.number ? job.number + '. ' : ''}${esc(job.title)}</span>
        <span class="row-note">${esc(effort(job.difficulty, job.minutes))} · ${esc(state)}</span></span>
        ${icon('chevron-right', 20)}
      </a></li>`;
  };

  return `
    <h1>Jobs</h1>
    <p class="lede">Pick a job. You get the tools, parts and safety first, then one step at a time.</p>

    ${active.length ? `
      <h2>In progress</h2>
      ${active.map((job) => {
        const progress = progressMap.get(job.id);
        const c = run.counts(job, progress);
        const open = run.firstOpen(job, progress);
        const target = open === -1 ? jobHref(job, '/finish') : jobHref(job, '/step/' + (run.clampIndex(job, progress.at) + 1));
        return `
          <section class="card job-active">
            <p class="job-active-title">${esc(job.title)}</p>
            <p class="hint">${esc(run.statusLine(job, progress, formatDate))}. Last worked on ${esc(formatDate(progress.updatedAt))}.</p>
            ${progressBar(c, 'Steps ticked')}
            <a class="btn" href="${target}">${open === -1 ? 'Check that it worked' : 'Resume at step ' + (run.clampIndex(job, progress.at) + 1)}</a>
          </section>`;
      }).join('')}` : ''}

    <h2>All jobs</h2>
    ${jobs.length
      ? `<ul class="link-list">${jobs.map(row).join('')}</ul>`
      : errorCount
        ? `<section class="notice notice-bad">
             <p class="notice-title">No jobs could be loaded</p>
             <p>A content file has a mistake in it and has been left out. Open the content check to see what is wrong.</p>
             <a class="btn btn-small btn-secondary" href="#/content">Content check</a>
           </section>`
        : '<section class="card"><p>No jobs are in the content folder yet.</p></section>'}
    <p class="hint">${jobs.length} of ${TOTAL_JOBS_PLANNED} jobs loaded. The rest arrive in the content batches.</p>`;
}

/* ---------- view 2: before you start ---------- */

function needsMarkup(kb, user, job, progress) {
  const rows = run.needs(job, progress, lookups(kb, user).carriedOf, lookups(kb, user).nameOf);
  if (!rows.length) return { markup: '<p class="hint">Nothing is listed for this job.</p>', rows };
  const groups = ['tool', 'part', 'consumable', 'special tool', 'also']
    .map((kind) => ({ kind, rows: rows.filter((row) => row.kind === kind) }))
    .filter((group) => group.rows.length);

  const one = (row) => {
    const item = row.id ? itemInfo(kb, user, row.id) : null;
    const state = row.have === true ? 'yes' : row.have === false ? 'no' : 'ask';
    let note = '';
    if (row.onList && row.from === 'list') note = row.have ? 'Your list says carried' + (item.qty > 1 ? ' × ' + item.qty : '') : 'Your list says not carried';
    else if (row.onList) note = row.have ? 'You said you have it' : 'You said you do not have it';
    else note = row.have === null ? 'Not on your list. Do you have it?' : row.have ? 'You said you have it' : 'You said you do not have it';
    return `
      <li class="need need-${state}">
        <div class="need-body">
          <span class="need-name">${row.onList ? esc(row.name) : rich(kb, user, row.name)}</span>
          <span class="need-note">${esc(note)}</span>
          ${item && item.partNumber ? `<span class="need-note">Number on your spares list: <span class="mono">${esc(item.partNumber)}</span>. UNVERIFIED - check the parts catalogue.</span>` : ''}
          ${item && item.note ? `<span class="need-note">${esc(item.note)}</span>` : ''}
        </div>
        <div class="need-toggle" role="group" aria-label="Do you have this with you?">
          <button type="button" data-have="${esc(row.key)}" data-value="yes" aria-pressed="${row.have === true}">Have</button>
          <button type="button" data-have="${esc(row.key)}" data-value="no" aria-pressed="${row.have === false}">Don't have</button>
        </div>
      </li>`;
  };

  const markup = groups.map((group) => `
    <h3 class="sub">${KIND_HEADING[group.kind]}</h3>
    <ul class="need-list">${group.rows.map(one).join('')}</ul>`).join('');
  return { markup, rows };
}

function needsSummary(rows, job) {
  const missing = rows.filter((row) => row.have === false);
  const unanswered = rows.filter((row) => row.have === null);
  if (!missing.length && !unanswered.length) {
    return `<section class="notice notice-good"><p class="notice-title">You have everything listed</p></section>`;
  }
  return `
    ${missing.length ? `
      <section class="notice notice-bad">
        <p class="notice-title">You do not have ${missing.length === 1 ? 'this' : 'these'}</p>
        <ul class="plain-list">${missing.map((row) => `<li>${esc(row.name)}</li>`).join('')}</ul>
        <p>A step that needs something you do not have warns you. ${job.bush ? 'A bush alternative is given further down.' : ''} Substitute tools and other ways round are added to the Stuck button in stage 4.</p>
      </section>` : ''}
    ${unanswered.length ? `<p class="hint">${unanswered.length} ${unanswered.length === 1 ? 'item is' : 'items are'} not answered yet. Tap Have or Don't have.</p>` : ''}`;
}

function startBar(job, progress) {
  const c = run.counts(job, progress);
  if (progress.finishedAt) {
    return `
      <div class="sticky-bar">
        <p class="hint bar-note">Finished ${esc(formatDate(progress.finishedAt))}.</p>
        <div class="bar-row">
          <a class="btn btn-secondary" href="${jobHref(job, '/finish')}">See the checks</a>
          <button type="button" class="btn" data-reset>${confirmReset ? 'Tap again to clear the ticks' : 'Do this job again'}</button>
        </div>
      </div>`;
  }
  if (progress.startedAt) {
    const open = run.firstOpen(job, progress);
    const at = run.clampIndex(job, progress.at) + 1;
    return `
      <div class="sticky-bar">
        ${progressBar(c, 'Steps ticked')}
        <p class="hint bar-note">${c.handled} of ${c.total} steps ticked.</p>
        <div class="bar-row">
          <button type="button" class="btn btn-secondary" data-reset>${confirmReset ? 'Tap again to clear' : 'Start again'}</button>
          <a class="btn" href="${open === -1 ? jobHref(job, '/finish') : jobHref(job, '/step/' + at)}">${open === -1 ? 'Check it worked' : 'Resume at step ' + at}</a>
        </div>
      </div>`;
  }
  return `
    <div class="sticky-bar">
      <button type="button" class="btn" data-start>Start: step 1 of ${job.steps.length}</button>
    </div>`;
}

function renderOverview(kb, user, job, progress, ctx) {
  const { markup, rows } = needsMarkup(kb, user, job, progress);
  const bushFirst = ctx.state.mode === 'bush';
  const bush = `
    <details class="fold fold-major" ${bushFirst && job.bush ? 'open' : ''}>
      <summary>${job.bush ? 'Bush alternative' : 'No safe bush option'}</summary>
      <div class="fold-body">${bushBlock(kb, user, job)}</div>
    </details>`;
  const garage = `
    <details class="fold">
      <summary>If a garage is doing it: what to tell them</summary>
      <div class="fold-body">
        <p class="quote" id="job-garage">${esc(job.garage)}</p>
        <button type="button" class="btn btn-small btn-secondary" id="job-copy">Copy this wording</button>
      </div>
    </details>`;

  return `
    <a class="back-link" href="#/jobs">${icon('chevron-left', 20)} Jobs</a>
    <h1>${esc(job.title)}</h1>
    <p class="cause-tags">
      ${job.number ? `<span class="tag tag-muted">Job ${job.number}</span>` : ''}
      ${statusTag(kb, 'job/' + job.id)}
    </p>
    <p>${rich(kb, user, job.summary)}</p>
    ${job.vehicleNote ? `<section class="card"><p class="hint">On this vehicle</p><p>${rich(kb, user, job.vehicleNote)}</p></section>` : ''}

    <dl class="facts">
      <div><dt>Time</dt><dd>${esc(minutesText(job.minutes))}</dd></div>
      <div><dt>Difficulty</dt><dd>${esc(DIFFICULTY[job.difficulty])} (${job.difficulty} of 5)</dd></div>
      ${job.manual ? `<div><dt>In your workshop manual</dt><dd>${rich(kb, user, job.manual)}</dd></div>` : ''}
    </dl>
    <a class="row-link" href="${jobHref(job, '/steps')}">
      <span>See all ${job.steps.length} steps</span>${icon('chevron-right', 20)}
    </a>

    <h2 id="job-safety">Safety</h2>
    <section class="notice notice-warn">
      <ul class="plain-list">${job.safety.map((s) => `<li>${rich(kb, user, s)}</li>`).join('')}</ul>
      <button type="button" class="tick-row" data-safety aria-pressed="${progress.safetyRead}">
        <span class="tick-box" aria-hidden="true">${progress.safetyRead ? icon('check', 20) : ''}</span>
        <span>I have read these warnings</span>
      </button>
    </section>

    ${(job.before || []).length ? `
      <h2>Before you start</h2>
      <section class="card"><ul class="plain-list">${job.before.map((b) => `<li>${rich(kb, user, b)}</li>`).join('')}</ul></section>` : ''}

    <h2>What do you actually have with you?</h2>
    <p class="hint">Filled in from your carried list. Change anything that is not true today. Your answers are kept with this job.</p>
    <section class="card">${markup}</section>
    ${needsSummary(rows, job)}

    <h2>If you cannot do the full job</h2>
    ${bush}
    ${garage}

    ${startBar(job, progress)}`;
}

function mountOverview(screen, ctx, job, progress) {
  screen.addEventListener('click', async (event) => {
    const have = event.target.closest('[data-have]');
    if (have) {
      const already = have.getAttribute('aria-pressed') === 'true';
      // Tapping the answer that is already lit, on something that is not on your list, clears it.
      const clearable = /^(also|special):/.test(have.dataset.have);
      run.setHave(progress, have.dataset.have, already && clearable ? null : have.dataset.value === 'yes');
      await saveProgress(progress);
      ctx.rerender();
      return;
    }
    if (event.target.closest('[data-safety]')) {
      progress.safetyRead = !progress.safetyRead;
      await saveProgress(progress);
      ctx.rerender();
      return;
    }
    if (event.target.closest('[data-start]')) {
      if (!progress.safetyRead) {
        toast('Read the safety warnings and tick the box first.');
        const target = screen.querySelector('#job-safety');
        if (target) target.scrollIntoView({ block: 'start' });
        return;
      }
      run.start(job, progress);
      run.visit(job, progress, 0);
      await saveProgress(progress);
      ctx.navigate(`jobs/${job.id}/step/1`);
      return;
    }
    if (event.target.closest('[data-reset]')) {
      if (!confirmReset) {
        confirmReset = true;
        ctx.rerender();
        return;
      }
      confirmReset = false;
      const have = progress.have; // what you have with you is still true
      const fresh = await clearProgress(job.id);
      fresh.have = have;
      fresh.safetyRead = false;
      await saveProgress(fresh);
      toast('Ticks cleared. Read the safety warnings again before you start.');
      ctx.rerender();
      return;
    }
    if (event.target.closest('#job-copy')) {
      const text = screen.querySelector('#job-garage').textContent;
      try {
        await navigator.clipboard.writeText(text);
        toast('Copied.');
      } catch (e) {
        toast('Could not copy here. Press and hold the text to copy it.');
      }
    }
  });
}

/* ---------- view 3: every step in one list ---------- */

function renderSteps(kb, user, job, progress) {
  const c = run.counts(job, progress);
  return `
    <a class="back-link" href="${jobHref(job)}">${icon('chevron-left', 20)} ${esc(job.title)}</a>
    <h1>All steps</h1>
    ${progressBar(c, 'Steps ticked')}
    <p class="hint">${c.done} ticked${c.skipped ? ', ' + c.skipped + ' skipped' : ''}, ${c.left} to do. Tap a step to open it.</p>
    <ol class="step-index">
      ${job.steps.map((step, i) => {
        const state = run.stepState(job, progress, i);
        const here = progress.startedAt && !progress.finishedAt && run.clampIndex(job, progress.at) === i;
        return `
          <li><a class="step-row step-${state}" href="${jobHref(job, '/step/' + (i + 1))}">
            <span class="step-mark" aria-hidden="true">${state === 'done' ? icon('check', 18) : state === 'skipped' ? '–' : i + 1}</span>
            <span class="step-row-body">
              <span class="step-row-title">${esc(step.title)}</span>
              <span class="step-row-note">${state === 'done' ? 'Ticked off' : state === 'skipped' ? 'Skipped' : 'To do'}${here ? ' · you are here' : ''}</span>
            </span>
            ${icon('chevron-right', 20)}
          </a></li>`;
      }).join('')}
    </ol>
    <a class="btn btn-secondary" href="${jobHref(job, '/finish')}">How do I know it worked?</a>`;
}

/* ---------- view 4: one step ---------- */

function stepNumber(ctx, job) {
  const n = parseInt(ctx.params[2], 10);
  if (!Number.isFinite(n) || n < 1 || n > job.steps.length) return -1;
  return n - 1;
}

function renderStep(kb, user, job, progress, ctx) {
  const index = stepNumber(ctx, job);
  if (index === -1) {
    return `
      <h1>Step not found</h1>
      <p>This job has ${job.steps.length} steps.</p>
      <a class="btn" href="${jobHref(job)}">Back to the job</a>`;
  }
  const step = job.steps[index];
  const state = run.stepState(job, progress, index);
  const c = run.counts(job, progress);
  const total = job.steps.length;
  const last = index === total - 1;
  const { carriedOf, nameOf } = lookups(kb, user);
  const missing = run.stepMissing(job, progress, step, carriedOf, nameOf);
  const uses = (step.needs || []).map((id) => nameOf(id));
  const backHref = index === 0 ? jobHref(job) : jobHref(job, '/step/' + index);

  return `
    <div class="step-top">
      <a class="back-link" href="${jobHref(job)}">${icon('chevron-left', 20)} ${esc(job.title)}</a>
      <div class="step-count">
        <span>Step ${index + 1} of ${total}</span>
        <a href="${jobHref(job, '/steps')}">All steps</a>
      </div>
      ${progressBar(c, 'Steps ticked')}
    </div>

    <h1>${esc(step.title)}</h1>
    ${state !== 'todo' || step.checkManual ? `
      <p class="cause-tags">
        ${state === 'done' ? '<span class="tag tag-ok">Ticked off</span>' : ''}
        ${state === 'skipped' ? '<span class="tag tag-muted">Skipped</span>' : ''}
        ${step.checkManual ? '<span class="tag tag-review">Check against manual</span>' : ''}
      </p>` : ''}

    ${!progress.safetyRead ? `
      <section class="notice notice-warn">
        <p class="notice-title">Safety warnings not ticked</p>
        <p>Read the warnings for this job before you do any of it.</p>
        <a class="btn btn-small btn-secondary" href="${jobHref(job)}">Read them</a>
      </section>` : ''}

    ${step.warning ? `
      <section class="notice notice-bad">
        <p class="notice-title">${icon('triangle-alert', 20)} Warning</p>
        <p>${rich(kb, user, step.warning)}</p>
      </section>` : ''}

    ${missing.length ? `
      <section class="notice notice-bad">
        <p class="notice-title">You said you do not have</p>
        <ul class="plain-list">${missing.map((row) => `<li>${esc(row.name)}</li>`).join('')}</ul>
        <p>Tap Stuck if you cannot do this step without ${missing.length === 1 ? 'it' : 'them'}.</p>
      </section>` : ''}

    ${diagramBlock(kb, user, step.diagram)}

    <section class="card step-do">
      <p class="step-label">Do this</p>
      <ul class="do-list">${step.do.map((line) => `<li>${rich(kb, user, line)}</li>`).join('')}</ul>
      ${uses.length ? `<p class="hint">Uses: ${esc(uses.join(', '))}.</p>` : ''}
      ${step.checkManual ? '<p class="hint">CHECK AGAINST MANUAL: this step is written from general knowledge. Confirm it in your workshop manual before relying on it.</p>' : ''}
    </section>

    ${step.bushNote && ctx.state.mode === 'bush' ? `
      <section class="card">
        <p class="tag tag-bush">Bush mode</p>
        <p>${rich(kb, user, step.bushNote)}</p>
      </section>` : ''}

    <div class="outcome outcome-pass">
      <p class="outcome-title">${icon('check', 18)} You should see or feel</p>
      <p>${rich(kb, user, step.expect)}</p>
    </div>
    <div class="outcome outcome-fail">
      <p class="outcome-title">${icon('x', 18)} A mistake looks like</p>
      <p>${rich(kb, user, step.mistake)}</p>
    </div>

    ${step.skipIf ? `
      <section class="card">
        <p class="hint">This step may not apply</p>
        <p>Skip it if ${rich(kb, user, step.skipIf)}</p>
        <button type="button" class="btn btn-small btn-secondary" data-skip>${state === 'skipped' ? 'Skipped. Go to the next step' : 'Skip this step'}</button>
      </section>` : ''}

    ${state !== 'todo' ? '<button type="button" class="btn btn-quiet btn-small" data-untick>Untick this step</button>' : ''}

    <div class="sticky-bar step-nav">
      <a class="btn btn-secondary" href="${backHref}">Back</a>
      <a class="btn btn-secondary btn-stuck" href="${jobHref(job, '/stuck/' + (index + 1))}">Stuck</a>
      <button type="button" class="btn" data-done>${state === 'done' ? 'Next' : last ? 'Done' : 'Done, next'}</button>
    </div>`;
}

function mountStep(screen, ctx, job, progress) {
  const index = stepNumber(ctx, job);
  if (index === -1) return;
  // Remember the step on screen, so that Resume comes back here.
  // Looking through the steps before pressing Start does not count as starting.
  if (progress.startedAt && !progress.finishedAt && progress.at !== index) {
    run.visit(job, progress, index);
    saveProgress(progress);
  }
  const forward = () => {
    const next = run.nextTarget(job, index);
    ctx.navigate(next === 'finish' ? `jobs/${job.id}/finish` : `jobs/${job.id}/step/${next + 1}`);
  };
  screen.addEventListener('click', async (event) => {
    if (event.target.closest('[data-done]')) {
      if (run.stepState(job, progress, index) !== 'done') run.tick(job, progress, index);
      await saveProgress(progress);
      forward();
      return;
    }
    if (event.target.closest('[data-skip]')) {
      run.skip(job, progress, index);
      await saveProgress(progress);
      forward();
      return;
    }
    if (event.target.closest('[data-untick]')) {
      run.untick(job, progress, index);
      await saveProgress(progress);
      ctx.rerender();
    }
  });
}

/* ---------- view 5: stuck ---------- */

function renderStuck(kb, user, job, progress, ctx) {
  const index = stepNumber(ctx, job);
  if (index === -1) return notFound();
  const step = job.steps[index];
  const notes = progress.stuck.filter((note) => note.step === step.id);
  return `
    <a class="back-link" href="${jobHref(job, '/step/' + (index + 1))}">${icon('chevron-left', 20)} Back to step ${index + 1}</a>
    <h1>Stuck on step ${index + 1}</h1>
    <p class="lede">${esc(step.title)}</p>

    <section class="notice notice-bad">
      <p class="notice-title">If in doubt, stop</p>
      <p>Stopping is always allowed. Do not force a fastener, and do not start the engine or drive with the job half done unless the step says it is safe. Note where you got to below: it is kept.</p>
    </section>

    <section class="notice notice-warn">
      <p class="notice-title">Step-by-step stuck help is not built yet</p>
      <p>Stage 4 adds pre-written help here for: a missing tool, a seized or rounded fastener, a part you do not have, a result that is not as expected, a leak or damage found, and "I don't understand". Until then, this is what the guide has for this step.</p>
    </section>

    <h2>Check this first</h2>
    <div class="outcome outcome-fail">
      <p class="outcome-title">${icon('x', 18)} A mistake on this step looks like</p>
      <p>${rich(kb, user, step.mistake)}</p>
    </div>
    <div class="outcome outcome-pass">
      <p class="outcome-title">${icon('check', 18)} You should see or feel</p>
      <p>${rich(kb, user, step.expect)}</p>
    </div>

    <h2>Other ways forward</h2>
    <details class="fold fold-major">
      <summary>${job.bush ? 'Bush alternative for this job' : 'No safe bush option'}</summary>
      <div class="fold-body">${bushBlock(kb, user, job)}</div>
    </details>
    <details class="fold">
      <summary>What to tell a garage</summary>
      <div class="fold-body"><p class="quote">${esc(job.garage)}</p></div>
    </details>

    <h2>What are you stuck on?</h2>
    <form class="form stack" id="stuck-form">
      <label for="stuck-text">Write it down. It is saved with this job, and stage 7 adds it to the job summary you can paste into an AI chat when you have signal.</label>
      <textarea id="stuck-text" rows="4" placeholder="For example: bleed screw is rounded, 10 mm spanner slips"></textarea>
      <button type="submit" class="btn btn-secondary">Save this note</button>
    </form>
    ${notes.length ? `
      <ul class="stuck-notes">
        ${notes.map((note) => `
          <li class="card">
            <p>${esc(note.text)}</p>
            <p class="hint">${esc(formatDate(note.at))}</p>
            <button type="button" class="btn btn-quiet btn-small" data-forget="${note.at}">Delete this note</button>
          </li>`).join('')}
      </ul>` : ''}

    <a class="btn" href="${jobHref(job, '/step/' + (index + 1))}">Back to step ${index + 1}</a>`;
}

function mountStuck(screen, ctx, job, progress) {
  const index = stepNumber(ctx, job);
  if (index === -1) return;
  screen.querySelector('#stuck-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const box = screen.querySelector('#stuck-text');
    if (!box.value.trim()) { toast('Type what you are stuck on first.'); return; }
    run.addStuckNote(job, progress, index, box.value);
    await saveProgress(progress);
    toast('Note saved with this job.');
    ctx.rerender();
  });
  screen.addEventListener('click', async (event) => {
    const forget = event.target.closest('[data-forget]');
    if (!forget) return;
    run.removeStuckNote(progress, Number(forget.dataset.forget));
    await saveProgress(progress);
    ctx.rerender();
  });
}

/* ---------- view 6: how do I know it worked ---------- */

function renderFinish(kb, user, job, progress) {
  const c = run.counts(job, progress);
  const open = run.firstOpen(job, progress);
  const ticked = run.workedCount(job, progress);
  const total = job.worked.checks.length;
  return `
    <a class="back-link" href="${jobHref(job, '/step/' + job.steps.length)}">${icon('chevron-left', 20)} Back to the last step</a>
    <h1>How do I know it worked?</h1>
    <p class="lede">${esc(job.title)}</p>

    ${open !== -1 ? `
      <section class="notice notice-warn">
        <p class="notice-title">${c.left} ${c.left === 1 ? 'step is' : 'steps are'} not ticked</p>
        <p>The first one is step ${open + 1}: ${esc(job.steps[open].title)}.</p>
        <a class="btn btn-small btn-secondary" href="${jobHref(job, '/step/' + (open + 1))}">Go to step ${open + 1}</a>
      </section>` : ''}

    <p class="hint">Tick each check once you have seen it for yourself.</p>
    <ul class="tick-list">
      ${job.worked.checks.map((check, i) => `
        <li><button type="button" class="tick-row" data-worked="${i}" aria-pressed="${!!progress.worked[String(i)]}">
          <span class="tick-box" aria-hidden="true">${progress.worked[String(i)] ? icon('check', 20) : ''}</span>
          <span>${rich(kb, user, check)}</span>
        </button></li>`).join('')}
    </ul>

    ${job.worked.ifNot ? `
      <section class="card">
        <p class="hint">If a check fails</p>
        <p>${rich(kb, user, job.worked.ifNot)}</p>
      </section>` : ''}

    ${progress.finishedAt ? `
      <section class="notice notice-good">
        <p class="notice-title">Job finished ${esc(formatDate(progress.finishedAt))}</p>
        <p>The date is kept on this device. The service log, with mileage and "due next", is built in stage 7.</p>
      </section>
      <div class="button-stack">
        <a class="btn" href="#/jobs">Back to Jobs</a>
        <a class="btn btn-secondary" href="${jobHref(job)}">Job overview</a>
      </div>` : `
      <div class="button-stack">
        <button type="button" class="btn" data-finish>${ticked === total && open === -1 ? 'Finish job' : 'Finish job anyway'}</button>
        <a class="btn btn-secondary" href="${jobHref(job, '/steps')}">All steps</a>
      </div>
      ${ticked === total && open === -1 ? '' : `<p class="hint">${ticked} of ${total} checks ticked${open !== -1 ? ', and some steps are not ticked' : ''}. Only finish if you are sure the job is complete.</p>`}`}`;
}

function mountFinish(screen, ctx, job, progress) {
  screen.addEventListener('click', async (event) => {
    const worked = event.target.closest('[data-worked]');
    if (worked) {
      const i = Number(worked.dataset.worked);
      run.setWorked(job, progress, i, !progress.worked[String(i)]);
      await saveProgress(progress);
      ctx.rerender();
      return;
    }
    if (event.target.closest('[data-finish]')) {
      run.finish(job, progress);
      await saveProgress(progress);
      toast('Job finished.');
      ctx.rerender();
    }
  });
}

/* ---------- screen ---------- */

export default {
  title: 'Jobs',
  tab: 'jobs',
  hasForm: (ctx) => ctx.params[1] === 'stuck', // the stuck view has a text box: never redraw it while typing

  async render(ctx) {
    const { kb, errors } = await getContent();
    const user = await getUserData();
    if (ctx.fresh) confirmReset = false;
    if (!ctx.params.length) return renderMenu(kb, await allProgress(kb), errors.length);
    const job = kb.jobs.get(ctx.params[0]);
    if (!job) return notFound();
    const progress = await getProgress(job);
    const view = ctx.params[1];
    if (view === 'steps') return renderSteps(kb, user, job, progress);
    if (view === 'step') return renderStep(kb, user, job, progress, ctx);
    if (view === 'stuck') return renderStuck(kb, user, job, progress, ctx);
    if (view === 'finish') return renderFinish(kb, user, job, progress);
    return renderOverview(kb, user, job, progress, ctx);
  },

  async mount(root, ctx) {
    const screen = root.querySelector('.screen');
    const { kb } = await getContent();
    const job = kb.jobs.get(ctx.params[0]);
    if (!job) return;
    const progress = await getProgress(job);
    const view = ctx.params[1];
    if (view === 'step') mountStep(screen, ctx, job, progress);
    else if (view === 'stuck') mountStuck(screen, ctx, job, progress);
    else if (view === 'finish') mountFinish(screen, ctx, job, progress);
    else if (!view) mountOverview(screen, ctx, job, progress);
  }
};
