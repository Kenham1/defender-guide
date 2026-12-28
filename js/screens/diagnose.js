/*
  Diagnose. Four views, chosen by the address:
    #/diagnose                         choose symptoms and/or type a description
    #/diagnose/results                 ranked causes, follow-up questions
    #/diagnose/cause/<fault>/<cause>   one cause: why, quick test, bush and workshop repair
    #/diagnose/cause/<fault>/<cause>/stuck      stuck on the quick test: what is the problem?
    #/diagnose/cause/<fault>/<cause>/stuck/<p>  the pre-written ways forward for problem p
    #/diagnose/faults, /fault/<id>     browse the faults that are loaded
  The ranking itself is in js/diagnose.js.
*/

import { esc, icon, toast } from '../ui.js';
import { getContent, getUserData, itemInfo } from '../content.js';
import { rank, usableSymptoms, effectiveSymptoms, causeKey, tokens } from '../diagnose.js';
import { getSession, saveSession, resetSession, sessionInUse } from '../session.js';
import { freezeDiagnosisNote } from './notes.js';
import { rich } from '../values.js';
import { statusOf, stepText } from '../kb.js';
import { effort, statusTag, stepsList, haveList, bushBlock, figuresFold } from '../render.js';
import { optionLabel } from '../stuck.js';
import { explainBlock, explainClick, explainReveal, stuckMenu, stuckOption, stuckClick, allTried, resetStuckView } from '../stuckview.js';

const TOTAL_FAULTS_PLANNED = 20;
const BAND_LABEL = { confirmed: 'Confirmed', likely: 'Likely', possible: 'Possible', unlikely: 'Unlikely' };
const FIELD_FIX = {
  yes: 'Yes',
  temporary: 'Temporary fix only',
  no: 'No. Needs a garage'
};
const ANSWER_LABEL = { yes: 'Yes', no: 'No', skip: 'Not sure' };

function causeHref(row, go) {
  return `#/diagnose/cause/${encodeURIComponent(row.fault.id)}/${encodeURIComponent(row.cause.id)}${go ? '?go=' + go : ''}`;
}

/* Remember where each cause stood, so the list can show what moved. */
function snapshotRanks(kb, session) {
  session.ranks = {};
  for (const row of rank(kb, session).causes) session.ranks[row.key] = row.rank;
}

/* ---------- view 1: choose symptoms ---------- */

function understoodMarkup(kb, session) {
  const { detected } = effectiveSymptoms(kb, session);
  const hasWords = tokens(session.text).length > 0;
  if (!hasWords) return '';
  if (!detected.length) {
    const found = rank(kb, session).causes.length;
    return found
      ? '<p class="hint">No symptom chip matches your words, but they do match causes in the guide.</p>'
      : '<p class="hint">Nothing recognised in your words yet. Try plainer words, or tap the chips below.</p>';
  }
  return `
    <p class="hint">Understood from your words. Tap one to leave it out.</p>
    <div class="chips">
      ${detected.map((d) => {
        const on = !session.ignored.includes(d.id);
        return `<button type="button" class="chip" data-detected="${esc(d.id)}" aria-pressed="${on}">${esc(kb.symptoms.get(d.id).label)}</button>`;
      }).join('')}
    </div>`;
}

function goButtonMarkup(kb, session) {
  const result = rank(kb, session);
  const count = result.causes.length;
  if (!sessionInUse(session)) return '<button type="button" class="btn" id="dx-go" disabled>Choose a symptom first</button>';
  if (!count) return '<button type="button" class="btn" id="dx-go" disabled>No matching cause yet</button>';
  return `<button type="button" class="btn" id="dx-go">Show ${count} likely ${count === 1 ? 'cause' : 'causes'}</button>`;
}

