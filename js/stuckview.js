/*
  The screens for "I'm stuck" and for the explanation layers. Shared by Jobs (a job step)
  and Diagnose (the quick test of a cause). The rules are in js/stuck.js.

  The caller passes in a "view" object:
    kb, user
    base         address of the stuck menu, e.g. "#/jobs/fuel-filter-bleed/stuck/3"
    backHref, backLabel   where "back" goes from the stuck menu
    heading      e.g. "Stuck on step 3"
    title        the step or cause title
    own          the step's (or cause's) own "stuck" object
    shared       the job's own "stuck" object, or null
    system       e.g. "fuel", so that unsuitable general advice is left out
    explain      the "explain" object
    texts        the wording of the step, used to find glossary words
    has(id)      true / false / null: do you have this tool or part
    nameOf(id)   its name
    tried        { branchKey: 'failed' }
    blocked      the option you were stopped on, or null
    ifStop       what state the vehicle is in if you stop here
    garage       wording for a garage
    extra        more HTML for the dead end (the job's bush alternative, the next cause)
*/

import { esc, icon } from './ui.js';
import { rich } from './values.js';
import { OPTIONS, KIND_LABEL, optionLabel, gather, arrange, nothingLeft, countFor, simplerState, termsIn } from './stuck.js';

const KIND_TAG = { substitute: 'tag-muted', method: 'tag-muted', bush: 'tag-bush', check: 'tag-workshop', stop: 'tag-stop' };
const SOURCE_LABEL = { step: 'Written for this step', job: 'For this job', general: 'General advice' };

/* ---------- explanation layers ---------- */

/* Which layers are open. Kept only while you stay on the same step. */
const open = { key: '', simpler: 0, breakdown: false, why: false };

function layers(key) {
  if (open.key !== key) Object.assign(open, { key, simpler: 0, breakdown: false, why: false });
  return open;
}

function glossaryFold(kb, texts) {
  if (!kb.glossary.size) return '';
  const terms = termsIn(kb.glossary, texts);
  if (!terms.length) return '';
  return `
    <details class="fold">
      <summary>Words used here (${terms.length})</summary>
      <div class="fold-body">
        <dl class="glossary-list">
          ${terms.map((term) => `<div><dt>${esc(term.term)}</dt><dd>${esc(term.means)}</dd></div>`).join('')}
        </dl>
        <a class="row-link" href="#/glossary"><span>Open the full glossary</span>${icon('chevron-right', 20)}</a>
      </div>
    </details>`;
}

/* The three buttons under a step, and whatever they have opened. */
export function explainBlock(kb, user, key, explain, texts, what = 'step') {
  if (!explain) return '';
  const state = layers(key);
  const simpler = simplerState(explain, state.simpler);
  return `
    <section class="explain" id="explain">
      <div class="explain-row" role="group" aria-label="Explain this ${esc(what)}">
        <button type="button" class="btn btn-small btn-secondary" data-explain="simpler" aria-pressed="${simpler.level > 0}">${esc(simpler.button)}</button>
        <button type="button" class="btn btn-small btn-secondary" data-explain="breakdown" aria-pressed="${state.breakdown}">Break this down</button>
        <button type="button" class="btn btn-small btn-secondary" data-explain="why" aria-pressed="${state.why}">Why?</button>
      </div>
      ${simpler.level ? `
        <div class="explain-panel" id="explain-simpler">
          <p class="step-label">${simpler.more ? 'Simpler' : 'Simplest'} · level ${simpler.level} of ${simpler.total}</p>
          <p class="explain-text">${rich(kb, user, simpler.text)}</p>
          ${simpler.more ? '' : `<p class="hint">That is the simplest version the guide has. If it still does not make sense, tap Stuck, then "I don't understand".</p>`}
          <button type="button" class="btn btn-quiet btn-small" data-explain="hide-simpler">Hide</button>
        </div>` : ''}
      ${state.breakdown ? `
        <div class="explain-panel" id="explain-breakdown">
          <p class="step-label">Broken down into small actions</p>
          <ol class="steps">${explain.breakdown.map((line) => `<li>${rich(kb, user, line)}</li>`).join('')}</ol>
        </div>` : ''}
      ${state.why ? `
        <div class="explain-panel" id="explain-why">
          <p class="step-label">Why this matters</p>
          <p class="explain-text">${rich(kb, user, explain.why)}</p>
        </div>` : ''}
      ${glossaryFold(kb, texts)}
    </section>`;
}

