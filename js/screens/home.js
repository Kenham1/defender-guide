import * as db from '../db.js';
import { esc, icon, formatDate } from '../ui.js';
import { runChecks, swState, isInstalled, isAppleTouchDevice } from '../offline.js';
import { getContent } from '../content.js';
import { allProgress } from '../jobstore.js';
import { inProgress, statusLine, firstOpen, clampIndex } from '../jobrun.js';
import { TOTAL_JOBS_PLANNED } from './jobs.js';
import { backupState, allNotes, allLog, allVerified, getOdometer, noteHasContent } from '../userdata.js';
import { dueList, latestReading, today } from '../servicelog.js';

const BACKUP_NAG_DAYS = 3;

const STAGES = [
  'Offline shell: install, offline store, readiness checks',
  'Content schema, validation and the diagnosis engine',
  'Guided walkthrough engine',
  '"I\'m stuck" and explain-simpler layers',
  'Content, first batch: faults 1 to 5 and jobs 1 to 3',
  'Remaining faults and jobs: all 20 faults and 12 jobs are loaded',
  'Job notes, service log, verified values, backup, job summary'
];
const STAGES_DONE = 7;

function statusCard(result) {
  if (result.offlineReady) {
    return `
      <section class="status status-pass" aria-label="Offline status">
        <span class="status-icon">${icon('check', 28)}</span>
        <div>
          <p class="status-title">Ready to use offline</p>
          <p class="status-detail">Version ${esc(result.version)}. Everything is stored on this device.</p>
        </div>
      </section>`;
  }
  if (swState.supported && !swState.error && !swState.settled) {
    return `
      <section class="status status-wait" aria-label="Offline status">
        <span class="status-icon">${icon('download', 28)}</span>
        <div>
          <p class="status-title">Saving the guide to this device…</p>
          <p class="status-detail">Stay online for a few seconds.</p>
        </div>
      </section>`;
  }
  const firstProblem = result.checks.find((c) => c.level === 'fail');
  return `
    <section class="status status-fail" aria-label="Offline status">
      <span class="status-icon">${icon('wifi-off', 28)}</span>
      <div>
        <p class="status-title">Not ready for offline use</p>
        <p class="status-detail">${esc(firstProblem ? firstProblem.detail : 'Open Offline readiness for details.')}</p>
      </div>
    </section>`;
}

function notices(ctx, result, content) {
  const { state } = ctx;
  const items = [];
  if (content.errors.length) {
    items.push(`
      <section class="notice notice-bad">
        <p class="notice-title">${content.errors.length} content ${content.errors.length === 1 ? 'problem' : 'problems'}</p>
        <p>A content file has a mistake in it and has been left out. The rest of the guide works.</p>
        <a class="btn btn-small btn-secondary" href="#/content">See what is wrong</a>
      </section>`);
  }
  if (state.dataClearedNotice) {
    items.push(`
      <section class="notice notice-bad">
        <p class="notice-title">Your saved data appears to have been cleared</p>
        <p>The guide itself is still here, but the notes store on this device was empty when it opened. If you had notes, log entries or verified values, import your last backup.</p>
        <button type="button" class="btn btn-small btn-secondary" id="dismiss-cleared">I understand</button>
      </section>`);
  }
  if (!result.dataReady) {
    items.push(`
      <section class="notice notice-bad">
        <p class="notice-title">Nothing you type will be kept in this view</p>
        <p>This browser view blocks on-device storage. Use the hosted copy in Safari, installed to the Home Screen.</p>
      </section>`);
  }
  if (typeof state.daysSinceOpened === 'number' && state.daysSinceOpened >= state.staleAfterDays) {
    items.push(`
      <section class="notice notice-warn">
        <p class="notice-title">Not opened for ${state.daysSinceOpened} days</p>
        <p>Run the offline test and make a backup before you rely on the guide.</p>
        <a class="btn btn-small btn-secondary" href="#/ready">Check readiness</a>
      </section>`);
  }
  if (isAppleTouchDevice() && !isInstalled()) {
    items.push(`
      <section class="notice notice-warn">
        <p class="notice-title">Add this to your Home Screen</p>
        <p>In a Safari tab, the phone can delete stored data after a week without use.</p>
        <a class="btn btn-small btn-secondary" href="#/help">Show me how</a>
      </section>`);
  }
  return items.join('');
}