function renderStart(kb, session, content) {
  const usable = usableSymptoms(kb);
  const groups = kb.groups
    .map((group) => ({ group, symptoms: [...kb.symptoms.values()].filter((s) => s.group === group.id && usable.has(s.id)) }))
    .filter((g) => g.symptoms.length);
  const inProgress = Object.keys(session.answers).length + Object.keys(session.tests).length > 0;

  const noFaults = !kb.faults.size
    ? `<section class="notice notice-bad">
         <p class="notice-title">No faults could be loaded</p>
         <p>The content files have problems. Open the content check to see what is wrong.</p>
         <a class="btn btn-small btn-secondary" href="#/content">Content check</a>
       </section>`
    : '';

  return `
    <h1>Diagnose</h1>
    <p class="lede">Say what is wrong. Tap chips, type a description, or both.</p>
    ${noFaults}
    ${inProgress ? `
      <section class="notice notice-warn">
        <p class="notice-title">A diagnosis is in progress</p>
        <p>Questions answered: ${Object.keys(session.answers).length}. Tests done: ${Object.keys(session.tests).length}.</p>
        <div class="inline-actions">
          <a class="btn btn-small" href="#/diagnose/results">Continue</a>
          <button type="button" class="btn btn-small btn-secondary" id="dx-reset">Start again</button>
        </div>
      </section>` : ''}

    <div class="form">
      <label for="dx-text">Describe it in your own words</label>
      <textarea id="dx-text" rows="3" autocapitalize="sentences" autocomplete="off" spellcheck="true"
        placeholder="For example: hard to start in the morning, loses power on hills">${esc(session.text)}</textarea>
    </div>
    <div id="dx-understood" class="stack" aria-live="polite">${understoodMarkup(kb, session)}</div>

    <h2>Or tap what you see</h2>
    ${groups.map(({ group, symptoms }) => `
      <h3 class="chip-group">${esc(group.label)}</h3>
      <div class="chips">
        ${symptoms.map((s) => `<button type="button" class="chip" data-symptom="${esc(s.id)}" aria-pressed="${session.symptoms.includes(s.id)}">${esc(s.label)}</button>`).join('')}
      </div>`).join('')}

    <p class="hint">${kb.faults.size >= TOTAL_FAULTS_PLANNED ? `All ${kb.faults.size - kb.own.faults} faults are loaded${kb.own.faults ? `, plus ${kb.own.faults} of your own` : ''}.` : `Only symptoms covered by the faults loaded so far are shown: ${kb.faults.size} of ${TOTAL_FAULTS_PLANNED} faults.`} ${content.errors.length ? 'Some content files have problems.' : ''}</p>
    <a class="row-link" href="#/diagnose/faults"><span>Browse the faults loaded</span>${icon('chevron-right', 20)}</a>
    ${!inProgress && sessionInUse(session) ? '<button type="button" class="btn btn-quiet" id="dx-reset">Clear and start again</button>' : ''}

    <div class="sticky-bar" id="dx-bar">${goButtonMarkup(kb, session)}</div>`;
}

function mountStart(screen, ctx, kb, session) {
  const refresh = () => {
    screen.querySelector('#dx-understood').innerHTML = understoodMarkup(kb, session);
    screen.querySelector('#dx-bar').innerHTML = goButtonMarkup(kb, session);
  };
  const changed = () => {
    session.ranks = {};
    saveSession();
    refresh();
  };
  let timer = null;
  const text = screen.querySelector('#dx-text');
  text.addEventListener('input', () => {
    session.text = text.value;
    session.ranks = {};
    refresh();
    clearTimeout(timer);
    timer = setTimeout(saveSession, 400);
  });
  text.addEventListener('blur', () => { clearTimeout(timer); saveSession(); });

  screen.addEventListener('click', async (event) => {
    const chip = event.target.closest('.chip');
    if (chip && chip.dataset.symptom) {
      const id = chip.dataset.symptom;
      const on = session.symptoms.includes(id);
      session.symptoms = on ? session.symptoms.filter((s) => s !== id) : [...session.symptoms, id];
      chip.setAttribute('aria-pressed', String(!on));
      changed();
      return;
    }
    if (chip && chip.dataset.detected) {
      const id = chip.dataset.detected;
      const ignored = session.ignored.includes(id);
      session.ignored = ignored ? session.ignored.filter((s) => s !== id) : [...session.ignored, id];
      changed();
      return;
    }
    if (event.target.closest('#dx-go')) {
      await saveSession();
      ctx.navigate('diagnose/results');
      return;
    }
    if (event.target.closest('#dx-reset')) {
      await freezeDiagnosisNote(kb, session); // keep what was found with its note
      await resetSession();
      toast('Cleared. Start a new diagnosis.');
      ctx.rerender();
    }
  });
}

/* ---------- view 2: results ---------- */

function movedTag(session, row) {
  const before = session.ranks[row.key];
  if (!Object.keys(session.ranks).length) return '';
  if (before === undefined) return '<span class="tag tag-muted">New</span>';
  if (row.rank < before) return `<span class="tag tag-up">${icon('arrow-up', 14)} Moved up</span>`;
  if (row.rank > before) return `<span class="tag tag-muted">${icon('arrow-down', 14)} Moved down</span>`;
  return '';
}

function missingItems(kb, user, cause, mode) {
  const ids = new Set(cause.quickTest.tools || []);
  const repair = mode === 'bush' ? cause.bush : cause.workshop;
  for (const id of (repair && repair.tools) || []) ids.add(id);
  for (const id of (repair && repair.parts) || []) ids.add(id);
  return [...ids].map((id) => itemInfo(kb, user, id)).filter((item) => !item.carried);
}