/* Returns true when the tap was on an explain button, so the caller can redraw. */
export function explainClick(event, key, explain) {
  const button = event.target.closest('[data-explain]');
  if (!button || !explain) return false;
  const state = layers(key);
  const what = button.dataset.explain;
  if (what === 'simpler') {
    const now = simplerState(explain, state.simpler);
    state.simpler = now.more ? now.level + 1 : 0; // after the simplest level, the next tap closes it
  } else if (what === 'hide-simpler') state.simpler = 0;
  else if (what === 'breakdown') state.breakdown = !state.breakdown;
  else if (what === 'why') state.why = !state.why;
  return true;
}

/* After a redraw, bring the layer that was just opened into view. */
export function explainReveal(screen, what) {
  const id = { simpler: 'explain-simpler', breakdown: 'explain-breakdown', why: 'explain-why' }[what];
  const panel = id && screen.querySelector('#' + id);
  if (panel && panel.scrollIntoView) panel.scrollIntoView({ block: 'nearest' });
}

/* ---------- the stuck menu ---------- */

let showHidden = false;
let showAside = false;
export function resetStuckView() { showHidden = false; showAside = false; }

function ifStopNotice(kb, user, view) {
  if (!view.ifStop) return '';
  return `
    <section class="notice notice-warn">
      <p class="notice-title">If you stop here</p>
      <p>${rich(kb, user, view.ifStop)}</p>
    </section>`;
}

/* Ways out of the stuck screens that do not depend on the Back link: the job overview and the step list. */
function navRow(view) {
  if (!view.nav || !view.nav.length) return '';
  return `<div class="inline-actions">${view.nav.map((link) => `<a class="btn btn-small btn-secondary" href="${link.href}">${esc(link.label)}</a>`).join('')}</div>`;
}

export function stuckMenu(view) {
  const { kb, user } = view;
  const general = kb.stuckGeneral ? kb.stuckGeneral.general : null;
  const row = (option) => {
    let note = option.hint;
    if (option.id !== 'dont-understand') {
      const c = countFor({ option: option.id, own: view.own, shared: view.shared, general, system: view.system, has: view.has });
      note += ` · ${c.usable} ${c.usable === 1 ? 'way' : 'ways'} forward${c.hidden ? `, ${c.hidden} hidden` : ''}`;
    }
    const stopped = view.blocked === option.id;
    return `
      <li><a class="row-link ${stopped ? 'row-stopped' : ''}" href="${view.base}/${option.id}">
        <span><span class="row-label">${esc(option.label)}</span>
        <span class="row-note">${esc(note)}${stopped ? ' · you stopped here' : ''}</span></span>
        ${icon('chevron-right', 20)}
      </a></li>`;
  };
  return `
    <a class="back-link" href="${view.backHref}">${icon('chevron-left', 20)} ${esc(view.backLabel)}</a>
    <h1>${esc(view.heading)}</h1>
    <p class="lede">${esc(view.title)}</p>
    ${navRow(view)}

    ${view.blocked ? `
      <section class="notice notice-bad">
        <p class="notice-title">You stopped here</p>
        <p>None of the guide's pre-written help fitted: ${esc(optionLabel(view.blocked).toLowerCase())}.</p>
        <button type="button" class="btn btn-small btn-secondary" data-unblock>I got past it</button>
      </section>` : ''}

    ${ifStopNotice(kb, user, view)}

    <h2>What is the problem?</h2>
    <ul class="link-list">${OPTIONS.map(row).join('')}</ul>
    <p class="hint">Everything here is written in advance. Nothing is made up on the spot, and options that need a tool or part you said you do not have are hidden.</p>`;
}

