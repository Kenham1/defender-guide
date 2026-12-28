/*
  Service log. Views, chosen by the address:
    #/log                    odometer, what is due next, and the history
    #/log/new                a new entry   (?job=<job id> fills it in from a finished job,
                                            ?from=<entry id> logs the work a reminder was for)
    #/log/<entry id>         look at, change or delete an entry
  The rules (what counts as due soon or overdue) are in js/servicelog.js.
*/

import { esc, icon, toast, formatDate } from '../ui.js';
import { getContent } from '../content.js';
import { getProgress } from '../jobstore.js';
import * as store from '../userdata.js';
import * as log from '../servicelog.js';

let confirmDelete = false;

const LEVEL = {
  overdue: { title: 'Overdue', tone: 'notice-bad' },
  soon: { title: 'Due soon', tone: 'notice-warn' },
  later: { title: 'Later', tone: '' }
};

function reading(value, unit) {
  return Number.isFinite(value) ? `${log.showDistance(value)} ${unit}` : 'not recorded';
}

/* ---------- view: the log ---------- */

async function renderLog() {
  const entries = log.sortEntries(await store.allLog());
  const odometer = await store.getOdometer();
  const now = log.latestReading(entries, odometer);
  const unit = odometer.unit;
  const due = log.dueList(entries, now, log.today(), unit);

  const dueBlock = ['overdue', 'soon', 'later'].map((level) => {
    const rows = due.filter((row) => row.level === level);
    if (!rows.length) return '';
    return `
      <section class="notice ${LEVEL[level].tone} due-group">
        <p class="notice-title">${LEVEL[level].title}</p>
        <ul class="due-list">
          ${rows.map((row) => `
            <li>
              <p class="due-what">${esc(row.what)}</p>
              <p class="hint">${esc(row.detail.charAt(0).toUpperCase() + row.detail.slice(1))}. Last done ${esc(log.showDate(row.entry.date))}.</p>
              <div class="inline-actions">
                <a class="btn btn-small" href="#/log/new?from=${encodeURIComponent(row.entry.id)}">Done: log it</a>
                <button type="button" class="btn btn-small btn-secondary" data-dismiss="${esc(row.entry.id)}">Dismiss</button>
              </div>
            </li>`).join('')}
        </ul>
      </section>`;
  }).join('');

  return `
    <a class="back-link" href="#/more">${icon('chevron-left', 20)} More</a>
    <h1>Service log</h1>
    <p class="lede">What was done, when, and at what reading. Add a "due next" to be reminded.</p>

    <h2>Odometer</h2>
    <form class="card form" id="odo-form">
      <p>Reading now: <strong>${esc(reading(now, unit))}</strong>${Number.isFinite(now) && now !== odometer.value ? ' <span class="hint">(the highest reading in the log)</span>' : odometer.at ? ` <span class="hint">(set ${esc(formatDate(odometer.at))})</span>` : ''}</p>
      <label for="odo-value">New reading</label>
      <input id="odo-value" name="value" type="text" inputmode="numeric" autocomplete="off" placeholder="For example: 245,300">
      <div class="segmented" role="group" aria-label="Odometer unit">
        <button type="button" data-unit="km" aria-pressed="${unit === 'km'}">Kilometres</button>
        <button type="button" data-unit="miles" aria-pressed="${unit === 'miles'}">Miles</button>
      </div>
      <button type="submit" class="btn btn-secondary">Save reading</button>
      <p class="hint">Use whichever unit your speedometer shows. Changing the unit does not convert readings already typed in.</p>
    </form>

    <h2>Due next</h2>
    ${dueBlock || '<section class="card"><p>Nothing is set as due.</p><p class="hint">Open an entry and fill in "Due next" to be reminded.</p></section>'}
    <p class="hint">The guide does not suggest service intervals. Look them up in your workshop manual (likely section 10, Maintenance. CHECK AGAINST MANUAL) and type them in. "Due soon" means within ${log.showDistance(log.SOON_DISTANCE)} ${unit} or ${log.SOON_DAYS} days.</p>

    <a class="btn" href="#/log/new">Add an entry</a>

    <h2>History</h2>
    ${entries.length ? `
      <ul class="link-list">
        ${entries.map((entry) => `
          <li><a class="row-link" href="#/log/${encodeURIComponent(entry.id)}">
            <span>
              <span class="row-label">${esc(entry.title)}</span>
              <span class="row-note">${esc(log.showDate(entry.date))} · ${esc(reading(entry.odo, unit))}${log.hasReminder(entry) ? ' · reminder set' : ''}</span>
            </span>
            ${icon('chevron-right', 20)}
          </a></li>`).join('')}
      </ul>` : '<section class="card"><p>No entries yet.</p></section>'}`;
}