function causeCard(kb, user, session, row, mode) {
  const { cause, fault } = row;
  const explains = row.explains.map((e) => kb.symptoms.get(e.id).label);
  const missing = missingItems(kb, user, cause, mode);
  const tested = row.tested === 'pass' ? 'Quick test done: it looked OK'
    : row.tested === 'fail' ? 'Quick test done: fault found' : '';
  const why = `<p>${rich(kb, user, cause.why)}</p>`;
  return `
    <li class="cause band-${row.band}">
      <div class="cause-head">
        <span class="cause-rank" aria-hidden="true">${row.rank}</span>
        <div class="cause-heading">
          <h3 class="cause-title">${esc(cause.title)}</h3>
          <p class="cause-tags">
            <span class="tag tag-band">${BAND_LABEL[row.band]}</span>
            ${movedTag(session, row)}
            ${cause.workshop.garageOnly ? '<span class="tag tag-muted">Garage job</span>' : ''}
          </p>
        </div>
      </div>
      ${row.band === 'possible' || row.band === 'unlikely'
        ? `<details class="fold"><summary>Why it fits</summary><div class="fold-body">${why}</div></details>`
        : why}
      ${row.conflict ? '<p class="hint">One of your answers pointed away from this, but a later finding confirmed it. Check both.</p>' : ''}
      <dl class="cause-facts">
        <div><dt>Quick check</dt><dd>${esc(effort(cause.quickTest.difficulty, cause.quickTest.minutes))}</dd></div>
        <div><dt>Field fix</dt><dd>${esc(FIELD_FIX[cause.fieldFix])}</dd></div>
        ${explains.length ? `<div><dt>Explains</dt><dd>${esc(explains.join('; '))}</dd></div>` : ''}
        ${missing.length ? `<div><dt>Not carried</dt><dd>${esc(missing.map((m) => m.name).join('; '))}</dd></div>` : ''}
        ${tested ? `<div><dt>Result</dt><dd>${esc(tested)}</dd></div>` : ''}
        <div><dt>Fault</dt><dd>${esc(fault.title)}</dd></div>
      </dl>
      <div class="inline-actions">
        <a class="btn btn-small" href="${causeHref(row, 'test')}">Test this first</a>
        <a class="btn btn-small btn-secondary" href="${causeHref(row, 'repair')}">Start repair</a>
      </div>
    </li>`;
}

function questionCard(result) {
  const q = result.question;
  if (!q) return '';
  return `
    <section class="card question" aria-label="Follow-up question">
      <p class="tag tag-muted">Question · ${result.questionsLeft} left</p>
      <p class="question-text">${esc(q.text)}</p>
      ${q.help ? `<details class="fold"><summary>How to check</summary><div class="fold-body"><p>${esc(q.help)}</p></div></details>` : ''}
      <div class="answer-row">
        <button type="button" class="btn" data-answer="yes" data-question="${esc(q.id)}">Yes</button>
        <button type="button" class="btn" data-answer="no" data-question="${esc(q.id)}">No</button>
        <button type="button" class="btn btn-secondary" data-answer="skip" data-question="${esc(q.id)}">Not sure</button>
      </div>
    </section>`;
}