/* ---------- one option: the ways forward ---------- */

function seeLink(kb, see) {
  if (!see) return '';
  if (see.job) {
    const job = kb.jobs.get(see.job);
    if (!job) return '<p class="hint">The guided job for this is not written yet.</p>';
    const index = see.step ? job.steps.findIndex((step) => step.id === see.step) : -1;
    return index === -1
      ? `<a class="btn btn-small btn-secondary" href="#/jobs/${esc(job.id)}">Open job: ${esc(job.title)}</a>`
      : `<a class="btn btn-small btn-secondary" href="#/jobs/${esc(job.id)}/step/${index + 1}">Go to step ${index + 1}: ${esc(job.steps[index].title)}</a>`;
  }
  const fault = kb.faults.get(see.fault);
  if (!fault) return '<p class="hint">The fault entry for this is not written yet.</p>';
  const cause = see.cause && fault.causes.find((c) => c.id === see.cause);
  return cause
    ? `<a class="btn btn-small btn-secondary" href="#/diagnose/cause/${esc(fault.id)}/${esc(cause.id)}">Check: ${esc(cause.title)}</a>`
    : `<a class="btn btn-small btn-secondary" href="#/diagnose/fault/${esc(fault.id)}">Open fault: ${esc(fault.title)}</a>`;
}

function branchCard(view, item, hiddenOne = false) {
  const { kb, user } = view;
  const b = item.branch;
  const uses = [...(b.needs || []).map((id) => view.nameOf(id)), ...(b.also || [])];
  const stop = b.kind === 'stop';
  if (item.failed) {
    return `
      <article class="branch branch-failed">
        <p class="branch-title">${esc(b.title)}</p>
        <p class="hint">You marked this as no good.</p>
        <button type="button" class="btn btn-quiet btn-small" data-untried="${esc(item.key)}">Bring it back</button>
      </article>`;
  }
  return `
    <article class="branch branch-${b.kind}">
      <p class="cause-tags">
        <span class="tag ${KIND_TAG[b.kind]}">${esc(KIND_LABEL[b.kind])}</span>
        <span class="tag tag-muted">${SOURCE_LABEL[item.source]}</span>
        ${b.checkManual ? '<span class="tag tag-review">Check against manual</span>' : ''}
      </p>
      <h2 class="branch-title">${stop ? icon('triangle-alert', 20) + ' ' : ''}${esc(b.title)}</h2>
      ${item.lacking ? `<p class="hint">Shown first because you said you do not have: ${esc(view.nameOf(b.for))}.</p>` : ''}
      ${hiddenOne ? `<p class="branch-missing">Needs something you said you do not have: ${esc(item.missing.map((id) => view.nameOf(id)).join(', '))}.</p>` : ''}
      ${uses.length ? `<p class="hint">Uses: ${esc(uses.join(', '))}.</p>` : ''}
      <ol class="steps">${b.steps.map((line) => `<li>${rich(kb, user, line)}</li>`).join('')}</ol>
      ${b.risk ? `<p class="branch-risk"><strong>Risk:</strong> ${rich(kb, user, b.risk)}</p>` : ''}
      ${b.limits ? `<p class="branch-risk"><strong>Limits:</strong> ${rich(kb, user, b.limits)}</p>` : ''}
      ${b.unsafe ? `
        <div class="branch-unsafe">
          <p class="outcome-title">${icon('triangle-alert', 18)} ${stop ? 'Do not carry on' : 'Unsafe or damaging if'}</p>
          <p>${rich(kb, user, b.unsafe)}</p>
        </div>` : ''}
      ${b.checkManual ? '<p class="hint">CHECK AGAINST MANUAL: written from general knowledge. Confirm it in your workshop manual before relying on it.</p>' : ''}
      ${seeLink(kb, b.see)}
      ${stop ? '' : `
        <div class="answer-row">
          <button type="button" class="btn btn-small" data-sorted="${esc(item.key)}">That sorted it</button>
          <button type="button" class="btn btn-small btn-secondary" data-tried="${esc(item.key)}">No good</button>
        </div>`}
    </article>`;
}

