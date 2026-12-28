/*
  The job summary: one block of plain text that says what is wrong, what you
  have established and ruled out, what you have with you and where you are
  stuck. You copy it and paste it into an AI chat or a message to a mechanic
  when you have signal.

  Nothing here talks to the network or to the screen, so it can be tested on
  its own (tools/test.mjs).

  "Facts" are what the guide already knows without you typing anything:
    diagnosisFacts(kb, session)            from the diagnosis in progress
    jobFacts(job, progress, rows)          from a guided job
  A copy of the facts is kept in the note (note.snapshot), so a note about an
  old diagnosis still reads properly after you start a new one.
*/

import { rank } from './diagnose.js';
import * as run from './jobrun.js';
import { optionLabel } from './stuck.js';

const ANSWER_WORD = { yes: 'Yes', no: 'No', skip: 'Not sure' };
const BAND_WORD = { confirmed: 'confirmed', likely: 'likely', possible: 'possible', unlikely: 'unlikely' };

export function diagnosisFacts(kb, session) {
  const result = rank(kb, session);
  const causeOf = (key) => {
    const [faultId, causeId] = key.split('/');
    const fault = kb.faults.get(faultId);
    const cause = fault && fault.causes.find((c) => c.id === causeId);
    return cause ? { fault, cause } : null;
  };
  const tests = [];
  for (const [key, outcome] of Object.entries(session.tests || {})) {
    const hit = causeOf(key);
    if (hit && (outcome === 'pass' || outcome === 'fail')) tests.push({ title: hit.cause.title, result: outcome });
  }
  const stopped = [];
  for (const [key, state] of Object.entries(session.stuck || {})) {
    const hit = causeOf(key);
    if (hit && state && state.blocked) stopped.push({ title: hit.cause.title, option: optionLabel(state.blocked) });
  }
  return {
    kind: 'dx',
    symptoms: result.symptomIds.map((id) => kb.symptoms.get(id).label),
    text: String(session.text || '').trim(),
    answers: result.answered.map((a) => ({ text: a.text, answer: ANSWER_WORD[a.answer] || a.answer })),
    tests,
    likely: result.causes.filter((row) => row.band !== 'unlikely').slice(0, 6)
      .map((row) => ({ title: row.cause.title, band: BAND_WORD[row.band], fault: row.fault.title })),
    ruledOut: result.ruledOut.map((row) => ({
      title: row.cause.title,
      reason: (row.reasons.find((r) => r.effect === 'rulesOut') || {}).text || ''
    })),
    stopped,
    warnings: result.stops.map((s) => s.title)
  };
}

/* "rows" is run.needs(...): everything the job needs, with what you said you have. */
export function jobFacts(job, progress, rows = []) {
  const numbered = (step, i) => ({ n: i + 1, title: step.title });
  const done = [];
  const skipped = [];
  const todo = [];
  job.steps.forEach((step, i) => {
    if (progress.done[step.id]) done.push(numbered(step, i));
    else if (progress.skipped[step.id]) skipped.push(numbered(step, i));
    else todo.push(numbered(step, i));
  });
  const blocked = run.blockedIndex(job, progress);
  const at = run.clampIndex(job, progress.at);
  const stepNumber = (id) => job.steps.findIndex((step) => step.id === id);
  return {
    kind: 'job',
    title: job.title,
    total: job.steps.length,
    started: !!progress.startedAt,
    startedAt: progress.startedAt || null,
    finishedAt: progress.finishedAt || null,
    at: progress.startedAt && !progress.finishedAt ? numbered(job.steps[at], at) : null,
    done, skipped, todo,
    blocked: blocked === -1 ? null : { ...numbered(job.steps[blocked], blocked), option: optionLabel(progress.blocked.option) },
    missing: rows.filter((row) => row.have === false).map((row) => row.name),
    unanswered: rows.filter((row) => row.have === null).map((row) => row.name),
    stuckNotes: (progress.stuck || []).map((note) => {
      const i = stepNumber(note.step);
      return { n: i === -1 ? null : i + 1, title: i === -1 ? '' : job.steps[i].title, option: note.option ? optionLabel(note.option) : '', text: note.text, at: note.at };
    }),
    checksOpen: job.worked.checks.filter((_, i) => !progress.worked[String(i)]).length,
    checksTotal: job.worked.checks.length
  };
}

/* ---------- the text ---------- */