function renderResults(kb, user, session, ctx) {
  const result = rank(kb, session);
  const mode = ctx.state.mode;
  if (!sessionInUse(session)) {
    return `
      <h1>Likely causes</h1>
      <p>No symptoms chosen yet.</p>
      <a class="btn" href="#/diagnose">Choose symptoms</a>`;
  }
  const symptomLabels = result.symptomIds.map((id) => kb.symptoms.get(id).label);
  const main = result.causes.filter((r) => r.band !== 'unlikely');
  const unlikely = result.causes.filter((r) => r.band === 'unlikely');

  return `
    <h1>Likely causes</h1>
    <section class="card">
      <p class="hint">You reported</p>
      ${symptomLabels.length ? `<ul class="plain-list">${symptomLabels.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}
      ${session.text.trim() ? `<p class="quote">${esc(session.text.trim())}</p>` : ''}
      <a class="btn btn-small btn-secondary" href="#/diagnose">Change symptoms</a>
    </section>

    ${result.stops.map((s) => `
      <section class="notice notice-bad">
        <p class="notice-title">${icon('triangle-alert', 20)} Stop: ${esc(s.title)}</p>
        <p>${esc(s.text)}</p>
      </section>`).join('')}

    ${questionCard(result)}

    ${result.causes.length ? `
      <div class="segmented" role="group" aria-label="Order of the list">
        <button type="button" data-sort="easy" aria-pressed="${session.sort !== 'likely'}">Easiest check first</button>
        <button type="button" data-sort="likely" aria-pressed="${session.sort === 'likely'}">Most likely first</button>
      </div>
      <ol class="causes">${main.map((row) => causeCard(kb, user, session, row, mode)).join('')}</ol>
      ${unlikely.length ? `
        <details class="fold">
          <summary>${unlikely.length} unlikely ${unlikely.length === 1 ? 'cause' : 'causes'}</summary>
          <div class="fold-body"><ol class="causes">${unlikely.map((row) => causeCard(kb, user, session, row, mode)).join('')}</ol></div>
        </details>` : ''}
    ` : `
      <section class="notice notice-warn">
        <p class="notice-title">The guide has no matching cause</p>
        <p>${result.ruledOut.length
          ? 'Every cause that fitted has been ruled out by your answers and tests. Check the answers below, or change the symptoms.'
          : 'Nothing loaded so far fits what you described.'}
          ${kb.faults.size >= TOTAL_FAULTS_PLANNED ? `The guide covers ${kb.faults.size} common faults, not every fault.` : `Only ${kb.faults.size} of ${TOTAL_FAULTS_PLANNED} faults are loaded.`} If you cannot find the cause, stop and get a mechanic.</p>
      </section>`}

    ${result.answered.length ? `
      <h2>Your answers</h2>
      <ul class="answers">
        ${result.answered.map((a) => `
          <li>
            <div><p>${esc(a.text)}</p><p class="answer-given">${ANSWER_LABEL[a.answer] || esc(a.answer)}</p></div>
            <button type="button" class="btn btn-small btn-secondary" data-clear="${esc(a.id)}">Change</button>
          </li>`).join('')}
      </ul>` : ''}

    ${result.ruledOut.length ? `
      <h2>Ruled out</h2>
      <ul class="answers">
        ${result.ruledOut.map((row) => `
          <li>
            <div>
              <p><a href="${causeHref(row)}">${esc(row.cause.title)}</a></p>
              <p class="hint">${esc((row.reasons.find((r) => r.effect === 'rulesOut') || {}).text || '')}</p>
            </div>
          </li>`).join('')}
      </ul>` : ''}

    <a class="row-link" href="#/notes/dx/now">
      <span><span class="row-label">Notes and job summary</span><span class="row-note">Write down what you found, add photos, copy a summary to ask for help</span></span>${icon('chevron-right', 20)}
    </a>
    <p class="hint">How the list is ordered: causes are grouped as Likely, Possible or Unlikely from your symptoms and answers. Inside each group the easiest, quickest check comes first.</p>
    <button type="button" class="btn btn-quiet" id="dx-reset">Start a new diagnosis</button>
    <p class="hint">Starting a new diagnosis keeps the notes of this one: they stay under Notes.</p>`;
}

function mountResults(screen, ctx, kb, session) {
  screen.addEventListener('click', async (event) => {
    const answer = event.target.closest('[data-answer]');
    if (answer) {
      snapshotRanks(kb, session);
      session.answers[answer.dataset.question] = answer.dataset.answer;
      await saveSession();
      ctx.rerender();
      return;
    }
    const clear = event.target.closest('[data-clear]');
    if (clear) {
      snapshotRanks(kb, session);
      delete session.answers[clear.dataset.clear];
      await saveSession();
      ctx.rerender();
      return;
    }
    const sort = event.target.closest('[data-sort]');
    if (sort) {
      session.sort = sort.dataset.sort;
      session.ranks = {};
      await saveSession();
      ctx.rerender();
      return;
    }
    if (event.target.closest('#dx-reset')) {
      await freezeDiagnosisNote(kb, session); // keep what was found with its note
      await resetSession();
      ctx.navigate('diagnose');
    }
  });
}

/* ---------- view 3: one cause ---------- */

function workshopBlock(kb, user, cause) {
  const w = cause.workshop;
  const needs = haveList(kb, user, [...(w.tools || []), ...(w.parts || [])], [...(w.specialTools || []).map((t) => 'Special tool: ' + t), ...(w.also || [])]);
  return `
    <p class="tag tag-workshop">Workshop repair · the full correct fix</p>
    ${w.garageOnly ? `
      <section class="notice notice-bad">
        <p class="notice-title">This needs a garage</p>
        <p>Do not attempt it at the roadside. Use the wording below when you hand the vehicle over.</p>
      </section>` : ''}
    <p>${rich(kb, user, w.summary)}</p>
    ${w.difficulty || w.minutes ? `<dl class="facts"><div><dt>Effort</dt><dd>${esc(effort(w.difficulty, w.minutes))}</dd></div></dl>` : ''}
    ${needs ? `<h3 class="sub">You need</h3>${needs}` : ''}
    ${(w.steps || []).length ? `<h3 class="sub">Steps</h3>${stepsList(kb, user, w.steps)}` : ''}
    <h3 class="sub">What to tell a garage</h3>
    <p class="quote" id="dx-garage">${esc(w.garage)}</p>
    <button type="button" class="btn btn-small btn-secondary" id="dx-copy">Copy this wording</button>`;
}

function testOutcome(cause, tested) {
  if (!tested) return '';
  const effect = tested === 'pass' ? cause.quickTest.ifPass : cause.quickTest.ifFail;
  const text = {
    rulesOut: 'This cause is now ruled out. Go back to the list and try the next one.',
    weakens: 'This cause is now less likely, but not ruled out. Go back to the list and try the next one.',
    nothing: 'This result does not change how likely the cause is.',
    confirms: 'This cause is confirmed. Go on to the repair below.',
    supports: 'This cause is now more likely. Go on to the repair below, or check the other likely causes first.'
  }[effect];
  const good = effect === 'confirms' || effect === 'supports';
  return `
    <section class="notice ${good ? 'notice-warn' : 'notice-good'}">
      <p class="notice-title">You recorded: ${tested === 'pass' ? 'it looked OK' : 'fault found'}</p>
      <p>${text}</p>
    </section>`;
}

/* The wording of a quick test, for finding glossary words in it. */
function testTexts(cause) {
  const t = cause.quickTest;
  return [cause.title, cause.why, ...t.steps.map(stepText), t.pass, t.fail];
}

/* What you tried when stuck on a quick test, kept with the diagnosis. */
function stuckState(session, key) {
  if (!session.stuck || typeof session.stuck !== 'object') session.stuck = {};
  const state = session.stuck[key];
  if (!state || typeof state !== 'object') return { tried: {}, blocked: null };
  return { tried: state.tried && typeof state.tried === 'object' ? state.tried : {}, blocked: state.blocked || null };
}

/* The cause to look at next: the best-ranked one that is not this one and not ruled out. */
function nextCause(kb, session, key) {
  if (!sessionInUse(session)) return null;
  const rows = rank(kb, session).causes.filter((r) => r.key !== key);
  return rows.find((r) => !session.tests[r.key]) || rows[0] || null;
}

/* Everything the shared stuck screens (js/stuckview.js) need to know about this quick test. */
function stuckViewFor(kb, user, session, fault, cause) {
  const key = causeKey(fault.id, cause.id);
  const state = stuckState(session, key);
  const here = `#/diagnose/cause/${encodeURIComponent(fault.id)}/${encodeURIComponent(cause.id)}`;
  const next = nextCause(kb, session, key);
  return {
    kb, user,
    base: here + '/stuck',
    backHref: here + '?go=test',
    backLabel: 'Back to the quick test',
    heading: 'Stuck on this test',
    title: cause.title,
    own: cause.stuck,
    shared: null,
    system: fault.system,
    explain: cause.explain,
    texts: testTexts(cause),
    has: (id) => { const item = itemInfo(kb, user, id); return item.known ? item.carried : null; },
    nameOf: (id) => itemInfo(kb, user, id).name,
    tried: state.tried,
    blocked: state.blocked,
    ifStop: cause.stuck.ifStop || 'A quick test changes nothing on the vehicle. Put back anything you loosened or unplugged, then it is as it was before the test.',
    garage: cause.workshop.garage,
    notesHref: sessionInUse(session) ? '#/notes/dx/now' : '',
    extra: next ? `
      <section class="card">
        <p class="hint">Next-best cause from your symptoms</p>
        <p class="branch-title">${esc(next.cause.title)}</p>
        <a class="btn btn-small btn-secondary" href="${causeHref(next, 'test')}">Test this one instead</a>
      </section>` : `
      <section class="card">
        <p class="hint">Other causes</p>
        <a class="btn btn-small btn-secondary" href="#/diagnose/fault/${esc(fault.id)}">See the other causes of this fault</a>
      </section>`
  };
}