function understandBlock(view) {
  const { kb, user, explain } = view;
  if (!explain) return '<section class="card"><p>No simpler explanation is written for this yet.</p></section>';
  return `
    ${explain.simpler.map((text, i) => `
      <section class="card">
        <p class="step-label">${i === explain.simpler.length - 1 && i > 0 ? 'Simplest' : i === 0 ? 'In simpler words' : 'Simpler still'}</p>
        <p class="explain-text">${rich(kb, user, text)}</p>
      </section>`).join('')}
    <section class="card">
      <p class="step-label">Broken down into small actions</p>
      <ol class="steps">${explain.breakdown.map((line) => `<li>${rich(kb, user, line)}</li>`).join('')}</ol>
    </section>
    <section class="card">
      <p class="step-label">Why this matters</p>
      <p class="explain-text">${rich(kb, user, explain.why)}</p>
    </section>
    ${glossaryFold(kb, view.texts)}
    <a class="row-link" href="#/glossary"><span><span class="row-label">Glossary</span><span class="row-note">Plain-English meanings of workshop words</span></span>${icon('chevron-right', 20)}</a>`;
}

function deadEnd(view, option) {
  const { kb, user } = view;
  const words = kb.stuckGeneral ? kb.stuckGeneral.cannotHelp
    : 'Stop here, or get a mechanic. Do not guess.';
  return `
    <section class="notice notice-bad" id="dead-end">
      <p class="notice-title">${icon('triangle-alert', 20)} The guide cannot help further with this</p>
      <p>${rich(kb, user, words)}</p>
      ${view.ifStop ? `<p><strong>If you stop here:</strong> ${rich(kb, user, view.ifStop)}</p>` : ''}
    </section>
    ${view.garage ? `
      <details class="fold" open>
        <summary>What to tell a mechanic</summary>
        <div class="fold-body">
          <p class="quote" id="stuck-garage">${esc(view.garage)}</p>
          <p class="hint">Add where you got to and what you found.</p>
          <button type="button" class="btn btn-small btn-secondary" data-copy-garage>Copy this wording</button>
        </div>
      </details>` : ''}
    ${view.notesHref ? `
      <section class="card">
        <p class="hint">Ask for help when you have signal</p>
        <p>Write down what you found, then copy the job summary and paste it into an AI chat or a message to a mechanic.</p>
        <a class="btn btn-small" href="${view.notesHref}">Notes and job summary</a>
      </section>` : ''}
    ${view.extra || ''}
    <button type="button" class="btn btn-secondary" data-unblock>I got past it after all</button>`;
}