function mountLog(screen, ctx) {
  let unit = screen.querySelector('[data-unit][aria-pressed="true"]').dataset.unit;
  screen.addEventListener('click', async (event) => {
    const unitButton = event.target.closest('[data-unit]');
    if (unitButton) {
      if (unitButton.dataset.unit === unit) return;
      unit = unitButton.dataset.unit;
      const typed = screen.querySelector('#odo-value').value; // keep a reading that is half typed
      const old = await store.getOdometer();
      await store.setOdometer({ value: old.value, unit });
      toast(`Unit set to ${unit === 'km' ? 'kilometres' : 'miles'}. Readings already typed in are not converted.`);
      await ctx.rerender();
      const box = document.querySelector('#odo-value');
      if (box) box.value = typed;
      return;
    }
    const dismiss = event.target.closest('[data-dismiss]');
    if (dismiss) {
      const entry = await store.getLog(dismiss.dataset.dismiss);
      if (entry) { entry.dueClosed = true; await store.saveLog(entry); }
      toast('Reminder dismissed. The entry is still in the history.');
      ctx.rerender();
    }
  });
  screen.querySelector('#odo-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const box = screen.querySelector('#odo-value');
    const value = log.parseDistance(box.value);
    const old = await store.getOdometer();
    if (Number.isNaN(value) || (value !== null && value < 0)) { toast('The reading must be a number.'); box.focus(); return; }
    if (value === null && unit === old.unit) { toast('Type the reading first.'); box.focus(); return; }
    await store.setOdometer({ value: value === null ? old.value : value, unit });
    toast(value === null ? `Unit set to ${unit}.` : 'Reading saved.');
    ctx.rerender();
  });
}

/* ---------- view: one entry ---------- */

async function startingEntry(ctx, kb) {
  const id = ctx.params[0];
  if (id !== 'new') {
    const saved = await store.getLog(id);
    return saved ? { entry: { ...log.emptyEntry(), ...saved }, isNew: false } : null;
  }
  const entry = log.emptyEntry();
  if (ctx.query.job && kb.jobs.has(ctx.query.job)) {
    const job = kb.jobs.get(ctx.query.job);
    const progress = await getProgress(job);
    entry.title = job.title;
    entry.jobId = job.id;
    if (progress.finishedAt) entry.date = log.today(progress.finishedAt);
  }
  if (ctx.query.from) {
    const source = await store.getLog(ctx.query.from);
    if (source) {
      entry.title = String(source.dueNote || '').trim() || source.title;
      entry.jobId = source.jobId || '';
      entry.closes = source.id;
    }
  }
  return { entry, isNew: true };
}