function renderCauseStuck(kb, user, session, ctx, fault, cause) {
  const view = stuckViewFor(kb, user, session, fault, cause);
  const option = ctx.params[4];
  if (!option) {
    return `
      ${stuckMenu(view)}
      ${view.extra}
      <a class="btn" href="${view.backHref}">${esc(view.backLabel)}</a>`;
  }
  const markup = stuckOption(view, option);
  return markup !== null ? markup : `
    <h1>Not found</h1>
    <p>That stuck option does not exist.</p>
    <a class="btn" href="${view.base}">Back to the stuck help</a>`;
}

function mountCauseStuck(screen, ctx, kb, user, session, fault, cause) {
  const key = causeKey(fault.id, cause.id);
  const option = ctx.params[4] || '';
  if (ctx.fresh) resetStuckView();
  const write = async (change) => {
    const state = stuckState(session, key);
    change(state);
    session.stuck[key] = state;
    await saveSession();
  };
  const actions = {
    say: toast,
    tried: async (branch, failed) => {
      await write((state) => {
        if (failed) state.tried[branch] = 'failed'; else delete state.tried[branch];
      });
      const view = stuckViewFor(kb, user, session, fault, cause);
      if (failed && option && allTried(view, option)) await write((state) => { state.blocked = option; });
      if (!failed && view.blocked === option) await write((state) => { state.blocked = null; });
    },
    block: (which) => write((state) => { state.blocked = which; }),
    unblock: async () => { await write((state) => { state.blocked = null; }); toast('Good. No longer marked as stopped.'); },
    sorted: async () => {
      await write((state) => { state.blocked = null; });
      ctx.navigate(`diagnose/cause/${fault.id}/${cause.id}?go=test`);
    }
  };
  screen.addEventListener('click', async (event) => {
    const toEnd = !!event.target.closest('[data-none]') || !!event.target.closest('[data-tried]');
    const view = stuckViewFor(kb, user, session, fault, cause);
    if (await stuckClick(event, screen, view, option, actions)) {
      if (event.target.closest('[data-sorted]')) return;
      await ctx.rerender();
      if (toEnd) {
        const end = document.querySelector('#dead-end');
        if (end) end.scrollIntoView({ block: 'start' });
      }
    }
  });
}