function day(ms) {
  if (!ms) return '';
  const d = new Date(ms);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

function lines(text) {
  return String(text || '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
}

function section(out, heading, items) {
  const rows = items.filter(Boolean);
  if (!rows.length) return;
  out.push('', heading);
  for (const row of rows) out.push('- ' + row);
}

function vehicleLines(vehicle) {
  if (!vehicle) return [];
  const out = [vehicle.summary];
  for (const part of vehicle.sections || []) {
    for (const item of part.items || []) out.push(`${item.label}: ${item.value}`);
  }
  return out.filter(Boolean);
}

/*
  note      the note record (what you typed)
  facts     diagnosisFacts or jobFacts, or null for a loose note
  vehicle   content/vehicle.json, or null to leave the vehicle out
  mode      'bush' or 'workshop'
  now       the time, so the date can be tested
*/
export function buildSummary({ note, facts = null, vehicle = null, mode = 'bush', now = Date.now() }) {
  const out = [];
  const subject = facts && facts.kind === 'job' ? 'Job: ' + facts.title
    : facts && facts.kind === 'dx' ? 'Fault diagnosis'
      : (note.title.trim() || 'Note');
  out.push('LAND ROVER DEFENDER 110 300Tdi: JOB SUMMARY');
  out.push(`${subject}. Written ${day(now)} from my offline field guide.`);
  out.push(mode === 'bush'
    ? 'I am in the field with limited tools and spares. A temporary fix that gets me moving is acceptable if it is safe.'
    : 'I have access to a workshop and want the full correct repair.');

  section(out, 'VEHICLE', vehicleLines(vehicle));

  if (facts && facts.kind === 'dx') {
    section(out, 'SYMPTOMS', [...facts.symptoms, facts.text ? 'In my words: ' + facts.text : '']);
    section(out, 'WARNINGS THE GUIDE GAVE', facts.warnings);
    section(out, 'ESTABLISHED', [
      ...facts.answers.map((a) => `${a.text} ${a.answer}.`),
      ...facts.tests.map((t) => `Quick test for "${t.title}": ${t.result === 'fail' ? 'fault found' : 'looked OK'}.`),
      ...lines(note.established)
    ]);
    section(out, 'RULED OUT', [
      ...facts.ruledOut.map((r) => r.title + (r.reason ? ` (${r.reason})` : '')),
      ...lines(note.ruledOut)
    ]);
    section(out, 'MOST LIKELY CAUSES ACCORDING TO THE GUIDE', facts.likely.map((c) => `${c.title} (${c.band})`));
    section(out, 'WHERE I AM STUCK', facts.stopped.map((s) => `Quick test for "${s.title}": ${s.option}. None of the guide's pre-written help fitted.`));
  } else if (facts && facts.kind === 'job') {
    const state = facts.finishedAt ? `Finished ${day(facts.finishedAt)}.`
      : !facts.started ? 'Not started.'
        : `In progress: ${facts.done.length} of ${facts.total} steps done${facts.skipped.length ? `, ${facts.skipped.length} skipped` : ''}.`;
    section(out, 'JOB', [
      state,
      facts.at ? `Now on step ${facts.at.n}: ${facts.at.title}.` : '',
      facts.finishedAt && facts.checksOpen ? `${facts.checksOpen} of ${facts.checksTotal} "did it work" checks are not ticked.` : ''
    ]);
    section(out, 'STEPS DONE', facts.done.map((s) => `${s.n}. ${s.title}`));
    section(out, 'STEPS SKIPPED AS NOT APPLYING', facts.skipped.map((s) => `${s.n}. ${s.title}`));
    section(out, 'STEPS STILL TO DO', facts.started && !facts.finishedAt ? facts.todo.map((s) => `${s.n}. ${s.title}`) : []);
    section(out, 'ESTABLISHED', lines(note.established));
    section(out, 'RULED OUT', lines(note.ruledOut));
    section(out, 'WHERE I AM STUCK', [
      facts.blocked ? `Stopped at step ${facts.blocked.n} (${facts.blocked.title}): ${facts.blocked.option}. None of the guide's pre-written help fitted.` : '',
      ...facts.stuckNotes.map((s) => `${s.n ? `Step ${s.n} (${s.title})` : 'A step'}${s.option ? ', ' + s.option.toLowerCase() : ''}: ${s.text}`)
    ]);
  } else {
    section(out, 'ESTABLISHED', lines(note.established));
    section(out, 'RULED OUT', lines(note.ruledOut));
  }

  section(out, 'TOOLS AND PARTS', [
    facts && facts.kind === 'job' && facts.missing.length ? 'I do NOT have: ' + facts.missing.join('; ') + '.' : '',
    ...lines(note.kit)
  ]);
  section(out, 'MY NOTES', note.lines.map((l) => `${day(l.at)}${l.stepLabel ? ', ' + l.stepLabel : ''}: ${l.text}`));
  if (note.photos.length) {
    section(out, 'PHOTOS', [`${note.photos.length} on my phone, not attached here.`,
      ...note.photos.filter((p) => p.caption).map((p) => `${p.stepLabel ? p.stepLabel + ': ' : ''}${p.caption}`)]);
  }
  section(out, 'ANSWERS I ALREADY HAVE', note.answers.map((a) => `${day(a.at)}: ${a.text.replace(/\s+/g, ' ').trim()}`));

  out.push('', 'MY QUESTION');
  out.push(note.question.trim() || 'What should I check or do next?');
  out.push('', 'Please give the cheapest and easiest checks first, say plainly if something needs a garage, and mark any torque, clearance, capacity or part number as a figure I must confirm in the workshop manual.');
  return out.join('\n');
}
