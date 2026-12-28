import * as db from '../db.js';
import { esc, icon, formatDate } from '../ui.js';
import { runChecks, swState, isInstalled, isAppleTouchDevice } from '../offline.js';
import { getContent } from '../content.js';
import { allProgress } from '../jobstore.js';
import { inProgress, statusLine, firstOpen, clampIndex } from '../jobrun.js';
import { TOTAL_JOBS_PLANNED } from './jobs.js';

const STAGES = [
  'Offline shell: install, offline store, readiness checks',
  'Content schema, validation and the diagnosis engine',
  'Guided walkthrough engine',
  '"I\'m stuck" and explain-simpler layers',
  'Content, first batch: faults 1 to 5 and jobs 1 to 3',
  'Remaining faults and jobs (in progress: faults 6 to 9 and 17, jobs 8 to 10 and 12 are loaded)',
  'Job notes, service log, verified values, backup, job summary'
];
const STAGES_DONE = 5;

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
      ${resume}

      <h2>Start</h2>
      <div class="tiles">
        <a class="tile" href="#/diagnose">
          <span class="tile-icon">${icon('stethoscope', 28)}</span>
          <span class="tile-title">Diagnose a fault</span>
          <span class="tile-note">${faultCount} of 20 faults loaded</span>
        </a>
        <a class="tile" href="#/jobs">
          <span class="tile-icon">${icon('wrench', 28)}</span>
          <span class="tile-title">Do a job</span>
          <span class="tile-note">${jobCount} of ${TOTAL_JOBS_PLANNED} jobs loaded</span>
        </a>
      </div>
      <a class="row-link" href="#/vehicle">
        <span>Vehicle profile</span>${icon('chevron-right', 20)}
      </a>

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