function renderCause(kb, user, session, ctx) {
  const fault = kb.faults.get(ctx.params[1]);
  const cause = fault && fault.causes.find((c) => c.id === ctx.params[2]);
  if (!cause) {
    return `
      <h1>Cause not found</h1>
      <p>This cause is not in the content that is loaded.</p>
      <a class="btn" href="#/diagnose">Back to Diagnose</a>`;
  }
  if (ctx.params[3] === 'stuck') return renderCauseStuck(kb, user, session, ctx, fault, cause);
  const key = causeKey(fault.id, cause.id);
  const stuck = stuckState(session, key);
  const result = rank(kb, session);
  const row = [...result.causes, ...result.ruledOut].find((r) => r.key === key);
  const tested = session.tests[key] || null;
  const test = cause.quickTest;
  const bushFirst = ctx.state.mode === 'bush';
  const bush = `<details class="fold fold-major" ${bushFirst ? 'open' : ''}><summary>Bush fix</summary><div class="fold-body">${bushBlock(kb, user, cause)}</div></details>`;
  const workshop = `<details class="fold fold-major" ${bushFirst ? '' : 'open'}><summary>Workshop repair</summary><div class="fold-body">${workshopBlock(kb, user, cause)}</div></details>`;
  const linked = cause.seeFault && kb.faults.get(cause.seeFault);

  return `
    <a class="back-link" href="${sessionInUse(session) ? '#/diagnose/results' : '#/diagnose/fault/' + esc(fault.id)}">${icon('chevron-left', 20)} ${sessionInUse(session) ? 'Back to the list' : 'Back to the fault'}</a>
    <h1>${esc(cause.title)}</h1>
    <p class="cause-tags">
      ${row && !row.ruledOut ? `<span class="tag tag-band band-${row.band}">${BAND_LABEL[row.band]}</span>` : ''}
      ${row && row.ruledOut ? '<span class="tag tag-muted">Ruled out</span>' : ''}
      ${statusTag(kb, 'fault/' + fault.id)}
      ${cause.checkManual ? '<span class="tag tag-review">Check against manual</span>' : ''}
    </p>
    <p class="hint">Part of: <a href="#/diagnose/fault/${esc(fault.id)}">${esc(fault.title)}</a></p>

    ${cause.stop ? `
      <section class="notice notice-bad">
        <p class="notice-title">${icon('triangle-alert', 20)} Stop</p>
        <p>${rich(kb, user, cause.stop)}</p>
      </section>` : ''}

    <section class="notice notice-warn">
      <p class="notice-title">Safety</p>
      <ul class="plain-list">${fault.safety.map((s) => `<li>${rich(kb, user, s)}</li>`).join('')}</ul>
    </section>

    <h2>Why it fits</h2>
    <section class="card">
      <p>${rich(kb, user, cause.why)}</p>
      ${row && (row.explains.length || row.reasons.length) ? `
        <ul class="plain-list">
          ${row.explains.map((e) => `<li>${esc(kb.symptoms.get(e.id).label)}: ${e.word === 'hallmark' ? 'a hallmark of this cause' : e.word === 'often' ? 'often seen with this cause' : 'sometimes seen with this cause'}</li>`).join('')}
          ${row.reasons.map((r) => `<li>${esc(r.text)}</li>`).join('')}
        </ul>` : ''}
    </section>

    <h2 id="dx-test">Quick test</h2>
    <section class="card">
      <dl class="facts"><div><dt>Effort</dt><dd>${esc(effort(test.difficulty, test.minutes))}</dd></div></dl>
      ${haveList(kb, user, test.tools, test.also)}
      ${stepsList(kb, user, test.steps)}
      <div class="outcome outcome-pass"><p class="outcome-title">${icon('check', 18)} Looks OK if</p><p>${rich(kb, user, test.pass)}</p></div>
      <div class="outcome outcome-fail"><p class="outcome-title">${icon('x', 18)} Fault found if</p><p>${rich(kb, user, test.fail)}</p></div>
      ${explainBlock(kb, user, key, cause.explain, testTexts(cause), 'test')}
      ${stuck.blocked ? `
        <section class="notice notice-bad">
          <p class="notice-title">You stopped on this test</p>
          <p>None of the pre-written help fitted: ${esc(optionLabel(stuck.blocked).toLowerCase())}.</p>
        </section>` : ''}
      <a class="btn btn-secondary btn-stuck" href="#/diagnose/cause/${esc(fault.id)}/${esc(cause.id)}/stuck">Stuck on this test</a>
      <p class="hint">Record what you found. The list of causes re-ranks.</p>
      <div class="answer-row">
        <button type="button" class="btn ${tested === 'pass' ? '' : 'btn-secondary'}" data-test="pass" aria-pressed="${tested === 'pass'}">Looked OK</button>
        <button type="button" class="btn ${tested === 'fail' ? '' : 'btn-secondary'}" data-test="fail" aria-pressed="${tested === 'fail'}">Fault found</button>
        ${tested ? '<button type="button" class="btn btn-quiet" data-test="clear">Clear</button>' : ''}
      </div>
      ${testOutcome(cause, tested)}
    </section>

    <h2 id="dx-repair">Repair</h2>
    <p class="hint">${bushFirst ? 'Bush mode is on, so the bush fix is open. The workshop repair is folded underneath.' : 'Workshop mode is on, so the full repair is open. The bush fix is folded underneath.'}</p>
    ${bushFirst ? bush + workshop : workshop + bush}

    ${cause.job ? `
      <section class="card">
        <p class="hint">Guided job for this repair</p>
        ${kb.jobs.has(cause.job)
          ? `<a class="btn btn-secondary" href="#/jobs/${esc(cause.job)}">Open guided job: ${esc(kb.jobs.get(cause.job).title)}</a>
             <p class="hint">One step at a time, with tick-off and resume.</p>`
          : `<button type="button" class="btn btn-secondary" disabled>Guided job not written yet</button>
             <p class="hint">This job arrives in a later content batch. Until then, use the steps above.</p>`}
      </section>` : ''}
    ${cause.seeFault ? (linked
      ? `<a class="row-link" href="#/diagnose/fault/${esc(linked.id)}"><span><span class="row-label">More on this</span><span class="row-note">${esc(linked.title)}</span></span>${icon('chevron-right', 20)}</a>`
      : '<p class="hint">A fuller entry for this cause is planned in a later content batch and is not loaded yet.</p>') : ''}

    ${figuresFold(kb, user, cause, `diagnose/cause/${encodeURIComponent(fault.id)}/${encodeURIComponent(cause.id)}`, 'for this cause')}
    ${sessionInUse(session) ? `
      <a class="row-link" href="#/notes/dx/now">
        <span><span class="row-label">Notes and job summary</span><span class="row-note">For this diagnosis</span></span>${icon('chevron-right', 20)}
      </a>` : ''}`;
}