/* The screen for one option. Returns null if the option name is not known. */
export function stuckOption(view, option) {
  const known = OPTIONS.find((o) => o.id === option);
  if (!known) return null;
  const { kb } = view;
  const general = kb.stuckGeneral ? kb.stuckGeneral.general : null;
  const head = `
    <a class="back-link" href="${view.base}">${icon('chevron-left', 20)} Stuck: other problems</a>
    <h1>${esc(known.label)}</h1>
    <p class="lede">${esc(view.title)}</p>`;
  const foot = `<a class="btn btn-secondary" href="${view.backHref}">${esc(view.backLabel)}</a>${navRow(view)}`;

  if (option === 'dont-understand') {
    const stopped = view.blocked === option;
    return `
      ${head}
      ${understandBlock(view)}
      ${stopped ? deadEnd(view, option) : `
        <section class="card">
          <p class="hint">Still does not make sense?</p>
          <p>Do not guess at a step you do not understand. Stop, and ask someone who has done it.</p>
          <button type="button" class="btn btn-small btn-secondary" data-none>It still makes no sense</button>
        </section>`}
      ${foot}`;
  }

  const { shown, hidden, aside } = arrange(gather({ option, own: view.own, shared: view.shared, general, system: view.system }), view.has, view.tried);
  const stopped = view.blocked === option || nothingLeft(shown);
  const lacking = [...new Set(hidden.flatMap((item) => item.missing))].map((id) => view.nameOf(id));
  return `
    ${head}
    ${shown.length ? `<p class="hint">Try these in order. Tap "No good" on one that does not work, or that you cannot do.</p>` : ''}
    <div class="branches">${shown.map((item) => branchCard(view, item)).join('')}</div>

    ${hidden.length ? `
      <section class="card">
        <p>${hidden.length} ${hidden.length === 1 ? 'option is' : 'options are'} hidden because ${hidden.length === 1 ? 'it needs' : 'they need'} something you said you do not have: ${esc(lacking.join(', '))}.</p>
        <button type="button" class="btn btn-small btn-secondary" data-show-hidden>${showHidden ? (hidden.length === 1 ? 'Hide it again' : 'Hide them again') : (hidden.length === 1 ? 'Show it anyway' : 'Show them anyway')}</button>
      </section>
      ${showHidden ? `<div class="branches">${hidden.map((item) => branchCard(view, item, true)).join('')}</div>` : ''}` : ''}

    ${aside.length ? `
      <section class="card">
        <p>${aside.length} more ${aside.length === 1 ? 'option stands' : 'options stand'} in for things you said you have: ${esc([...new Set(aside.map((item) => view.nameOf(item.branch.for)))].join(', '))}.</p>
        <p class="hint">Open ${aside.length === 1 ? 'it' : 'them'} if one of those turns out to be missing or broken.</p>
        <button type="button" class="btn btn-small btn-secondary" data-show-aside>${showAside ? (aside.length === 1 ? 'Hide it again' : 'Hide them again') : (aside.length === 1 ? 'Show it' : 'Show them')}</button>
      </section>
      ${showAside ? `<div class="branches">${aside.map((item) => branchCard(view, item)).join('')}</div>` : ''}` : ''}

    ${stopped ? deadEnd(view, option) : `
      <section class="card">
        <p class="hint">None of these fit, or none of them worked?</p>
        <button type="button" class="btn btn-small btn-secondary" data-none>None of these fit</button>
      </section>`}
    ${foot}`;
}

/*
  Handles the taps on a stuck screen. "actions" does the saving:
    tried(key, failed), block(option), unblock(), sorted()
  Returns true when something was handled.
*/
export async function stuckClick(event, screen, view, option, actions) {
  const target = event.target;
  const tried = target.closest('[data-tried]');
  if (tried) {
    await actions.tried(tried.dataset.tried, true);
    return true;
  }
  const untried = target.closest('[data-untried]');
  if (untried) {
    await actions.tried(untried.dataset.untried, false);
    return true;
  }
  if (target.closest('[data-none]')) {
    await actions.block(option);
    return true;
  }
  if (target.closest('[data-unblock]')) {
    await actions.unblock();
    return true;
  }
  if (target.closest('[data-sorted]')) {
    await actions.sorted();
    return true;
  }
  if (target.closest('[data-show-aside]')) {
    showAside = !showAside;
    return true;
  }
  if (target.closest('[data-show-hidden]')) {
    showHidden = !showHidden;
    return true;
  }
  if (target.closest('[data-copy-garage]')) {
    const text = screen.querySelector('#stuck-garage').textContent;
    try { await navigator.clipboard.writeText(text); actions.say('Copied.'); }
    catch (e) { actions.say('Could not copy here. Press and hold the text to copy it.'); }
    return false; // nothing to redraw
  }
  return false;
}

/* True when every usable branch for this option is now marked as no good. */
export function allTried(view, option) {
  const general = view.kb.stuckGeneral ? view.kb.stuckGeneral.general : null;
  const { shown } = arrange(gather({ option, own: view.own, shared: view.shared, general, system: view.system }), view.has, view.tried);
  return nothingLeft(shown);
}
