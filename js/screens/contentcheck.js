/* Content check: which content files loaded, what is wrong with any that did not, and the review status of each entry. */

import { esc, checkRow } from '../ui.js';
import { getContent, getUserData } from '../content.js';
import { statusOf } from '../kb.js';
import { STUCK_OPTIONS } from '../schema.js';

function problemList(problems) {
  const byFile = new Map();
  for (const p of problems) {
    if (!byFile.has(p.file)) byFile.set(p.file, []);
    byFile.get(p.file).push(p.message);
  }
  return [...byFile].map(([file, messages]) => `
    <div class="problem">
      <p class="mono">${esc(file)}</p>
      <ul class="plain-list">${messages.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>
    </div>`).join('');
}

export default {
  title: 'Content check',
  tab: 'more',

  async render() {
    const { kb, errors, warnings } = await getContent();
    const faults = [...kb.faults.values()].sort((a, b) => (a.number || 99) - (b.number || 99));
    const needReview = faults.filter((f) => !f.custom && statusOf(kb, 'fault/' + f.id) !== 'reviewed');
    const jobs = [...kb.jobs.values()].sort((a, b) => (a.number || 99) - (b.number || 99));
    const jobsNeedReview = jobs.filter((j) => !j.custom && statusOf(kb, 'job/' + j.id) !== 'reviewed');
    const figures = [...kb.values.values()];
    const user = await getUserData();
    const isVerified = (v) => { const mine = user.verified.get(v.id); return !!mine && String(mine.value ?? '').trim() !== ''; };
    const unverified = figures.filter((v) => !isVerified(v));
    const builtFaults = faults.filter((f) => !f.custom);
    const builtJobs = jobs.filter((j) => !j.custom);

    // stage 4: how much stuck help and how many explanation layers are loaded
    const countBranches = (stuck) => (stuck ? STUCK_OPTIONS.reduce((n, option) => n + (stuck[option] || []).length, 0) : 0);
    let stuckOwn = 0;
    let explained = 0;
    for (const job of jobs) {
      stuckOwn += countBranches(job.stuck);
      for (const step of job.steps) { stuckOwn += countBranches(step.stuck); if (step.explain) explained += 1; }
    }
    for (const fault of faults) {
      for (const cause of fault.causes) { stuckOwn += countBranches(cause.stuck); if (cause.explain) explained += 1; }
    }
    const stuckGeneral = kb.stuckGeneral ? countBranches(kb.stuckGeneral.general) : 0;
    const stuckCount = stuckOwn + stuckGeneral;

    const checks = [
      {
        level: errors.length ? 'fail' : 'pass',
        title: errors.length ? `${errors.length} content ${errors.length === 1 ? 'error' : 'errors'}` : 'Every content file passed its checks',
        detail: errors.length
          ? 'A file with an error is left out. The rest of the guide carries on working.'
          : `${kb.files.used} of ${kb.files.listed} files loaded and checked against the schema.`
      },
      {
        level: warnings.length ? 'warn' : 'pass',
        title: warnings.length ? `${warnings.length} notes` : 'No notes',
        detail: warnings.length ? 'Notes do not stop a file being used. They are listed below.' : 'Nothing to tidy up.'
      },
      {
        level: needReview.length + jobsNeedReview.length ? 'warn' : 'pass',
        title: `${needReview.length} of ${builtFaults.length} faults and ${jobsNeedReview.length} of ${builtJobs.length} jobs need your review`,
        detail: 'Every entry starts as "general knowledge - needs my review" until you mark it reviewed in content/status.json.'
      },
      {
        level: unverified.length ? 'warn' : 'pass',
        title: `${figures.length - unverified.length} of ${figures.length} figures verified`,
        detail: unverified.length
          ? 'The rest show as UNVERIFIED. Type them in from your paper manual: More, Verified values.'
          : 'Every figure the guide refers to has been typed in from your manual.'
      }
    ];

    return `
      <h1>Content check</h1>
      <p class="lede">The faults, jobs, drawings, symptoms and figures are plain files in the content folder. They are checked every time the guide opens.</p>
      <ul class="checks card">${checks.map(checkRow).join('')}</ul>

      ${errors.length ? `<h2>Errors</h2><section class="notice notice-bad">${problemList(errors)}</section>` : ''}

      <h2>Loaded</h2>
      <section class="card">
        <dl class="facts">
          <div><dt>Faults</dt><dd>${builtFaults.length} of 20${kb.own.faults ? `, plus ${kb.own.faults} of your own` : ''}</dd></div>
          <div><dt>Jobs</dt><dd>${builtJobs.length} of 12${kb.own.jobs ? `, plus ${kb.own.jobs} of your own` : ''}</dd></div>
          <div><dt>Drawings</dt><dd>${kb.diagrams.size}</dd></div>
          <div><dt>Symptoms</dt><dd>${kb.symptoms.size}</dd></div>
          <div><dt>Stuck help</dt><dd>${stuckCount} pre-written ways forward: ${stuckOwn} written for a step or a test, ${stuckGeneral} general</dd></div>
          <div><dt>Explanation layers</dt><dd>${explained} steps and quick tests, each with simpler wording, a breakdown and the reason why</dd></div>
          <div><dt>Glossary</dt><dd>${kb.glossary.size} words</dd></div>
          <div><dt>Figures</dt><dd>${figures.length}: ${figures.length - unverified.length} verified by you, ${unverified.length} UNVERIFIED</dd></div>
          <div><dt>Tools and spares</dt><dd>${kb.inventory.size} items, ${[...kb.inventory.values()].filter((i) => i.carried).length} carried</dd></div>
        </dl>
      </section>

      <h2>Review status</h2>
      <ul class="answers">
        ${faults.map((f) => `
          <li><div>
            <p><a href="#/diagnose/fault/${esc(f.id)}">${f.number ? f.number + '. ' : ''}${esc(f.title)}</a></p>
            <p class="hint">${f.custom ? 'My own entry' : esc(statusOf(kb, 'fault/' + f.id))}${kb.status.get('fault/' + f.id) && kb.status.get('fault/' + f.id).note ? '. ' + esc(kb.status.get('fault/' + f.id).note) : ''}</p>
          </div></li>`).join('') || '<li><div><p>No faults loaded.</p></div></li>'}
        ${jobs.map((j) => `
          <li><div>
            <p><a href="#/jobs/${esc(j.id)}">Job${j.number ? ' ' + j.number : ''}: ${esc(j.title)}</a></p>
            <p class="hint">${j.custom ? 'My own entry' : esc(statusOf(kb, 'job/' + j.id))}${kb.status.get('job/' + j.id) && kb.status.get('job/' + j.id).note ? '. ' + esc(kb.status.get('job/' + j.id).note) : ''}</p>
          </div></li>`).join('')}
      </ul>

      <h2>Figures still unverified</h2>
      <a class="row-link" href="#/values"><span><span class="row-label">Verified values</span><span class="row-note">Type figures in from your paper manual</span></span><span aria-hidden="true">›</span></a>
      ${unverified.length ? `
        <ul class="answers">
          ${unverified.map((v) => `
            <li><div>
              <p><a href="#/values/${esc(v.id)}?from=content">${esc(v.label)}</a></p>
              <p class="hint">${esc(v.manual || 'Look this up in the manual')}</p>
            </div></li>`).join('')}
        </ul>` : '<section class="notice notice-good"><p class="notice-title">None</p><p>Every figure has been verified by you.</p></section>'}

      ${warnings.length ? `
        <h2>Notes</h2>
        <details class="fold"><summary>Show ${warnings.length} notes</summary><div class="fold-body">${problemList(warnings)}</div></details>` : ''}`;
  }
};