function mountCause(screen, ctx, kb, user, session) {
  const fault = kb.faults.get(ctx.params[1]);
  const cause = fault && fault.causes.find((c) => c.id === ctx.params[2]);
  if (!cause) return;
  if (ctx.params[3] === 'stuck') { mountCauseStuck(screen, ctx, kb, user, session, fault, cause); return; }
  if (ctx.fresh && ctx.query.go) {
    const target = screen.querySelector(ctx.query.go === 'repair' ? '#dx-repair' : '#dx-test');
    if (target) target.scrollIntoView({ block: 'start' });
  }
  screen.addEventListener('click', async (event) => {
    if (explainClick(event, causeKey(fault.id, cause.id), cause.explain)) {
      const what = event.target.closest('[data-explain]').dataset.explain;
      await ctx.rerender();
      explainReveal(document.querySelector('.screen'), what);
      return;
    }
    const button = event.target.closest('[data-test]');
    if (button) {
      const key = causeKey(ctx.params[1], ctx.params[2]);
      snapshotRanks(kb, session);
      if (button.dataset.test === 'clear') delete session.tests[key];
      else session.tests[key] = button.dataset.test;
      await saveSession();
      ctx.rerender();
      return;
    }
    if (event.target.closest('#dx-copy')) {
      const text = screen.querySelector('#dx-garage').textContent;
      try {
        await navigator.clipboard.writeText(text);
        toast('Copied.');
      } catch (e) {
        toast('Could not copy here. Press and hold the text to copy it.');
      }
    }
  });
}

