/*
  Pieces of screen shared by Diagnose and Jobs: effort, review tags, step lists,
  the "you need" list, the bush fix block and drawings.
*/

import { esc, icon } from './ui.js';
import { itemInfo } from './content.js';
import { rich } from './values.js';
import { statusOf, stepText, figureIds } from './kb.js';

export const DIFFICULTY = ['', 'Very easy', 'Easy', 'Moderate', 'Hard', 'Specialist'];

export function minutesText(minutes) {
  if (!minutes && minutes !== 0) return '';
  if (minutes < 60) return `about ${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `about ${h} h${m ? ' ' + m + ' min' : ''}`;
}

export function effort(difficulty, minutes) {
  return [DIFFICULTY[difficulty] || '', minutesText(minutes)].filter(Boolean).join(' · ');
}

export function statusTag(kb, id) {
  const [kind, key] = id.split('/');
  const entry = kind === 'job' ? kb.jobs.get(key) : kb.faults.get(key);
  if (entry && entry.custom) return '<span class="tag tag-muted">My own entry</span>';
  const status = statusOf(kb, id);
  return status === 'reviewed'
    ? '<span class="tag tag-ok">Reviewed</span>'
    : '<span class="tag tag-review">General knowledge - needs my review</span>';
}

/*
  A fold listing every figure used in a step, a cause or a job, each with a
  link to the screen where you type it in from your paper manual.
    node   the step, cause or job
    from   the address to come back to afterwards, e.g. "jobs/fuel-filter/step/3"
*/
export function figuresFold(kb, user, node, from, what = 'on this screen') {
  const ids = figureIds(node).filter((id) => kb.values.has(id));
  if (!ids.length) return '';
  const isDone = (id) => { const mine = user && user.verified.get(id); return !!mine && String(mine.value ?? '').trim() !== ''; };
  const done = ids.filter(isDone).length;
  return `
    <details class="fold">
      <summary>Figures ${esc(what)}: ${done} of ${ids.length} verified</summary>
      <div class="fold-body">
        <p class="hint">Look each one up in your paper manual and type it in. It then shows as VERIFIED everywhere it is used.</p>
        <ul class="link-list">
          ${ids.map((id) => {
            const entry = kb.values.get(id);
            const mine = user.verified.get(id);
            return `
              <li><a class="row-link" href="#/values/${encodeURIComponent(id)}?from=${encodeURIComponent(from)}">
                <span>
                  <span class="row-label">${esc(entry.label)}</span>
                  <span class="row-note">${isDone(id) ? `Verified: ${esc(mine.value)}${mine.unit || entry.unit ? ' ' + esc(mine.unit || entry.unit) : ''}` : 'UNVERIFIED. Tap to enter it'}</span>
                </span>
                ${icon('chevron-right', 20)}
              </a></li>`;
          }).join('')}
        </ul>
      </div>
    </details>`;
}

export function stepsList(kb, user, steps) {
  return `<ol class="steps">${steps.map((step) => `
    <li>${rich(kb, user, stepText(step))}${typeof step === 'object' && step.checkManual ? ' <span class="tag tag-review">Check against manual</span>' : ''}</li>`).join('')}</ol>`;
}

export function haveList(kb, user, ids, extra) {
  const rows = (ids || []).map((id) => {
    const item = itemInfo(kb, user, id);
    const state = !item.known ? 'Not on your list' : item.carried ? `Carried${item.qty > 1 ? ' × ' + item.qty : ''}` : 'Not carried';
    const number = item.partNumber
      ? `<span class="have-note">Number on your spares list: <span class="mono">${esc(item.partNumber)}</span>. UNVERIFIED - check the parts catalogue.</span>` : '';
    const note = item.note ? `<span class="have-note">${esc(item.note)}</span>` : '';
    return `
      <li class="have ${item.carried ? 'have-yes' : 'have-no'}">
        <span class="have-mark" aria-hidden="true">${icon(item.carried ? 'check' : 'x', 18)}</span>
        <span class="have-body"><span>${esc(item.name)}</span><span class="have-state">${esc(state)}</span>${number}${note}</span>
      </li>`;
  });
  for (const text of extra || []) {
    rows.push(`
      <li class="have">
        <span class="have-mark" aria-hidden="true">${icon('circle-alert', 18)}</span>
        <span class="have-body"><span>${rich(kb, user, text)}</span><span class="have-state">Not on your list: check you have it</span></span>
      </li>`);
  }
  return rows.length ? `<ul class="have-list">${rows.join('')}</ul>` : '';
}

/* "entry" is a cause or a job: anything with "bush" or "noSafeBush". */
export function bushBlock(kb, user, cause) {
  if (!cause.bush) {
    return `
      <section class="notice notice-bad">
        <p class="notice-title">No safe bush option</p>
        <p>${rich(kb, user, cause.noSafeBush)}</p>
      </section>`;
  }
  const b = cause.bush;
  const needs = haveList(kb, user, [...(b.tools || []), ...(b.parts || [])], b.also);
  return `
    <p class="tag tag-bush">Bush fix · temporary</p>
    <dl class="facts">
      <div><dt>What it achieves</dt><dd>${rich(kb, user, b.achieves)}</dd></div>
      ${b.difficulty || b.minutes ? `<div><dt>Effort</dt><dd>${esc(effort(b.difficulty, b.minutes))}</dd></div>` : ''}
    </dl>
    ${needs ? `<h3 class="sub">You need</h3>${needs}` : ''}
    <h3 class="sub">Steps</h3>
    ${stepsList(kb, user, b.steps)}
    <dl class="facts">
      <div><dt>How long it should last</dt><dd>${rich(kb, user, b.lastsFor)}</dd></div>
      <div><dt>Maximum safe speed</dt><dd>${rich(kb, user, b.maxSpeed)}</dd></div>
      <div><dt>Maximum safe distance</dt><dd>${rich(kb, user, b.maxDistance)}</dd></div>
    </dl>
    <h3 class="sub">Risks</h3>
    <ul class="plain-list">${b.risks.map((r) => `<li>${rich(kb, user, r)}</li>`).join('')}</ul>`;
}


/* A drawing with its caption and numbered key. "ref" is the step's "diagram" field. */
export function diagramBlock(kb, user, ref) {
  if (!ref) return '';
  const drawing = kb.diagrams.get(ref.id);
  if (!drawing) return '';
  const labels = ref.labels || [];
  return `
    <figure class="diagram">
      <div class="diagram-art" role="img" aria-label="${esc(ref.caption)}">${drawing.svg}</div>
      <figcaption class="diagram-caption">${rich(kb, user, ref.caption)} <span class="diagram-note">Simplified drawing, not to scale.</span></figcaption>
      ${labels.length ? `<ol class="diagram-key">${labels.map((label, i) => `
        <li><span class="diagram-num" aria-hidden="true">${i + 1}</span><span>${rich(kb, user, label)}</span></li>`).join('')}</ol>` : ''}
    </figure>`;
}