export default {
  title: 'Home',
  tab: 'home',

  async render(ctx) {
    const result = await runChecks({
      daysSinceOpened: ctx.state.daysSinceOpened,
      staleAfterDays: ctx.state.staleAfterDays
    });
    const content = await getContent();
    const faultCount = content.kb.faults.size;
    const jobCount = content.kb.jobs.size;
    const progressMap = await allProgress(content.kb);
    const active = [...content.kb.jobs.values()]
      .filter((job) => progressMap.has(job.id) && inProgress(progressMap.get(job.id)))
      .sort((a, b) => (progressMap.get(b.id).updatedAt || 0) - (progressMap.get(a.id).updatedAt || 0));
    const resume = active.map((job) => {
      const progress = progressMap.get(job.id);
      const open = firstOpen(job, progress);
      const href = open === -1 ? `#/jobs/${esc(job.id)}/finish` : `#/jobs/${esc(job.id)}/step/${clampIndex(job, progress.at) + 1}`;
      return `
        <section class="notice notice-warn">
          <p class="notice-title">Job in progress: ${esc(job.title)}</p>
          <p>${esc(statusLine(job, progress, formatDate))}.</p>
          <a class="btn btn-small" href="${href}">${open === -1 ? 'Check that it worked' : 'Resume'}</a>
        </section>`;
    }).join('');
    // Your records: counts, what is due, and whether a backup is needed
    const notes = (await allNotes()).filter(noteHasContent);
    const log = await allLog();
    const verified = (await allVerified()).filter((v) => String(v.value ?? '').trim() !== '');
    const odometer = await getOdometer();
    const due = dueList(log, latestReading(log, odometer), today(), odometer.unit);
    const overdue = due.filter((d) => d.level === 'overdue').length;
    const soon = due.filter((d) => d.level === 'soon').length;
    const figureCount = content.kb.values.size;
    const backup = await backupState();
    const unsavedDays = backup.unsavedSince ? Math.floor((Date.now() - backup.unsavedSince) / 86400000) : 0;
    const backupNag = backup.unsavedSince && unsavedDays >= BACKUP_NAG_DAYS ? `
      <section class="notice notice-warn" id="backup-nag">
        <p class="notice-title">${backup.lastBackup ? 'Back up your records' : 'Your records have never been backed up'}</p>
        <p>The oldest change not backed up is ${unsavedDays} days old. If the phone is lost or its data is cleared, it is gone.</p>
        <a class="btn btn-small" href="#/backup">Back up now</a>
      </section>` : '';
    const dueNotice = overdue ? `
      <section class="notice notice-bad" id="due-nag">
        <p class="notice-title">${overdue} service ${overdue === 1 ? 'item is' : 'items are'} overdue</p>
        <p>${esc(due[0].what)}: ${esc(due[0].detail)}.</p>
        <a class="btn btn-small btn-secondary" href="#/log">Open the service log</a>
      </section>` : '';
    const backupLine = backup.unsavedSince
      ? (backup.lastBackup ? `Changes since the last backup on ${formatDate(backup.lastBackup)}` : 'Not backed up yet')
      : (backup.lastBackup ? `Up to date: saved ${formatDate(backup.lastBackup)}` : 'No backup file saved yet');
    const dueLine = overdue ? `${overdue} overdue${soon ? `, ${soon} due soon` : ''}`
      : soon ? `${soon} due soon`
      : due.length ? `${due.length} ${due.length === 1 ? 'reminder' : 'reminders'} set, none due soon`
      : `${log.length} ${log.length === 1 ? 'entry' : 'entries'}`;
    const own = content.kb.own;

    const modeLine = ctx.state.mode === 'bush'
      ? 'Bush mode is on: minimum-tool temporary fixes are shown first.'
      : 'Workshop mode is on: the full correct repair is shown first.';

    return `
      <h1>Defender 110 300Tdi</h1>
      <p class="lede">Field guide. ${esc(modeLine)}</p>

      ${statusCard(result)}
      <a class="row-link" href="#/ready">
        <span>Offline readiness and test</span>${icon('chevron-right', 20)}
      </a>

      ${notices(ctx, result, content)}
      ${dueNotice}
      ${backupNag}
      ${resume}

      <h2>Start</h2>
      <div class="tiles">
        <a class="tile" href="#/diagnose">
          <span class="tile-icon">${icon('stethoscope', 28)}</span>
          <span class="tile-title">Diagnose a fault</span>
          <span class="tile-note">${faultCount - own.faults} of 20 faults loaded${own.faults ? `, ${own.faults} of your own` : ''}</span>
        </a>
        <a class="tile" href="#/jobs">
          <span class="tile-icon">${icon('wrench', 28)}</span>
          <span class="tile-title">Do a job</span>
          <span class="tile-note">${jobCount - own.jobs} of ${TOTAL_JOBS_PLANNED} jobs loaded${own.jobs ? `, ${own.jobs} of your own` : ''}</span>
        </a>
      </div>
      <a class="row-link" href="#/vehicle">
        <span>Vehicle profile</span>${icon('chevron-right', 20)}
      </a>

      <h2>Your records</h2>
      <ul class="link-list" id="records">
        <li><a class="row-link" href="#/notes"><span><span class="row-label">Job notes</span><span class="row-note">${notes.length} ${notes.length === 1 ? 'note' : 'notes'} · photos and the job summary</span></span>${icon('chevron-right', 20)}</a></li>
        <li><a class="row-link" href="#/log"><span><span class="row-label">Service log</span><span class="row-note">${esc(dueLine)}</span></span>${icon('chevron-right', 20)}</a></li>
        <li><a class="row-link" href="#/values"><span><span class="row-label">Verified values</span><span class="row-note">${verified.length} of ${figureCount} figures entered from your manual</span></span>${icon('chevron-right', 20)}</a></li>
        <li><a class="row-link" href="#/backup"><span><span class="row-label">Backup</span><span class="row-note">${esc(backupLine)}</span></span>${icon('chevron-right', 20)}</a></li>
      </ul>

      <h2>Build progress</h2>
      <ol class="stages">
        ${STAGES.map((text, i) => `
          <li class="${i < STAGES_DONE ? 'done' : ''}">
            <span class="stage-mark" aria-hidden="true">${i < STAGES_DONE ? icon('check', 18) : i + 1}</span>
            <span>${esc(text)}${i < STAGES_DONE ? ' <span class="sr-only">(built)</span>' : ''}</span>
          </li>`).join('')}
      </ol>`;
  },

  mount(root, ctx) {
    const dismiss = root.querySelector('#dismiss-cleared');
    if (dismiss) {
      dismiss.addEventListener('click', async () => {
        await db.remove('meta', 'dataClearedNotice');
        ctx.state.dataClearedNotice = false;
        ctx.rerender();
      });
    }
  }
};