/* ---------- views 4 and 5: browse faults ---------- */

function renderFaults(kb) {
  const faults = [...kb.faults.values()].sort((a, b) => (a.number || 99) - (b.number || 99));
  return `
    <a class="back-link" href="#/diagnose">${icon('chevron-left', 20)} Diagnose</a>
    <h1>Faults loaded</h1>
    <p class="lede">${faults.length - kb.own.faults} of ${TOTAL_FAULTS_PLANNED}${kb.own.faults ? `, plus ${kb.own.faults} of your own` : ''}.${faults.length - kb.own.faults >= TOTAL_FAULTS_PLANNED ? '' : ' The rest arrive in the content batches.'}</p>
    <ul class="link-list">
      ${faults.map((f) => `
        <li><a class="row-link" href="#/diagnose/fault/${esc(f.id)}">
          <span><span class="row-label">${f.number ? f.number + '. ' : ''}${esc(f.title)}</span>
          <span class="row-note">${f.causes.length} ${f.causes.length === 1 ? 'cause' : 'causes'} · ${f.custom ? 'my own entry' : esc(statusOf(kb, 'fault/' + f.id))}</span></span>
          ${icon('chevron-right', 20)}
        </a></li>`).join('')}
    </ul>`;
}

function renderFault(kb, user, ctx) {
  const fault = kb.faults.get(ctx.params[1]);
  if (!fault) {
    return `<h1>Fault not found</h1><p>This fault is not in the content that is loaded.</p><a class="btn" href="#/diagnose/faults">Faults loaded</a>`;
  }
  return `
    <a class="back-link" href="#/diagnose/faults">${icon('chevron-left', 20)} Faults loaded</a>
    <h1>${esc(fault.title)}</h1>
    <p class="cause-tags">${statusTag(kb, 'fault/' + fault.id)}</p>
    <p>${rich(kb, user, fault.summary)}</p>
    ${fault.vehicleNote ? `<section class="card"><p class="hint">On this vehicle</p><p>${rich(kb, user, fault.vehicleNote)}</p></section>` : ''}
    <section class="notice notice-warn">
      <p class="notice-title">Safety</p>
      <ul class="plain-list">${fault.safety.map((s) => `<li>${rich(kb, user, s)}</li>`).join('')}</ul>
    </section>
    <h2>Causes</h2>
    <ul class="link-list">
      ${fault.causes.map((c) => `
        <li><a class="row-link" href="#/diagnose/cause/${esc(fault.id)}/${esc(c.id)}">
          <span><span class="row-label">${esc(c.title)}</span>
          <span class="row-note">${esc(c.commonness)} · quick check: ${esc(effort(c.quickTest.difficulty, c.quickTest.minutes))}</span></span>
          ${icon('chevron-right', 20)}
        </a></li>`).join('')}
    </ul>
    <p class="hint">To have these ranked against what you are seeing, start from Diagnose and choose symptoms.</p>`;
}

/* ---------- screen ---------- */

export default {
  title: 'Diagnose',
  tab: 'diagnose',
  hasForm: (ctx) => !ctx.params.length, // the first view has a text box: never redraw it while typing

  async render(ctx) {
    const content = await getContent();
    const user = await getUserData();
    const session = await getSession();
    const { kb } = content;
    const view = ctx.params[0];
    if (view === 'results') return renderResults(kb, user, session, ctx);
    if (view === 'cause') return renderCause(kb, user, session, ctx);
    if (view === 'faults') return renderFaults(kb);
    if (view === 'fault') return renderFault(kb, user, ctx);
    return renderStart(kb, session, content);
  },

  async mount(root, ctx) {
    const screen = root.querySelector('.screen');
    const { kb } = await getContent();
    const session = await getSession();
    const view = ctx.params[0];
    if (view === 'results') mountResults(screen, ctx, kb, session);
    else if (view === 'cause') mountCause(screen, ctx, kb, await getUserData(), session);
    else if (!view) mountStart(screen, ctx, kb, session);
  }
};