async function renderEntry(ctx) {
  const { kb } = await getContent();
  const start = await startingEntry(ctx, kb);
  if (!start) {
    return `
      <a class="back-link" href="#/log">${icon('chevron-left', 20)} Service log</a>
      <h1>Entry not found</h1>
      <a class="btn" href="#/log">Back to the service log</a>`;
  }
  const { entry, isNew } = start;
  const odometer = await store.getOdometer();
  const unit = odometer.unit;
  const number = (value) => (Number.isFinite(value) ? String(value) : '');
  const job = entry.jobId ? kb.jobs.get(entry.jobId) : null;

  return `
    <a class="back-link" href="#/log">${icon('chevron-left', 20)} Service log</a>
    <h1>${isNew ? 'New log entry' : 'Log entry'}</h1>
    ${job ? `<p class="hint">For the job: ${esc(job.title)}.</p>` : ''}
    <form class="form stack" id="log-form" data-job="${esc(entry.jobId || '')}" data-closes="${esc(entry.closes || '')}">
      <label for="log-title">What was done</label>
      <input id="log-title" name="title" type="text" autocomplete="off" value="${esc(entry.title)}" placeholder="For example: engine oil and filter change">
      <label for="log-date">Date</label>
      <input id="log-date" name="date" type="date" value="${esc(entry.date)}">
      <label for="log-odo">Odometer reading (${unit})</label>
      <input id="log-odo" name="odo" type="text" inputmode="numeric" autocomplete="off" value="${esc(number(entry.odo))}" placeholder="${Number.isFinite(odometer.value) ? 'Last set: ' + log.showDistance(odometer.value) : 'Leave empty if not known'}">
      <label for="log-details">Details</label>
      <textarea id="log-details" name="details" rows="3" placeholder="What you found, anything to watch">${esc(entry.details)}</textarea>
      <label for="log-parts">Parts and fluids used</label>
      <textarea id="log-parts" name="parts" rows="2" placeholder="Brand, grade, where bought">${esc(entry.parts)}</textarea>

      <h2>Due next</h2>
      <p class="hint">Optional. Fill in a reading, a date, or both: whichever comes first counts. Take the interval from your workshop manual.</p>
      <label for="log-due-odo">Due at reading (${unit})</label>
      <input id="log-due-odo" name="dueOdo" type="text" inputmode="numeric" autocomplete="off" value="${esc(number(entry.dueOdo))}">
      <label for="log-due-date">Due by date</label>
      <input id="log-due-date" name="dueDate" type="date" value="${esc(entry.dueDate)}">
      <label for="log-due-note">What is due, if not the same work again</label>
      <input id="log-due-note" name="dueNote" type="text" autocomplete="off" value="${esc(entry.dueNote)}" placeholder="For example: check the level again">
      ${!isNew && entry.dueClosed && (Number.isFinite(entry.dueOdo) || entry.dueDate) ? `
        <label class="check-line"><input type="checkbox" name="reopen"> <span>This reminder was dismissed or done. Tick to switch it back on.</span></label>` : ''}

      <button type="submit" class="btn">${isNew ? 'Save entry' : 'Save changes'}</button>
    </form>
    ${isNew ? '' : `<button type="button" class="btn btn-quiet" id="log-delete">${confirmDelete ? 'Tap again to delete this entry' : 'Delete this entry'}</button>`}`;
}

function mountEntry(screen, ctx) {
  const form = screen.querySelector('#log-form');
  if (!form) return;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const isNew = ctx.params[0] === 'new';
    const saved = isNew ? null : await store.getLog(ctx.params[0]);
    const entry = { ...log.emptyEntry(), ...(saved || {}) };
    const f = form.elements;
    entry.title = f.title.value.trim();
    entry.date = f.date.value;
    entry.odo = log.parseDistance(f.odo.value);
    entry.details = f.details.value.trim();
    entry.parts = f.parts.value.trim();
    entry.dueOdo = log.parseDistance(f.dueOdo.value);
    entry.dueDate = f.dueDate.value;
    entry.dueNote = f.dueNote.value.trim();
    if (isNew) { entry.jobId = form.dataset.job || ''; if (form.dataset.closes) entry.closes = form.dataset.closes; }
    if (f.reopen && f.reopen.checked) entry.dueClosed = false;

    const problems = log.entryProblems(entry);
    if (problems.length) {
      // Show what is wrong without losing what was typed.
      let box = screen.querySelector('#log-problems');
      if (!box) {
        box = document.createElement('section');
        box.className = 'notice notice-bad';
        box.id = 'log-problems';
        box.tabIndex = -1;
        form.before(box);
      }
      box.innerHTML = `<p class="notice-title">Not saved yet</p><ul class="plain-list">${problems.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>`;
      box.scrollIntoView({ block: 'center' });
      box.focus({ preventScroll: true });
      return;
    }
    try {
      await store.saveLog(entry);
      const closed = log.closeOlderReminders(await store.allLog(), entry);
      for (const older of closed) await store.saveLog(older);
      toast(closed.length ? 'Saved. The earlier reminder for this work is closed.' : 'Saved in the service log.');
    } catch (e) { toast('Could not save: ' + String(e && e.message || e)); return; }
    ctx.navigate('log');
  });

  const remove = screen.querySelector('#log-delete');
  if (remove) {
    remove.addEventListener('click', async () => {
      if (!confirmDelete) { confirmDelete = true; remove.textContent = 'Tap again to delete this entry'; return; }
      confirmDelete = false;
      await store.removeLog(ctx.params[0]);
      toast('Entry deleted.');
      ctx.navigate('log');
    });
  }
}

export default {
  title: 'Service log',
  tab: 'more',
  hasForm: true,

  async render(ctx) {
    if (ctx.fresh) confirmDelete = false;
    return ctx.params.length ? renderEntry(ctx) : renderLog();
  },

  mount(root, ctx) {
    const screen = root.querySelector('.screen');
    if (ctx.params.length) mountEntry(screen, ctx);
    else mountLog(screen, ctx);
  }
};
