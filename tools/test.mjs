#!/usr/bin/env node
/*
  Tests for the parts of the guide that make decisions: the content checker,
  the word matching, the ranking of causes, the guided walkthrough and the stuck help.

  Run from the guide folder:   node tools/test.mjs
  Needs Node.js 18 or newer. No packages to install. Exit code 0 means all passed.
*/

import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validate, editDistance } from '../js/validate.js';
import { SCHEMAS } from '../js/schema.js';
import { buildKnowledgeBase, checkDiagram, diagramId } from '../js/kb.js';
import * as run from '../js/jobrun.js';
import * as stuck from '../js/stuck.js';
import { figureIds } from '../js/kb.js';
import { diagnosisFacts, jobFacts, buildSummary } from '../js/summary.js';
import * as slog from '../js/servicelog.js';
import * as backup from '../js/backup.js';
import * as custom from '../js/custom.js';
import { emptyNote, tidyNote, noteHasContent, noteId, fitInside } from '../js/userdata.js';
import { rank, emptySession, detectSymptoms, usableSymptoms, tokens, wordsMatch, phraseScore } from '../js/diagnose.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const results = [];
function test(name, work) {
  try { work(); results.push({ ok: true, name }); }
  catch (e) { results.push({ ok: false, name, detail: e.message }); }
}
function ok(condition, message) { if (!condition) throw new Error(message || 'expected true'); }
function equal(actual, expected, message) {
  const a = JSON.stringify(actual), b = JSON.stringify(expected);
  if (a !== b) throw new Error(`${message || 'not equal'}: got ${a}, expected ${b}`);
}

const read = (name) => JSON.parse(readFileSync(join(root, name), 'utf8'));
const index = read('content/index.json');
const readText = (name) => readFileSync(join(root, name), 'utf8');
const realFiles = () => index.files.map((name) => (/\.svg$/i.test(name) ? { name, text: readText(name) } : { name, data: read(name) }));
const { kb, problems } = buildKnowledgeBase(realFiles());
const clone = (value) => JSON.parse(JSON.stringify(value));
const session = (extra) => ({ ...emptySession(), ...extra });
const keys = (rows) => rows.map((r) => r.key);
const errorsFor = (files) => buildKnowledgeBase(files).problems.filter((p) => p.level === 'error');
const withFault = (change) => {
  const files = realFiles();
  const file = files.find((f) => f.name === 'content/faults/air-in-fuel.json');
  change(file.data);
  return { files, built: buildKnowledgeBase(files) };
};

/* ---------- the content checker ---------- */

test('real content loads with no errors', () => {
  equal(problems.filter((p) => p.level === 'error'), []);
  ok(kb.faults.size >= 2, 'at least two faults');
});

test('a misspelt field name is reported in plain words', () => {
  const fault = clone(read('content/faults/lift-pump.json'));
  fault.causes[0].comonness = fault.causes[0].commonness;
  delete fault.causes[0].commonness;
  const issues = validate(fault, SCHEMAS['fault/1']);
  ok(issues.length >= 1, 'should report a problem');
  ok(issues.some((i) => /commonness/.test(i)), 'should name the right field: ' + issues.join(' | '));
});

test('a wrong word in a fixed list is rejected', () => {
  const fault = clone(read('content/faults/lift-pump.json'));
  fault.causes[0].fieldFix = 'maybe';
  ok(validate(fault, SCHEMAS['fault/1']).length >= 1);
});

test('a fault without a safety warning is rejected', () => {
  const fault = clone(read('content/faults/lift-pump.json'));
  fault.safety = [];
  ok(validate(fault, SCHEMAS['fault/1']).length >= 1);
});

test('a cause needs a bush fix or "no safe bush option", not neither and not both', () => {
  const neither = clone(read('content/faults/lift-pump.json'));
  delete neither.causes[0].bush;
  ok(validate(neither, SCHEMAS['fault/1']).length >= 1, 'neither should fail');
  const both = clone(read('content/faults/lift-pump.json'));
  both.causes[0].noSafeBush = 'text';
  ok(validate(both, SCHEMAS['fault/1']).length >= 1, 'both should fail');
});

test('a broken fault file is left out and the others still load', () => {
  const { built } = withFault((fault) => { delete fault.title; });
  ok(!built.kb.faults.has('air-in-fuel'), 'broken fault must be left out');
  ok(built.kb.faults.has('lift-pump'), 'other fault must still load');
  ok(built.problems.some((p) => p.level === 'error' && p.file.endsWith('air-in-fuel.json')));
});

test('a file that is not valid JSON is reported and the rest still load', () => {
  const files = realFiles();
  files.find((f) => f.name.endsWith('lift-pump.json')).data = undefined;
  files.find((f) => f.name.endsWith('lift-pump.json')).error = 'this is not valid JSON';
  const built = buildKnowledgeBase(files);
  ok(built.kb.faults.has('air-in-fuel'));
  ok(!built.kb.faults.has('lift-pump'));
});

test('an unknown symptom id is an error', () => {
  const { built } = withFault((fault) => { fault.causes[0].fits['no-such-symptom'] = 'often'; });
  ok(built.problems.some((p) => p.level === 'error' && /no-such-symptom/.test(p.message)));
});

test('an unknown tool or part id is an error', () => {
  const { built } = withFault((fault) => { fault.causes[0].quickTest.tools = ['sonic-screwdriver']; });
  ok(built.problems.some((p) => p.level === 'error' && /sonic-screwdriver/.test(p.message)));
});

test('an unknown [[figure]] is an error', () => {
  const { built } = withFault((fault) => { fault.causes[0].why += ' Tighten to [[made-up-torque]].'; });
  ok(built.problems.some((p) => p.level === 'error' && /made-up-torque/.test(p.message)));
});

test('a question that names a cause not in the file is an error', () => {
  const { built } = withFault((fault) => { fault.questions[0].yes['nobody'] = 'supports'; });
  ok(built.problems.some((p) => p.level === 'error' && /nobody/.test(p.message)));
});

test('a figure typed straight into the text is flagged', () => {
  const { built } = withFault((fault) => { fault.causes[0].why += ' Tighten to 25 Nm.'; });
  ok(built.problems.some((p) => /torque figure/.test(p.message)), 'torque');
  const second = withFault((fault) => { fault.causes[0].why += ' Use part ERR1234.'; });
  ok(second.built.problems.some((p) => /part number/.test(p.message)), 'part number');
});

test('names such as LT230 and DOT4 are not mistaken for part numbers', () => {
  const { built } = withFault((fault) => { fault.causes[0].why += ' The LT230 and DOT4 are fine.'; });
  ok(!built.problems.some((p) => /part number/.test(p.message)));
});

test('no content file holds a figure', () => {
  for (const value of kb.values.values()) equal(value.value, null, value.id);
});

test('every fault has a review status entry', () => {
  for (const fault of kb.faults.values()) ok(kb.status.has('fault/' + fault.id), fault.id);
});

/* ---------- word matching ---------- */

test('editDistance counts typing slips', () => {
  equal(editDistance('engine', 'engne'), 1);
  equal(editDistance('same', 'same'), 0);
});

test('words match through small typing slips, but short words must be exact', () => {
  ok(wordsMatch('engine', 'engne'));
  ok(wordsMatch('start', 'starting'));
  ok(!wordsMatch('hot', 'hit'));
  ok(!wordsMatch('oil', 'coil'));
});

test('negations are kept, so "wont start" is not "start"', () => {
  ok(tokens("it won't start").includes('no'));
  ok(tokens('it will not start').includes('no'));
  equal(phraseScore('wont start', tokens('it starts fine every time')), 0);
  ok(phraseScore('wont start', tokens('it will not start')) > 0);
});

test('typed text finds the right symptom chips', () => {
  const ids = (text) => detectSymptoms(kb, text).map((d) => d.id);
  ok(ids('engne cuts out wile driving').includes('cuts-out'), 'typo');
  ok(ids("won't start in the morning, takes ages").includes('hard-start-cold'), 'cold start');
  ok(ids('looses power going up hills').includes('power-loss-top'), 'hills');
  ok(ids('the oil level is going up').includes('oil-level-rising'), 'oil level');
});

test('"starts then dies" is not also counted as "cuts out"', () => {
  const ids = detectSymptoms(kb, 'it starts then dies').map((d) => d.id);
  ok(ids.includes('starts-then-dies'));
  ok(!ids.includes('cuts-out'), 'should drop the shorter match');
});

test('unrelated text finds nothing', () => {
  equal(detectSymptoms(kb, 'we had a lovely lunch by the river'), []);
  equal(rank(kb, session({ text: 'we had a lovely lunch by the river' })).causes, []);
});

/* ---------- ranking ---------- */

test('no symptoms gives no causes', () => {
  equal(rank(kb, session({})).causes, []);
});

test('"cranks but will not start" lists the fuel causes, cheapest check first', () => {
  const result = rank(kb, session({ symptoms: ['cranks-no-start'] }));
  ok(keys(result.causes).includes('injection-pump/solenoid-no-supply'));
  ok(keys(result.causes).includes('air-in-fuel/main-tank-empty'));
  const likely = result.causes.filter((r) => r.band === 'likely');
  for (let i = 1; i < likely.length; i += 1) {
    ok(likely[i - 1].cause.quickTest.difficulty <= likely[i].cause.quickTest.difficulty, 'easiest first inside the band');
  }
  ok(result.question, 'should ask a follow-up question');
});

test('"most likely first" puts the highest score on top', () => {
  const result = rank(kb, session({ symptoms: ['cranks-no-start'], sort: 'likely' }));
  for (let i = 1; i < result.causes.length; i += 1) ok(result.causes[i - 1].score >= result.causes[i].score);
});

test('an answer can rule a cause out, and it moves to the ruled-out list', () => {
  const result = rank(kb, session({ symptoms: ['cranks-no-start'], answers: { 'cranks-normal-speed': 'yes' } }));
  ok(!keys(result.causes).includes('starter-charging/battery-low'));
  ok(keys(result.ruledOut).includes('starter-charging/battery-low'));
});

test('an answer can confirm a cause, and it goes to the top', () => {
  const result = rank(kb, session({ symptoms: ['cranks-no-start'], answers: { 'power-at-solenoid': 'no' } }));
  equal(result.causes[0].key, 'injection-pump/solenoid-no-supply');
  equal(result.causes[0].band, 'confirmed');
});

test('answers re-rank: black smoke moves the boost hose above the lift pump', () => {
  const before = rank(kb, session({ symptoms: ['power-loss-top'], sort: 'likely' }));
  const after = rank(kb, session({ symptoms: ['power-loss-top'], sort: 'likely', answers: { 'black-smoke-with-power-loss': 'yes' } }));
  const pos = (result, key) => keys(result.causes).indexOf(key);
  ok(pos(before, 'lift-pump/pump-worn') < pos(before, 'turbo-boost/boost-hose'), 'before');
  ok(pos(after, 'turbo-boost/boost-hose') < pos(after, 'lift-pump/pump-worn'), 'after');
});

test('"not sure" changes nothing and the question is not asked again', () => {
  const base = rank(kb, session({ symptoms: ['cranks-no-start'] }));
  const skipped = rank(kb, session({ symptoms: ['cranks-no-start'], answers: { [base.question.id]: 'skip' } }));
  equal(keys(skipped.causes), keys(base.causes));
  ok(!skipped.question || skipped.question.id !== base.question.id);
});

test('a quick-test result re-ranks: pass rules out, fail confirms', () => {
  const key = 'air-in-fuel/main-tank-empty';
  const passed = rank(kb, session({ symptoms: ['cranks-no-start'], tests: { [key]: 'pass' } }));
  ok(keys(passed.ruledOut).includes(key));
  const failed = rank(kb, session({ symptoms: ['cranks-no-start'], tests: { [key]: 'fail' } }));
  equal(failed.causes[0].key, key);
  equal(failed.causes[0].band, 'confirmed');
});

test('a confirming finding beats an earlier rule-out, and the conflict is flagged', () => {
  const key = 'starter-charging/battery-low';
  const result = rank(kb, session({ symptoms: ['cranks-no-start'], answers: { 'cranks-normal-speed': 'yes' }, tests: { [key]: 'fail' } }));
  const row = result.causes.find((r) => r.key === key);
  ok(row && row.confirmed && row.conflict);
});

test('a question shared by two faults is asked once', () => {
  let s = session({ symptoms: ['power-loss-top', 'cranks-no-start'] });
  const asked = [];
  for (let i = 0; i < 40; i += 1) {
    const result = rank(kb, s);
    if (!result.question) break;
    asked.push(result.question.id);
    s = { ...s, answers: { ...s.answers, [result.question.id]: 'skip' } };
  }
  equal(asked.length, new Set(asked).size, 'no question asked twice');
  ok(asked.includes('primer-flow'));
});

test('a cause that only points at another fault is dropped when that fault is listed', () => {
  const result = rank(kb, session({ symptoms: ['power-loss-top'] }));
  ok(keys(result.causes).includes('lift-pump/pump-worn'));
  ok(!keys(result.causes).includes('air-in-fuel/lift-pump-weak'), 'duplicate pointer should be dropped');
});

test('a dangerous symptom raises a stop warning', () => {
  const result = rank(kb, session({ symptoms: ['oil-level-rising'] }));
  ok(result.stops.length >= 1);
});

test('describing a cause in words finds it without any chip', () => {
  const result = rank(kb, session({ text: 'I think the stop solenoid is not clicking' }));
  ok(keys(result.causes).includes('injection-pump/solenoid-failed'));
});

test('"will not fire after changing the fuel filter" is understood', () => {
  const text = 'cranks but will not fire after changing the fuel filter';
  ok(detectSymptoms(kb, text).some((s) => s.id === 'cranks-no-start'), 'cranks-no-start not detected');
  const found = detectSymptoms(kb, text).map((s) => s.id);
  ok(!found.includes('no-crank'), 'must not read as "wont crank"');
  ok(!found.includes('charge-light'), 'must not read "changing" as "charging"');
  const out = rank(kb, session({ text, sort: 'likely' }));
  const top = Math.max(...out.causes.map((c) => c.score));
  const leak = out.causes.find((c) => c.key === 'air-in-fuel/suction-air-leak');
  ok(leak && leak.score === top, 'air leak should score highest');
});

test('a "not" only counts just before its word', () => {
  ok(phraseScore('wont crank', tokens('it wont crank at all')) > 0);
  ok(phraseScore('wont crank', tokens('engine will not even crank')) > 0);
  equal(phraseScore('wont crank', tokens('cranks fine but will not fire')), 0);
});

test('one swapped letter in a short word is a different word', () => {
  ok(!wordsMatch('chang', 'charg'));
  ok(wordsMatch('engne', 'engine'));
  ok(wordsMatch('cluthc', 'clutch'));
});

test('"starts then dies" is not read as "starter dead"', () => {
  ok(!wordsMatch('start', 'starter'));
  const found = detectSymptoms(kb, 'starts then dies after a few seconds').map((s) => s.id);
  equal(found, ['starts-then-dies']);
});

test('everyday descriptions find the right chip', () => {
  const ids = (text) => detectSymptoms(kb, text).map((s) => s.id);
  ok(ids('cuts out when driving then restarts after priming').includes('cuts-out'));
  equal(ids('no power above 3000 revs'), ['power-loss-top']);
  ok(ids('smell of diesel and bubbles in the filter').includes('bubbles-in-fuel'));
  equal(ids('it wont crank, just a click'), ['no-crank']);
});

test('ranking is repeatable', () => {
  const a = rank(kb, session({ symptoms: ['cuts-out', 'surging'] }));
  const b = rank(kb, session({ symptoms: ['cuts-out', 'surging'] }));
  equal(keys(a.causes), keys(b.causes));
});

/* ---------- jobs: the content checker ---------- */

const JOB_FILE = 'content/jobs/fuel-filter-bleed.json';
const withJob = (change) => {
  const files = realFiles();
  const file = files.find((f) => f.name === JOB_FILE);
  change(file.data);
  return { files, built: buildKnowledgeBase(files) };
};
const jobErrors = (change) => withJob(change).built.problems.filter((p) => p.level === 'error' && p.file === JOB_FILE).map((p) => p.message);

test('the fuel filter job and its drawings load', () => {
  ok(kb.jobs.has('fuel-filter-bleed'), 'job loaded');
  ok(kb.diagrams.has('fuel-filter') && kb.diagrams.has('lift-pump'), 'drawings loaded');
  equal(kb.files.used, kb.files.listed, 'every listed file is used');
});

test('every job has a review status entry, and none is marked reviewed by the build', () => {
  for (const job of kb.jobs.values()) {
    const entry = kb.status.get('job/' + job.id);
    ok(entry, 'no status entry for ' + job.id);
    equal(entry.status, 'general knowledge - needs my review');
  }
});

test('a job without safety warnings is rejected', () => {
  ok(jobErrors((job) => { job.safety = []; }).length > 0);
  ok(jobErrors((job) => { delete job.safety; }).some((m) => /safety/.test(m)));
});

test('a job needs a bush alternative or "no safe bush option", not neither and not both', () => {
  ok(jobErrors((job) => { delete job.bush; }).length > 0, 'neither');
  ok(jobErrors((job) => { job.noSafeBush = 'None.'; }).length > 0, 'both');
  equal(jobErrors((job) => { delete job.bush; job.noSafeBush = 'None.'; }), []);
});

test('a step must say what to do, what you should see and what a mistake looks like', () => {
  for (const field of ['do', 'expect', 'mistake']) {
    ok(jobErrors((job) => { delete job.steps[0][field]; }).some((m) => m.includes(field)), field);
  }
});

test('two steps with the same id are an error', () => {
  ok(jobErrors((job) => { job.steps[1].id = job.steps[0].id; }).some((m) => /twice/.test(m)));
});

test('a step that needs a tool the job does not list is an error', () => {
  ok(jobErrors((job) => { job.steps[0].needs = ['hammer']; }).some((m) => /hammer/.test(m)));
  ok(jobErrors((job) => { job.tools.push('no-such-tool'); }).some((m) => /no-such-tool/.test(m)));
});

test('a step that points at a drawing that is not loaded is an error', () => {
  ok(jobErrors((job) => { job.steps[1].diagram.id = 'no-such-drawing'; }).some((m) => /no-such-drawing/.test(m)));
});

test('a drawing key with the wrong number of labels is flagged', () => {
  const { built } = withJob((job) => { job.steps[1].diagram.labels.pop(); });
  ok(built.problems.some((p) => p.level === 'warning' && p.file === JOB_FILE && /label/.test(p.message)));
});

test('a figure typed straight into a job step is flagged', () => {
  const { built } = withJob((job) => { job.steps[0].do.push('Tighten to 25 Nm.'); });
  ok(built.problems.some((p) => p.level === 'warning' && /25 Nm/.test(p.message)));
});

test('a broken job file is left out, and faults that link to it still load', () => {
  const { built } = withJob((job) => { delete job.steps; });
  ok(!built.kb.jobs.has('fuel-filter-bleed'), 'job left out');
  ok(built.kb.faults.size === kb.faults.size, 'faults still loaded');
  ok(built.problems.some((p) => p.level === 'warning' && /not written yet/.test(p.message)), 'link reported as a note');
});

test('no job step text contains a stored figure', () => {
  const notes = problems.filter((p) => p.level === 'warning' && p.file === JOB_FILE && /Put it in content\/values.json/.test(p.message));
  equal(notes.map((p) => p.message), []);
});

/* ---------- drawings ---------- */

test('a drawing must be an svg with a viewBox', () => {
  ok(checkDiagram('<p>hello</p>').error);
  ok(checkDiagram('<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0"/></svg>').error, 'no viewBox');
  ok(!checkDiagram('<?xml version="1.0"?><!-- note --><svg viewBox="0 0 10 10"><path d="M0 0"/></svg>').error);
});

test('a drawing may not carry scripts, styles, photos or links out', () => {
  const wrap = (inner) => `<svg viewBox="0 0 10 10">${inner}</svg>`;
  for (const bad of ['<script>alert(1)</script>', '<style>path{}</style>', '<image href="x.png"/>', '<foreignObject></foreignObject>',
    '<path onclick="x()" d="M0 0"/>', '<a href="https://example.com"><path d="M0 0"/></a>', '<a href="javascript:x()"></a>']) {
    ok(checkDiagram(wrap(bad)).error, 'should be refused: ' + bad);
  }
});

test('the numbered pins in a drawing are counted', () => {
  const drawing = checkDiagram('<svg viewBox="0 0 10 10"><g data-pin="2"/><g data-pin="1"/><g data-pin="2"/></svg>');
  equal(drawing.pins, [1, 2]);
  equal(diagramId('content/diagrams/fuel-filter.svg'), 'fuel-filter');
  equal(kb.diagrams.get('fuel-filter').pins, [1, 2, 3, 4, 5, 6]);
});

test('a broken drawing is reported, and the step that uses it takes the job out', () => {
  const files = realFiles();
  files.find((f) => f.name === 'content/diagrams/lift-pump.svg').text = '<svg viewBox="0 0 1 1"><script>1</script></svg>';
  const built = buildKnowledgeBase(files);
  ok(built.problems.some((p) => p.level === 'error' && p.file === 'content/diagrams/lift-pump.svg'));
  ok(!built.kb.jobs.has('fuel-filter-bleed'));
  ok(built.kb.faults.size === kb.faults.size);
});

/* ---------- jobs: the walkthrough ---------- */

const job = kb.jobs.get('fuel-filter-bleed');
const last = job.steps.length - 1;

test('a new job is not started, with nothing ticked', () => {
  const p = run.normalise(job, null);
  equal([p.startedAt, p.finishedAt, p.at, p.safetyRead], [null, null, 0, false]);
  equal(run.counts(job, p), { total: job.steps.length, done: 0, skipped: 0, handled: 0, left: job.steps.length, percent: 0 });
  equal(run.inProgress(p), false);
  equal(run.statusLine(job, p), 'Not started');
});

test('ticking a step counts it, and Next goes to the following step', () => {
  const p = run.normalise(job, null);
  run.start(job, p, 1000);
  run.tick(job, p, 0, 2000);
  equal(run.stepState(job, p, 0), 'done');
  equal(run.counts(job, p).done, 1);
  equal(run.nextTarget(job, 0), 1);
  equal(run.firstOpen(job, p), 1);
  equal([p.startedAt, p.updatedAt], [1000, 2000]);
  ok(run.inProgress(p));
});

test('after the last step, Next goes to the finish check', () => {
  equal(run.nextTarget(job, last), 'finish');
});

test('a step is ticked or skipped, never both, and can be unticked', () => {
  const p = run.normalise(job, null);
  run.skip(job, p, 3);
  equal(run.stepState(job, p, 3), 'skipped');
  run.tick(job, p, 3);
  equal(run.stepState(job, p, 3), 'done');
  equal(run.counts(job, p), { ...run.counts(job, p), done: 1, skipped: 0 });
  run.skip(job, p, 3);
  equal([run.counts(job, p).done, run.counts(job, p).skipped], [0, 1]);
  run.untick(job, p, 3);
  equal(run.stepState(job, p, 3), 'todo');
});

test('the place is remembered, and saved progress survives a round trip', () => {
  const p = run.normalise(job, null);
  run.start(job, p);
  run.tick(job, p, 0);
  run.tick(job, p, 1);
  run.visit(job, p, 2);
  const back = run.normalise(job, JSON.parse(JSON.stringify(p)));
  equal(back.at, 2);
  equal(run.counts(job, back).done, 2);
  ok(/^Step 3 of/.test(run.statusLine(job, back)));
});

test('progress saved for an older version of the job is made safe', () => {
  const saved = { at: 99, done: { 'make-safe': 1, 'step-that-was-deleted': 1 }, skipped: { 'make-safe': 1 }, worked: { 0: true, 42: true }, stuck: 'nonsense', have: null };
  const p = run.normalise(job, saved);
  equal(p.at, last);
  equal(Object.keys(p.done), ['make-safe']);
  equal(p.skipped, {});
  equal(p.worked, { 0: true });
  equal(p.stuck, []);
  equal(p.have, {});
  equal(run.normalise(job, 'rubbish').at, 0);
});

test('a job is finished only when you say so, and unticking a step reopens it', () => {
  const p = run.normalise(job, null);
  run.start(job, p);
  job.steps.forEach((_, i) => run.tick(job, p, i));
  ok(run.allHandled(job, p));
  ok(run.inProgress(p), 'still in progress until Finish');
  equal(run.statusLine(job, p), 'All steps ticked. Check that it worked');
  job.worked.checks.forEach((_, i) => run.setWorked(job, p, i, true));
  equal(run.workedCount(job, p), job.worked.checks.length);
  run.finish(job, p, 5000);
  equal(p.finishedAt, 5000);
  equal(run.inProgress(p), false);
  run.untick(job, p, 2);
  equal(p.finishedAt, null);
});

test('what you have starts from the carried list and your answer for the job wins', () => {
  const carried = { 'spanner-set': true, 'fuel-filter': true, 'socket-set': false };
  const carriedOf = (id) => carried[id];
  const nameOf = (id) => id;
  const p = run.normalise(job, null);
  const find = (key) => run.needs(job, p, carriedOf, nameOf).find((row) => row.key === key);
  equal([find('spanner-set').have, find('spanner-set').from], [true, 'list']);
  equal(find('socket-set').have, false);
  equal(find('also:0').have, null, 'not on the list, so not answered yet');
  run.setHave(p, 'fuel-filter', false);
  run.setHave(p, 'also:0', true);
  equal([find('fuel-filter').have, find('fuel-filter').from], [false, 'you']);
  equal(find('also:0').have, true);
  run.setHave(p, 'also:0', null);
  equal(find('also:0').have, null);
});

test('a step warns about the things it needs that you do not have', () => {
  const p = run.normalise(job, null);
  const carriedOf = () => true;
  const nameOf = (id) => id;
  const step = job.steps.find((s) => (s.needs || []).includes('fuel-filter'));
  equal(run.stepMissing(job, p, step, carriedOf, nameOf), []);
  run.setHave(p, 'fuel-filter', false);
  equal(run.stepMissing(job, p, step, carriedOf, nameOf).map((row) => row.id), ['fuel-filter']);
});

test('stuck notes are kept with the step, and empty notes are ignored', () => {
  const p = run.normalise(job, null);
  run.addStuckNote(job, p, 5, '   ', 10);
  equal(p.stuck, []);
  run.addStuckNote(job, p, 5, '  filter will not unscrew ', 20);
  equal(p.stuck, [{ step: job.steps[5].id, option: '', text: 'filter will not unscrew', at: 20 }]);
  run.addStuckNote(job, p, 5, 'no strap wrench', 30, 'missing-tool');
  equal(p.stuck[1].option, 'missing-tool');
  run.removeStuckNote(p, 30);
  run.removeStuckNote(p, 20);
  equal(p.stuck, []);
});

test('every step of every job has the three things a step must say', () => {
  for (const j of kb.jobs.values()) {
    for (const step of j.steps) ok(step.do.length && step.expect && step.mistake, j.id + ' / ' + step.id);
    ok(j.safety.length && j.worked.checks.length && j.garage, j.id);
  }
});

/* ---------- stage 4: stuck help and explanation layers ---------- */

const STEP = 5; // "Unscrew the old filter"
const branch = (extra) => ({ kind: 'method', title: 'A test branch', steps: ['Do it.'], ...extra });
const stuckErrors = (extra) => jobErrors((j) => { j.steps[STEP].stuck.unexpected.push(branch(extra)); });

test('every step and every quick test must have explain layers and stuck help', () => {
  ok(jobErrors((j) => { delete j.steps[0].explain; }).some((m) => m.includes('"explain"')));
  ok(jobErrors((j) => { delete j.steps[0].stuck; }).some((m) => m.includes('"stuck"')));
  ok(jobErrors((j) => { delete j.steps[0].stuck.ifStop; }).some((m) => m.includes('"ifStop"')));
  const { built } = withFault((f) => { delete f.causes[0].explain; });
  ok(built.problems.some((p) => p.level === 'error' && p.message.includes('"explain"')));
});

test('"break this down" needs at least two lines, and "simpler" at least one', () => {
  ok(jobErrors((j) => { j.steps[0].explain.breakdown = ['Only one.']; }).length > 0);
  ok(jobErrors((j) => { j.steps[0].explain.simpler = []; }).length > 0);
});

test('a bush branch must state its limits, and a stop branch must say why', () => {
  ok(stuckErrors({ kind: 'bush' }).some((m) => /limits/.test(m)), 'bush without limits');
  ok(stuckErrors({ kind: 'stop' }).some((m) => /unsafe/.test(m)), 'stop without unsafe');
  equal(stuckErrors({ kind: 'bush', limits: 'Temporary.' }), []);
  equal(stuckErrors({ kind: 'stop', unsafe: 'It can catch fire.' }), []);
});

test('a branch cannot name a tool that is not on the list, or a link that goes nowhere', () => {
  ok(stuckErrors({ needs: ['no-such-tool'] }).length > 0, 'unknown needs');
  ok(stuckErrors({ for: 'no-such-tool' }).length > 0, 'unknown for');
  ok(stuckErrors({ for: 'hammer', needs: ['hammer'] }).length > 0, 'needs the thing it replaces');
  ok(stuckErrors({ kind: 'check', see: { job: 'fuel-filter-bleed', step: 'no-such-step' } }).length > 0, 'bad step link');
  ok(stuckErrors({ kind: 'check', see: { fault: 'air-in-fuel', cause: 'no-such-cause' } }).length > 0, 'bad cause link');
  equal(stuckErrors({ kind: 'check', see: { fault: 'air-in-fuel', cause: 'filter-blocked' } }), []);
});

test('two branches in one list cannot share a title, and a figure in a branch is flagged', () => {
  ok(jobErrors((j) => { const list = j.steps[STEP].stuck.unexpected; list.push(clone(list[0])); }).length > 0);
  const { built } = withJob((j) => { j.steps[STEP].stuck.unexpected.push(branch({ steps: ['Tighten to 25 Nm.'] })); });
  ok(built.problems.some((p) => /torque figure/.test(p.message)));
});

test('the general stuck file covers all five problems, and the glossary loads', () => {
  ok(kb.stuckGeneral && kb.stuckGeneral.cannotHelp, 'general stuck file');
  for (const option of ['missing-tool', 'seized', 'no-part', 'unexpected', 'damage']) ok(kb.stuckGeneral.general[option].length > 0, option);
  ok(kb.glossary.size >= 60, 'glossary has ' + kb.glossary.size + ' terms');
  for (const term of kb.glossary.values()) for (const id of term.see || []) ok(kb.glossary.has(id), term.id + ' -> ' + id);
});

test('every tool and part of a job has a written stand-in', () => {
  for (const j of kb.jobs.values()) {
    const covered = new Set();
    const collect = (s) => { for (const o of stuck.OPTIONS) for (const b of (s && s[o.id]) || []) if (b.for) covered.add(b.for); };
    collect(j.stuck);
    for (const step of j.steps) collect(step.stuck);
    for (const id of [...j.tools, ...j.parts, ...j.consumables]) ok(covered.has(id), j.id + ' has no stand-in for ' + id);
  }
});

const own = {
  'missing-tool': [
    branch({ kind: 'substitute', title: 'own-plain' }),
    branch({ kind: 'substitute', title: 'own-needs-hammer', needs: ['hammer'] }),
    branch({ kind: 'stop', title: 'own-stop', unsafe: 'x' })
  ]
};
const shared = { 'missing-tool': [branch({ kind: 'substitute', title: 'job-for-spanner', for: 'spanner-set' })] };
const general = {
  'missing-tool': [
    branch({ title: 'general-plain' }),
    branch({ title: 'general-heat', notFor: ['fuel'] }),
    branch({ title: 'own-plain', steps: ['The general one with the same title.'] })
  ]
};
const rows = (system = 'engine') => stuck.gather({ option: 'missing-tool', own, shared, general, system });
const titles = (list) => list.map((item) => item.branch.title);

test('stuck branches come from the step first, then the job, then the general file', () => {
  equal(titles(rows()), ['own-plain', 'own-needs-hammer', 'own-stop', 'job-for-spanner', 'general-plain', 'general-heat']);
  equal(rows().map((r) => r.source), ['step', 'step', 'step', 'job', 'general', 'general']);
});

test('a general branch marked "notFor" a system is left out for that system', () => {
  ok(!titles(rows('fuel')).includes('general-heat'));
  ok(titles(rows('engine')).includes('general-heat'));
});

test('a branch that needs something you said you do not have is hidden', () => {
  const { shown, hidden } = stuck.arrange(rows(), (id) => (id === 'hammer' ? false : null));
  equal(titles(hidden), ['own-needs-hammer']);
  equal(hidden[0].missing, ['hammer']);
  ok(!titles(shown).includes('own-needs-hammer'));
});

test('a stand-in for something you lack comes first, and "stop" comes last', () => {
  const { shown } = stuck.arrange(rows(), (id) => (id === 'spanner-set' ? false : null));
  equal(titles(shown)[0], 'job-for-spanner');
  equal(titles(shown)[shown.length - 1], 'own-stop');
});

test('a job-wide stand-in for something you do have is put to one side', () => {
  const { shown, aside } = stuck.arrange(rows(), (id) => (id === 'spanner-set' ? true : null));
  equal(titles(aside), ['job-for-spanner']);
  ok(!titles(shown).includes('job-for-spanner'));
});

test('branches marked "no good" drop down, and when none is left the guide says so', () => {
  const has = () => null;
  let tried = { [stuck.branchKey('missing-tool', own['missing-tool'][0])]: 'failed' };
  let { shown } = stuck.arrange(rows(), has, tried);
  ok(!stuck.nothingLeft(shown));
  ok(shown.findIndex((i) => i.failed) > shown.findIndex((i) => i.branch.title === 'general-plain'));
  tried = Object.fromEntries(rows().map((r) => [r.key, 'failed']));
  ({ shown } = stuck.arrange(rows(), has, tried));
  ok(stuck.nothingLeft(shown), 'all tried');
  ok(stuck.nothingLeft([]), 'no branches at all');
});

test('the menu counts usable ways forward and hidden ones', () => {
  const c = stuck.countFor({ option: 'missing-tool', own, shared, general, system: 'engine', has: (id) => (id === 'hammer' ? false : null) });
  equal(c, { usable: 4, hidden: 1 });
});

test('"Explain simpler" steps down one level per tap and then stops', () => {
  const explain = { simpler: ['one', 'two'], breakdown: ['a', 'b'], why: 'w' };
  equal(stuck.simplerState(explain, 0).button, 'Explain simpler');
  equal([stuck.simplerState(explain, 1).text, stuck.simplerState(explain, 1).more], ['one', true]);
  equal([stuck.simplerState(explain, 2).text, stuck.simplerState(explain, 2).more], ['two', false]);
  equal(stuck.simplerState(explain, 9).level, 2);
});

test('glossary words are found in a step, whole words only', () => {
  const found = stuck.termsIn(kb.glossary, ['Loosen the bleed screw, then work the lift pump.', 'Unions and sumps.']).map((t) => t.id);
  equal(found[0], 'bleed-screw');
  ok(found.includes('lift-pump'), 'lift pump');
  ok(found.includes('union') && found.includes('sump'), 'plurals');
  equal(stuck.termsIn(kb.glossary, ['A bleeder of a job.']).map((t) => t.id), []);
});

test('glossary search matches names first, then meanings, and every word typed', () => {
  equal(stuck.searchGlossary(kb.glossary, 'banjo').map((t) => t.id)[0], 'banjo');
  equal(stuck.searchGlossary(kb.glossary, 'zzzz'), []);
  ok(stuck.searchGlossary(kb.glossary, 'tickover').some((t) => t.id === 'idle'), 'other names');
  equal(stuck.searchGlossary(kb.glossary, '').length, kb.glossary.size);
});

test('"no good" marks are saved with the step and can be taken back', () => {
  const p = run.normalise(job, null);
  run.setTried(job, p, STEP, 'missing-tool|x', true);
  equal(run.triedOn(job, p, STEP), { 'missing-tool|x': 'failed' });
  equal(run.triedOn(job, p, 0), {});
  run.setTried(job, p, STEP, 'missing-tool|x', false);
  equal(run.triedOn(job, p, STEP), {});
});

test('a job can be marked as stopped at a step, and ticking the step clears it', () => {
  const p = run.normalise(job, null);
  run.start(job, p, 1);
  run.block(job, p, STEP, 'seized', 5);
  equal(run.blockedIndex(job, p), STEP);
  ok(run.statusLine(job, p).includes('Stopped at step ' + (STEP + 1)));
  const back = run.normalise(job, clone(p));
  equal(back.blocked, { step: job.steps[STEP].id, option: 'seized', at: 5 });
  run.tick(job, back, STEP);
  equal(run.blockedIndex(job, back), -1);
  run.block(job, p, STEP, 'seized');
  run.unblock(p);
  equal(p.blocked, null);
});

test('saved stuck state for a step that no longer exists is dropped', () => {
  const p = run.normalise(job, { job: job.id, tried: { 'gone-step': { a: 'failed' }, [job.steps[0].id]: { b: 'failed' } }, blocked: { step: 'gone-step', option: 'seized', at: 1 } });
  equal(Object.keys(p.tried), [job.steps[0].id]);
  equal(p.blocked, null);
});

/* ---------- stage 5: first batch of content ---------- */

const likely = (extra) => rank(kb, session({ sort: 'likely', ...extra }));
const top = (extra) => likely(extra).causes[0].key;

test('the first batch is loaded: faults 1 to 5 and jobs 1 to 3', () => {
  for (const id of ['head-gasket', 'cracked-head', 'timing-drive', 'air-in-fuel', 'lift-pump']) ok(kb.faults.has(id), 'fault ' + id);
  for (const id of ['engine-oil', 'fuel-filter-bleed', 'front-wheel-bearing']) ok(kb.jobs.has(id), 'job ' + id);
  const faultNumbers = [...kb.faults.values()].map((f) => f.number);
  const jobNumbers = [...kb.jobs.values()].map((j) => j.number);
  for (const n of [1, 2, 3, 4, 5]) ok(faultNumbers.includes(n), 'fault number ' + n);
  for (const n of [1, 2, 3]) ok(jobNumbers.includes(n), 'job number ' + n);
  equal(new Set(faultNumbers).size, faultNumbers.length, 'fault numbers repeat');
  equal(new Set(jobNumbers).size, jobNumbers.length, 'job numbers repeat');
});

test('every fault and job in the batch is marked as needing review', () => {
  const status = read('content/status.json');
  const ids = [...[...kb.faults.keys()].map((id) => 'fault/' + id), ...[...kb.jobs.keys()].map((id) => 'job/' + id)];
  for (const id of ids) {
    const row = status.entries.find((e) => e.id === id);
    ok(row, 'no status entry for ' + id);
    equal(row.status, 'general knowledge - needs my review', id);
  }
});

test('every figure used by the content is listed and still empty', () => {
  const values = read('content/values.json');
  ok(values.values.length >= 40, 'figures listed');
  for (const v of values.values) equal(v.value, null, v.id);
});

test('chuffing puts a gasket blown to a pushrod tube first', () => {
  equal(top({ symptoms: ['chuffing'] }), 'head-gasket/blown-to-pushrod-tube');
  equal(top({ symptoms: ['chuffing'], answers: { 'filler-puffs': 'yes' } }), 'head-gasket/blown-to-pushrod-tube');
});

test('soot at an injector moves the chuff away from the gasket', () => {
  equal(top({ symptoms: ['chuffing'], answers: { 'soot-at-injector': 'yes', 'filler-puffs': 'no' } }), 'head-gasket/chuff-not-gasket');
});

test('hard hoses point at gas in the coolant, and a repeat failure points at the head', () => {
  const first = likely({ symptoms: ['hoses-hard', 'coolant-loss'] }).causes.slice(0, 2).map((c) => c.key).sort();
  equal(first, ['cracked-head/crack-gas-to-coolant', 'head-gasket/gas-into-coolant']);
  const again = top({ symptoms: ['hoses-hard', 'coolant-loss'], answers: { 'overheated-recently': 'yes', 'gasket-already-changed': 'yes' } });
  ok(again.startsWith('cracked-head/'), 'got ' + again);
});

test('a front-of-engine noise that stops with the belt off is not the timing gears', () => {
  const quiet = likely({ symptoms: ['timing-noise', 'front-rumble'], answers: { 'noise-gone-belt-off': 'yes' } });
  ok(quiet.causes[0].key.startsWith('aux-belt/'), 'the auxiliary belt fault leads: ' + quiet.causes[0].key);
  ok(!quiet.causes.some((c) => c.key === 'timing-drive/noise-is-auxiliary'), 'the pointer is dropped once the belt fault is listed');
  ok(quiet.ruledOut.some((c) => c.key === 'timing-drive/gear-drive-worn'), 'the gears are ruled out');
  equal(top({ symptoms: ['timing-noise', 'front-rumble'], answers: { 'noise-gone-belt-off': 'no', 'pulley-wobble': 'yes' } }), 'timing-drive/crank-pulley-loose');
});

test('the timing belt entry never ranks above the gear entries on this vehicle', () => {
  for (const symptoms of [['timing-noise'], ['cuts-out', 'cranks-no-start'], ['oil-leak-timing']]) {
    const rows = likely({ symptoms }).causes.map((c) => c.key);
    const at = rows.indexOf('timing-drive/belt-reference');
    if (at === -1) continue;
    const gear = rows.findIndex((k) => k.startsWith('timing-drive/') && k !== 'timing-drive/belt-reference');
    ok(gear !== -1 && gear < at, symptoms.join('+') + ': ' + rows.join(', '));
  }
});

test('the timing failure warning only shows once a sudden stop is reported', () => {
  const plain = rank(kb, session({ symptoms: ['cranks-no-start'] }));
  ok(!plain.stops.some((s) => /Timing drive/.test(s.title)), 'warning shown too early');
  const sudden = rank(kb, session({ symptoms: ['cranks-no-start', 'cuts-out'], answers: { 'stopped-suddenly': 'yes' } }));
  ok(sudden.stops.some((s) => /Timing drive/.test(s.title)), 'warning missing');
});

test('one follow-up answer on its own does not mark a head or gasket cause as confirmed by guesswork', () => {
  const row = (r, key) => r.causes.find((c) => c.key === key);
  const a = likely({ symptoms: ['chuffing'], answers: { 'filler-puffs': 'yes' } });
  equal(row(a, 'head-gasket/blown-to-pushrod-tube').band, 'likely');
  const b = likely({ symptoms: ['hoses-hard'], answers: { 'hose-hard-cold': 'yes' } });
  equal(row(b, 'head-gasket/gas-into-coolant').band, 'likely');
  const c = likely({ symptoms: ['hoses-hard'], answers: { 'gasket-already-changed': 'yes' } });
  ok(row(c, 'cracked-head/head-warped').band !== 'confirmed');
});

test('typed descriptions of the new faults find their symptom chips', () => {
  const found = (text) => detectSymptoms(kb, text).map((s) => s.id || s);
  ok(found('chuffing noise from back of engine and oil blowing out').includes('chuffing'));
  ok(found('top hose rock hard and coolant pushed out').includes('hoses-hard'));
  ok(found('whine from front of engine got louder').includes('timing-noise'));
  ok(found('mayonnaise under oil cap').includes('oil-coolant-mix'));
  ok(found('droning wheel that changes on corners').includes('wheel-rumble'));
});

test('every cause and every job gives a bush fix or says there is no safe one, never both', () => {
  const one = (x, where) => ok(Boolean(x.bush) !== Boolean(x.noSafeBush), where);
  for (const f of kb.faults.values()) for (const c of f.causes) one(c, f.id + ' / ' + c.id);
  for (const j of kb.jobs.values()) one(j, j.id);
});

test('every bush fix in the new content says what it achieves, how long it lasts, its risks and its limits', () => {
  const check = (b, where) => {
    if (!b) return;
    for (const field of ['achieves', 'lastsFor', 'risks', 'maxSpeed', 'maxDistance']) ok(b[field] && b[field].length, where + ': ' + field);
  };
  for (const id of ['head-gasket', 'cracked-head', 'timing-drive']) for (const c of kb.faults.get(id).causes) check(c.bush, id + ' / ' + c.id);
  for (const id of ['engine-oil', 'front-wheel-bearing']) check(kb.jobs.get(id).bush, id);
});

test('every step of the new jobs has all three explanation layers and stuck help', () => {
  for (const id of ['engine-oil', 'front-wheel-bearing']) {
    const j = kb.jobs.get(id);
    for (const step of j.steps) {
      ok(step.explain && step.explain.simpler && step.explain.simpler.length && step.explain.breakdown && step.explain.why, id + ' / ' + step.id + ': explain');
    }
    ok(Object.keys(j.stuck || {}).length >= 4, id + ': job stuck help');
  }
});

test('each drawing named by a step is loaded and has a pin for every label', () => {
  let seen = 0;
  for (const j of kb.jobs.values()) {
    for (const step of j.steps) {
      if (!step.diagram) continue;
      const drawing = kb.diagrams.get(step.diagram.id);
      ok(drawing, j.id + ' / ' + step.id + ': ' + step.diagram.id);
      equal(drawing.pins.length, (step.diagram.labels || []).length, j.id + ' / ' + step.id + ': pins and labels');
      seen += 1;
    }
  }
  ok(seen >= 8, 'steps with drawings: ' + seen);
  for (const id of ['oil-change', 'front-hub']) ok(kb.diagrams.has(id), id);
});

/* ---------- stage 6, clutch batch: fault 17 and jobs 8, 9 and 10 ---------- */

const CLUTCH = (cause) => 'clutch/' + cause;
const bandOf = (result, cause) => (result.causes.find((c) => c.key === CLUTCH(cause)) || {}).band;

test('the clutch batch is loaded: fault 17 and jobs 8, 9 and 10', () => {
  equal(kb.faults.get('clutch').number, 17);
  equal(kb.jobs.get('clutch-bleed').number, 8);
  equal(kb.jobs.get('clutch-slave').number, 9);
  equal(kb.jobs.get('clutch-master').number, 10);
  for (const id of ['clutch-hydraulics', 'clutch-pedal-box']) ok(kb.diagrams.has(id), id);
});

test('the clutch fault separates bleed, slave cylinder, master cylinder and mechanical causes, and links the three jobs', () => {
  const causes = new Map(kb.faults.get('clutch').causes.map((c) => [c.id, c]));
  equal(causes.get('low-fluid-air').job, 'clutch-bleed');
  equal(causes.get('slave-leak').job, 'clutch-slave');
  equal(causes.get('master-leak-external').job, 'clutch-master');
  equal(causes.get('master-internal').job, 'clutch-master');
  for (const id of ['fork-failed', 'release-bearing', 'clutch-worn-or-oiled']) ok(causes.get(id).workshop.garageOnly, id + ' is a garage job');
});

test('every clutch cause test says where to look for fluid, what the pedal feels like and what the slave push rod does', () => {
  for (const cause of kb.faults.get('clutch').causes) {
    const text = cause.quickTest.steps.map((s) => (typeof s === 'string' ? s : s.text)).join(' ');
    ok(/Where to look for fluid/.test(text), cause.id + ': where to look for fluid');
    ok(/Pedal feel/.test(text), cause.id + ': pedal feel');
    ok(/Slave push rod/.test(text), cause.id + ': slave push rod');
  }
});

test('fluid on the clutch pedal puts the master cylinder first', () => {
  equal(top({ symptoms: ['clutch-fluid-pedal'] }), CLUTCH('master-leak-external'));
  equal(top({ symptoms: ['clutch-fluid-pedal', 'clutch-fluid-low', 'clutch-pedal-soft'] }), CLUTCH('master-leak-external'));
});

test('fluid at the bell housing puts the slave cylinder first, and seeing it confirms it', () => {
  equal(top({ symptoms: ['clutch-fluid-bell'] }), CLUTCH('slave-leak'));
  const r = likely({ symptoms: ['clutch-pedal-floor'], answers: { 'fluid-at-bell': 'yes' } });
  equal(r.causes[0].key, CLUTCH('slave-leak'));
  ok(r.causes[0].confirmed, 'confirmed');
});

test('a soft pedal puts low fluid or air first', () => {
  equal(top({ symptoms: ['clutch-pedal-soft'] }), CLUTCH('low-fluid-air'));
});

test('a full reservoir with a pedal that sinks when held points to the master cylinder seals', () => {
  const r = likely({ symptoms: ['clutch-pedal-floor', 'no-gears-running'], answers: { 'clutch-reservoir-low': 'no', 'clutch-creeps-held': 'yes' } });
  equal(r.causes[0].key, CLUTCH('master-internal'));
  ok(['possible', 'unlikely'].includes(bandOf(r, 'low-fluid-air')), 'air drops');
});

test('a pedal that goes solid points to the release fork and raises a stop warning', () => {
  const r = likely({ symptoms: ['clutch-pedal-solid', 'no-gears-running'] });
  equal(r.causes[0].key, CLUTCH('fork-failed'));
  ok(r.stops.some((s) => /solid/.test(s.text)), 'stop warning');
});

test('the release fork is not called likely for one common clutch symptom', () => {
  for (const id of ['clutch-pedal-floor', 'gear-crunch', 'no-gears-running', 'clutch-bite-low']) {
    const r = likely({ symptoms: [id] });
    ok(bandOf(r, 'fork-failed') !== 'likely', id);
    equal(r.stops.length, 0, id + ': no stop warning');
  }
});

test('clutch slip and clutch noise go to the mechanical causes', () => {
  equal(top({ symptoms: ['clutch-slip'] }), CLUTCH('clutch-worn-or-oiled'));
  equal(top({ symptoms: ['clutch-noise'] }), CLUTCH('release-bearing'));
  equal(top({ symptoms: ['clutch-pedal-stiff'] }), CLUTCH('pedal-setting'));
});

test('a follow-up question is not asked when its symptom chip is already picked', () => {
  const withChip = likely({ symptoms: ['clutch-fluid-pedal', 'clutch-pedal-soft'] });
  ok(withChip.question && withChip.question.id !== 'fluid-on-pedal', 'not asked again');
  let r = withChip;
  const answers = {};
  for (let i = 0; i < 12 && r.question; i += 1) {
    ok(r.question.id !== 'fluid-on-pedal', 'never asked');
    answers[r.question.id] = 'unsure';
    r = likely({ symptoms: ['clutch-fluid-pedal', 'clutch-pedal-soft'], answers });
  }
  const without = likely({ symptoms: ['clutch-pedal-floor'], answers: { 'clutch-reservoir-low': 'yes' } });
  const ids = [];
  let q = without;
  const a = { 'clutch-reservoir-low': 'yes' };
  for (let i = 0; i < 12 && q.question; i += 1) { ids.push(q.question.id); a[q.question.id] = 'unsure'; q = likely({ symptoms: ['clutch-pedal-floor'], answers: a }); }
  ok(ids.includes('fluid-on-pedal'), 'still asked without the chip: ' + ids.join(', '));
});

test('a skipIfSymptom that names an unknown symptom is an error', () => {
  const errors = errorsFor(realFiles().map((f) => {
    if (f.name !== 'content/faults/clutch.json') return f;
    const data = clone(f.data);
    data.questions[0].skipIfSymptom = ['no-such-symptom'];
    return { name: f.name, data };
  }));
  ok(errors.some((e) => /no-such-symptom/.test(e.message)), 'reported');
});

test('typed clutch descriptions find the right chips', () => {
  const found = (text) => detectSymptoms(kb, text).map((d) => d.id);
  ok(found('fluid dripping down the clutch pedal').includes('clutch-fluid-pedal'));
  ok(found('pedal goes solid half way down').includes('clutch-pedal-solid'));
  ok(found('fluid dripping from bell housing').includes('clutch-fluid-bell'));
  ok(found('spongy clutch needs pumping').includes('clutch-pedal-soft'));
});

test('the failed-hydraulics bush fix is clutchless driving, with risks, a speed and a distance', () => {
  const causes = new Map(kb.faults.get('clutch').causes.map((c) => [c.id, c]));
  for (const id of ['master-internal', 'slave-leak', 'hose-pipe', 'fork-failed']) {
    const bush = causes.get(id).bush;
    ok(bush.steps.some((s) => /low range/.test(typeof s === 'string' ? s : s.text)), id + ': start in low range');
    ok(bush.risks.length >= 3 && bush.maxSpeed && bush.maxDistance && bush.lastsFor, id + ': limits');
  }
  ok(/spare clutch master cylinder, slave cylinder and flexible hose/.test(kb.faults.get('clutch').vehicleNote), 'carried spares named');
});

test('each clutch job has the fluid warnings, plugs the pipe, bleeds, checks the pedal and ends with the gear check', () => {
  for (const id of ['clutch-bleed', 'clutch-slave', 'clutch-master']) {
    const j = kb.jobs.get(id);
    ok(j.safety.some((s) => /strips paint/.test(s)), id + ': paint warning');
    ok(j.safety.some((s) => /Never reuse fluid/.test(s)), id + ': reuse warning');
    const ids = j.steps.map((s) => s.id);
    for (const need of ['make-safe', 'check-fluid', 'fit-tube', 'bleed', 'close-up', 'leak-check', 'pedal-check', 'gear-check', 'clean-up']) ok(ids.includes(need), id + ': step ' + need);
    ok(ids.indexOf('bleed') < ids.indexOf('leak-check') && ids.indexOf('pedal-check') < ids.indexOf('gear-check'), id + ': order');
    const pedal = j.steps.find((s) => s.id === 'pedal-check').do.join(' ');
    ok(/\[\[clutch-pedal-free-play\]\]/.test(pedal), id + ': free play figure');
    const all = j.steps.map((s) => s.do.join(' ')).join(' ');
    ok(/\[\[clutch-pedal-height\]\]/.test(all), id + ': pedal height figure');
    ok(/engine running/i.test(j.steps.find((s) => s.id === 'gear-check').title), id + ': gear check');
  }
  for (const id of ['clutch-slave', 'clutch-master']) {
    const step = kb.jobs.get(id).steps.find((s) => s.id === 'disconnect-pipe');
    ok(/Plug/.test(step.do.join(' ')), id + ': plug the pipe');
  }
});

test('the slave cylinder job leaves the push rod in the bell housing and puts the bleed screw uppermost', () => {
  const j = kb.jobs.get('clutch-slave');
  ok(/Leave it there/.test(j.steps.find((s) => s.id === 'remove-cylinder').do.join(' ')));
  ok(/bleed screw uppermost/.test(j.steps.find((s) => s.id === 'fit-cylinder').do.join(' ')));
});

test('the master cylinder job sets the pedal after bleeding and before the cover goes back', () => {
  const ids = kb.jobs.get('clutch-master').steps.map((s) => s.id);
  ok(ids.indexOf('bleed') < ids.indexOf('set-pedal'), 'bleed first');
  ok(ids.indexOf('set-pedal') < ids.indexOf('close-box'), 'cover after setting');
  const set = kb.jobs.get('clutch-master').steps.find((s) => s.id === 'set-pedal');
  ok(set.checkManual, 'flagged');
  for (const v of ['clutch-pedal-height', 'clutch-pushrod-free-play', 'clutch-pedal-free-play']) ok(set.do.join(' ').includes('[[' + v + ']]'), v);
});

test('a job step that needs the bleed tube offers a way forward without one', () => {
  for (const id of ['clutch-bleed', 'clutch-slave', 'clutch-master']) {
    const step = kb.jobs.get(id).steps.find((s) => s.id === 'fit-tube');
    ok((step.stuck['missing-tool'] || []).some((b) => b.for === 'bleed-hose'), id);
  }
  equal(kb.inventory.get('bleed-hose').carried, false);
});

/* ---------- stage 6, second batch: faults 6 to 9 and job 12 ---------- */

const band = (result, key) => (result.causes.find((c) => c.key === key) || {}).band;
const causeOf = (fault, id) => kb.faults.get(fault).causes.find((c) => c.id === id);
const stepText = (s) => (typeof s === 'string' ? s : s.text);

test('the second batch is loaded: faults 6 to 9 and job 12', () => {
  equal(kb.faults.get('injection-pump').number, 6);
  equal(kb.faults.get('glow-plugs').number, 7);
  equal(kb.faults.get('injectors').number, 8);
  equal(kb.faults.get('turbo-boost').number, 9);
  equal(kb.jobs.get('coolant-glow').number, 12);
  for (const id of ['cooling-fill-drain', 'glow-plugs']) ok(kb.diagrams.has(id), id);
});

test('a placeholder cause is dropped once the fault it pointed to is written', () => {
  const all = rank(kb, session({ symptoms: ['cranks-no-start', 'black-smoke', 'hard-start-cold'] }));
  for (const key of ['air-in-fuel/stop-solenoid-closed', 'air-in-fuel/glow-plugs-dead', 'lift-pump/boost-leak-not-fuel', 'injectors/boost-leak']) {
    ok(!keys(all.causes).includes(key), key + ' should be replaced by the full fault');
  }
});

test('an engine that will not stop on the key points to the stop solenoid', () => {
  equal(top({ symptoms: ['wont-stop'] }), 'injection-pump/solenoid-stuck-open');
});

test('no power at the stop solenoid confirms a supply fault, and power there moves it to the solenoid', () => {
  const none = likely({ symptoms: ['cranks-no-start'], answers: { 'power-at-solenoid': 'no' } });
  equal(band(none, 'injection-pump/solenoid-no-supply'), 'confirmed');
  const live = likely({ symptoms: ['cranks-no-start'], answers: { 'power-at-solenoid': 'yes' } });
  ok(!keys(live.causes).includes('injection-pump/solenoid-no-supply') || band(live, 'injection-pump/solenoid-no-supply') === 'ruledOut' || band(live, 'injection-pump/solenoid-no-supply') === 'unlikely', 'supply ruled out');
});

test('a worn injection pump is never called likely from one common symptom, and is marked as a garage job', () => {
  for (const id of ['power-loss-general', 'cranks-no-start', 'black-smoke', 'high-fuel']) {
    ok(band(likely({ symptoms: [id] }), 'injection-pump/pump-worn') !== 'likely', id);
  }
  ok(causeOf('injection-pump', 'pump-worn').workshop.garageOnly, 'garage only');
});

test('hard cold starting with white smoke puts the glow plugs first', () => {
  equal(top({ symptoms: ['hard-start-cold', 'white-smoke-cold'] }), 'glow-plugs/plugs-failed');
});

test('no power at the glow plug feed confirms the timer, and smoke that stays when warm leaves the glow plugs', () => {
  const r = likely({ symptoms: ['hard-start-cold'], answers: { 'power-at-glow-feed': 'no' } });
  equal(r.causes[0].key, 'glow-plugs/timer-relay');
  equal(r.causes[0].band, 'confirmed');
  const warm = likely({ symptoms: ['white-smoke-cold'], answers: { 'smoke-clears-warm': 'no' } });
  equal(band(warm, 'glow-plugs/smoke-not-glow'), 'confirmed');
  ok(band(warm, 'glow-plugs/plugs-failed') !== 'likely', 'plugs drop');
});

test('glow plugs are not blamed for a misfire on its own', () => {
  const r = likely({ symptoms: ['misfire'] });
  ok(!keys(r.causes).some((k) => k.startsWith('glow-plugs/')), 'no glow plug cause for a plain misfire');
});

test('the glow plug bush fixes never suggest starting fluid, and say that spare plugs are not carried', () => {
  const f = kb.faults.get('glow-plugs');
  ok(f.safety.some((s) => /Do not spray starting fluid/.test(s)), 'warning');
  ok(/not packed/.test(f.vehicleNote), 'not carried');
  equal(kb.inventory.get('glow-plug').carried, false);
  const hand = causeOf('glow-plugs', 'timer-relay').bush;
  ok(hand.steps.some((s) => typeof s !== 'string' && s.checkManual && /\[\[glow-time\]\]/.test(s.text)), 'hand powering is flagged and uses the figure');
});

test('black smoke puts the air filter first, then the boost hose', () => {
  const r = likely({ symptoms: ['black-smoke'] });
  equal(r.causes[0].key, 'injectors/air-filter-blocked');
  equal(band(r, 'turbo-boost/boost-hose'), 'likely');
  ok(band(r, 'injectors/injector-stuck') !== 'likely', 'stuck injector is not likely from smoke alone');
});

test('a sudden hard knock with smoke confirms a stuck injector and shows a stop warning', () => {
  const r = likely({ symptoms: ['black-smoke'], answers: { 'knock-sudden-one-cylinder': 'yes' } });
  equal(band(r, 'injectors/injector-stuck'), 'confirmed');
  const c = causeOf('injectors', 'injector-stuck');
  ok(c.stop && c.noSafeBush && !c.bush, 'stop, no bush');
  ok(causeOf('injectors', 'hp-pipe-leak').stop, 'pipe leak stop');
});

test('the injector entry says injectors are not tested or dismantled at the roadside', () => {
  const f = kb.faults.get('injectors');
  ok(f.safety.some((s) => /must not be dismantled or spray-tested/.test(s)), 'manual warning');
  ok(f.safety.some((s) => /goes through skin/.test(s)), 'injection injury');
  ok(causeOf('injectors', 'injector-dribbling').workshop.garageOnly, 'garage only');
});

test('sudden loss of power puts the boost hose first, well ahead of the turbo', () => {
  const r = likely({ symptoms: ['power-loss-general'] });
  equal(r.causes[0].key, 'turbo-boost/boost-hose');
  for (const id of ['turbo-worn', 'turbo-seized']) ok(band(r, 'turbo-boost/' + id) !== 'likely', id);
  const found = likely({ symptoms: ['power-loss-general'], answers: { 'boost-hose-found-faulty': 'yes' } });
  equal(band(found, 'turbo-boost/boost-hose'), 'confirmed');
});

test('blue smoke points to the turbo, and oil in the hoses alone points to the breather first', () => {
  equal(top({ symptoms: ['blue-smoke'] }), 'turbo-boost/turbo-worn');
  equal(top({ symptoms: ['oil-in-intake'] }), 'turbo-boost/breather-oil');
});

test('an engine racing by itself gives a stop warning with the stall drill and no bush fix', () => {
  equal(top({ symptoms: ['engine-runaway'] }), 'turbo-boost/runaway');
  const c = causeOf('turbo-boost', 'runaway');
  ok(/highest gear/.test(c.stop) && /clutch/.test(c.stop), 'stall drill');
  ok(c.noSafeBush && !c.bush, 'no bush');
  ok(kb.symptoms.get('engine-runaway').stop, 'chip carries a stop warning');
});

test('typed descriptions of the second batch find their chips', () => {
  const found = (text) => detectSymptoms(kb, text).map((d) => d.id);
  ok(found('engine will not switch off with the key').includes('wont-stop'), 'wont-stop');
  ok(found('lots of black smoke up hills').includes('black-smoke'), 'black-smoke');
  ok(found('glow plug light does not come on').includes('glow-light'), 'glow-light');
  ok(found('white smoke on cold start').includes('white-smoke-cold'), 'white-smoke-cold');
});

test('the coolant job never opens the system hot and fills in the manual order', () => {
  const j = kb.jobs.get('coolant-glow');
  ok(j.safety.some((s) => /Never open the expansion tank cap/.test(s)), 'scald warning');
  ok(j.safety.some((s) => /poisonous/.test(s)), 'poison warning');
  const ids = j.steps.map((s) => s.id);
  for (const need of ['make-safe', 'check-supplies', 'check-hoses', 'check-fins', 'open-cap', 'drain', 'open-plugs', 'refit-hose', 'mix', 'fill', 'settle', 'run-check', 'glow-supply', 'glow-each', 'glow-replace', 'finish']) ok(ids.includes(need), 'step ' + need);
  const order = ['make-safe', 'open-cap', 'drain', 'open-plugs', 'refit-hose', 'fill', 'settle', 'run-check'];
  for (let i = 1; i < order.length; i += 1) ok(ids.indexOf(order[i - 1]) < ids.indexOf(order[i]), order[i - 1] + ' before ' + order[i]);
  const text = (id) => j.steps.find((s) => s.id === id).do.map(stepText).join(' ');
  ok(/radiator plug/i.test(text('fill')) && /expansion tank/.test(text('fill')), 'fill through the tank to the radiator plug');
  ok(/\[\[coolant-settle-topup\]\]/.test(text('settle')) && /thermostat housing plug/.test(text('settle')), 'settle then last plug');
  ok(/\[\[coolant-idle-time\]\]/.test(text('run-check')) && /\[\[coolant-level\]\]/.test(text('run-check')), 'run and level figures');
  ok(/\[\[coolant-mix\]\]/.test(text('mix')), 'mixture figure');
});

test('the coolant job can be done as checks only, and offers ways forward without coolant, a bucket or glow plugs', () => {
  const j = kb.jobs.get('coolant-glow');
  for (const id of ['drain', 'open-plugs', 'flush', 'refit-hose', 'mix', 'fill', 'settle', 'run-check']) ok(j.steps.find((s) => s.id === id).skipIf, id + ' can be skipped');
  for (const id of ['check-hoses', 'check-fins', 'glow-supply', 'glow-each']) ok(!j.steps.find((s) => s.id === id).skipIf, id + ' always applies');
  for (const id of ['coolant-full', 'bucket', 'glow-plug']) equal(kb.inventory.get(id).carried, false, id);
  const branches = (id) => Object.values(j.steps.find((s) => s.id === id).stuck).filter(Array.isArray).flat();
  ok(branches('drain').some((b) => b.for === 'bucket'), 'no bucket');
  ok(branches('mix').some((b) => b.for === 'coolant-full' && b.limits), 'no coolant');
  ok(branches('glow-replace').some((b) => b.for === 'glow-plug'), 'no plug');
  ok(branches('glow-replace').some((b) => b.kind === 'stop' && /snaps/.test(b.unsafe)), 'tight plug is a stop');
});

test('the glow plug steps separate the plugs before testing and put the feed back on no. 4', () => {
  const j = kb.jobs.get('coolant-glow');
  const each = j.steps.find((s) => s.id === 'glow-each').do.map(stepText).join(' ');
  ok(/lift the link wire and feed wire clear/.test(each), 'separate');
  ok(/feed on no\. 4/.test(each), 'feed back on no. 4');
  ok(/\[\[glow-plug-resistance\]\]/.test(each), 'resistance figure');
  const rep = j.steps.find((s) => s.id === 'glow-replace').do.map(stepText).join(' ');
  ok(/\[\[glow-plug-torque\]\]/.test(rep) && /copper grease/.test(rep) && /breather valve/.test(rep), 'replace');
});

test('everyday words do not pull in glossary entries they do not mean', () => {
  const plain = stuck.termsIn(kb.glossary, ['Park on level ground and start the engine. Catch the old coolant in a bowl. Diesel is a fire risk.']).map((t) => t.id);
  ok(!plain.includes('earth'), 'ground is not an earth');
  ok(!plain.includes('fire'), 'start, catch and fire risk are not the engine firing');
  const meant = stuck.termsIn(kb.glossary, ['Disconnect the battery earth lead. The engine fires and runs.']).map((t) => t.id);
  ok(meant.includes('earth') && meant.includes('fire'), 'real uses are still found');
});

test('the third batch is loaded: faults 10 to 16 and job 11', () => {
  const want = { 'top-end-oil-leaks': 10, overheating: 11, 'water-pump-p-gasket': 12, 'vacuum-pump': 13, 'aux-belt': 14, 'oil-pressure': 15, 'starter-charging': 16 };
  for (const [id, number] of Object.entries(want)) equal(kb.faults.get(id) && kb.faults.get(id).number, number, id);
  equal(kb.jobs.get('belts').number, 11);
  for (const id of ['belt-drive-principle', 'belt-tensioner-marks']) ok(kb.diagrams.has(id), 'drawing ' + id);
});

test('a broken belt, a red oil light and a hard brake pedal each raise a stop warning', () => {
  for (const id of ['belt-off', 'oil-light-on', 'brake-pedal-hard', 'overheating']) ok(kb.symptoms.get(id).stop, id);
  for (const [fault, cause] of [['aux-belt', 'belt-broken'], ['aux-belt', 'tensioner-bearing'], ['oil-pressure', 'pressure-lost'], ['oil-pressure', 'strainer-or-relief'], ['water-pump-p-gasket', 'pump-bearing'], ['vacuum-pump', 'pump-knock']]) {
    ok(causeOf(fault, cause).stop, fault + '/' + cause + ' carries a stop warning');
  }
  for (const [fault, cause] of [['aux-belt', 'belt-broken'], ['oil-pressure', 'pressure-lost'], ['oil-pressure', 'strainer-or-relief']]) {
    const c = causeOf(fault, cause);
    ok(c.noSafeBush && !c.bush, fault + '/' + cause + ' has no bush fix');
  }
});

test('overheating starts with the cheap checks and keeps the head gasket in view', () => {
  const r = likely({ symptoms: ['overheating'] });
  const keysLikely = r.causes.filter((c) => c.band === 'likely').map((c) => c.key);
  for (const key of ['overheating/coolant-low', 'overheating/radiator-fins', 'overheating/thermostat-closed', 'head-gasket/gas-into-coolant']) ok(keysLikely.includes(key), key);
  equal(top({ symptoms: ['hot-at-idle'] }), 'overheating/viscous-fan');
  equal(top({ symptoms: ['hot-under-load'] }), 'overheating/radiator-fins');
  equal(top({ symptoms: ['runs-cold'] }), 'overheating/thermostat-open');
});

test('a coolant drip at the front lists the pump seal and the P-gasket together, not one above the other by guesswork', () => {
  const r = likely({ symptoms: ['coolant-leak-front'] });
  for (const id of ['pump-seal', 'p-gasket', 'hose-or-clip']) equal(band(r, 'water-pump-p-gasket/' + id), 'likely', id);
  ok(r.question, 'a follow-up question is asked');
});

test('a hard brake pedal leads to the vacuum side, and the servo page says the brakes still work', () => {
  const r = likely({ symptoms: ['brake-pedal-hard'] });
  ok(r.causes[0].key.startsWith('vacuum-pump/'), r.causes[0].key);
  for (const id of ['pump-worn', 'vacuum-hose']) equal(band(r, 'vacuum-pump/' + id), 'likely', id);
  const f = kb.faults.get('vacuum-pump');
  ok(f.safety.some((s) => /still work/.test(s)), 'brakes still work, with a much harder push');
});

test('belt noise points at the belt first, and a rumble at the tensioner bearing', () => {
  equal(top({ symptoms: ['belt-squeal'] }), 'aux-belt/belt-worn');
  equal(top({ symptoms: ['front-rumble'] }), 'aux-belt/tensioner-bearing');
  equal(top({ symptoms: ['belt-off'] }), 'aux-belt/belt-broken');
  equal(top({ symptoms: ['steering-heavy', 'charge-light'] }), 'aux-belt/belt-broken');
  equal(causeOf('aux-belt', 'belt-worn').job, 'belts');
});

test('a flickering oil light checks the level and the switch before blaming the engine', () => {
  const r = likely({ symptoms: ['oil-light-flicker'] });
  for (const id of ['switch-or-wiring', 'oil-level-low', 'engine-worn']) equal(band(r, 'oil-pressure/' + id), 'likely', id);
  const worn = causeOf('oil-pressure', 'engine-worn');
  ok(worn.workshop.garageOnly, 'a worn engine is a workshop job');
  equal(top({ symptoms: ['oil-light-on'] }), 'oil-pressure/oil-level-low');
});

test('starting faults work from the battery outwards', () => {
  equal(top({ symptoms: ['slow-crank'] }), 'starter-charging/battery-low');
  equal(top({ symptoms: ['starter-whirr'] }), 'starter-charging/starter-motor');
  equal(top({ symptoms: ['charge-light'] }), 'starter-charging/alternator-fault');
  const r = likely({ symptoms: ['no-crank'] });
  for (const id of ['starter-solenoid', 'terminals-earth', 'battery-low']) equal(band(r, 'starter-charging/' + id), 'likely', id);
  const brisk = likely({ symptoms: ['cranks-no-start'], answers: { 'cranks-normal-speed': 'yes' } });
  ok(brisk.ruledOut.some((c) => c.key === 'starter-charging/battery-low'), 'brisk cranking rules the battery out');
});

test('typed descriptions of the third batch find their chips', () => {
  const found = (text) => detectSymptoms(kb, text).map((d) => d.id);
  ok(found('fan belt snapped').includes('belt-off'), 'belt-off');
  ok(found('brake pedal rock hard').includes('brake-pedal-hard'), 'brake-pedal-hard');
  ok(found('oil light flickers at idle when hot').includes('oil-light-flicker'), 'oil-light-flicker');
  ok(found('starter just clicks').includes('no-crank'), 'no-crank');
  ok(found('red battery light on').includes('charge-light'), 'charge-light');
  ok(found('coolant dripping behind the water pump').includes('coolant-leak-front'), 'coolant-leak-front');
  ok(found('ticking from the rocker cover').includes('tappet-tick'), 'tappet-tick');
  ok(found('temperature gauge climbs in traffic').includes('hot-at-idle'), 'hot-at-idle');
});

test('the belt job says there is no timing belt on this engine and never tells you to open the gear cover', () => {
  const j = kb.jobs.get('belts');
  const all = j.steps.map((s) => s.do.map(stepText).join(' ')).join(' ');
  ok(/There is no timing belt to inspect or change/.test(all), 'no timing belt');
  ok(/\[\[timing-belt-interval\]\]/.test(all), 'interval is a placeholder');
  ok(j.safety.some((s) => /Do not open the timing gear cover/.test(s)), 'cover stays closed');
  ok(/workshop job/.test(all), 'timing belt change is a workshop job');
});

test('the belt job disconnects the battery first, records the route, and can stop after the inspection', () => {
  const j = kb.jobs.get('belts');
  const ids = j.steps.map((s) => s.id);
  const order = ['make-safe', 'inspect-belt', 'check-marks', 'record-route', 'fan-cowl', 'release-tensioner', 'compare-belts', 'spin-pulleys', 'check-tensioner', 'fit-belt', 'check-seating', 'run-check', 'timing-gears', 'finish'];
  for (const id of order) ok(ids.includes(id), 'step ' + id);
  for (let i = 1; i < order.length; i += 1) ok(ids.indexOf(order[i - 1]) < ids.indexOf(order[i]), order[i - 1] + ' before ' + order[i]);
  const step = (id) => j.steps.find((s) => s.id === id);
  ok(/battery earth/.test(step('make-safe').do.map(stepText).join(' ')), 'battery off');
  for (const id of ['fan-cowl', 'release-tensioner', 'compare-belts', 'spin-pulleys', 'check-tensioner', 'fit-belt']) ok(step(id).skipIf, id + ' can be skipped');
  for (const id of ['make-safe', 'inspect-belt', 'check-marks', 'check-seating', 'run-check', 'timing-gears']) ok(!step(id).skipIf, id + ' always applies');
  ok(/ring spanner/.test(step('release-tensioner').do.map(stepText).join(' ')), 'ring spanner');
  ok(step('release-tensioner').checkManual && step('fan-cowl').checkManual && step('check-marks').checkManual, 'unsure steps are marked');
  ok(/not the route on your engine/.test(step('record-route').diagram.caption), 'drawing is not the true route');
  ok(/\[\[aux-belt-part-number\]\]/.test(step('compare-belts').do.map(stepText).join(' ')), 'part number is a placeholder');
});

test('the belt job has a way forward without a new belt, and none that runs the engine with no belt', () => {
  const j = kb.jobs.get('belts');
  equal(kb.inventory.get('aux-belt').carried, true);
  equal(kb.inventory.get('tensioner-bearing').carried, false);
  const branches = Object.values(j.stuck).filter(Array.isArray).flat();
  const noBelt = branches.find((b) => b.for === 'aux-belt');
  ok(noBelt && noBelt.limits && noBelt.steps.some((t) => /cannot be run/.test(stepText(t))), 'no belt');
  ok(j.bush.steps.some((t) => /no safe improvised belt/.test(stepText(t))), 'no improvised belt');
});

test('the words added for the third batch are found in their own steps', () => {
  const ids = (lines) => stuck.termsIn(kb.glossary, lines).map((t) => t.id);
  const got = ids(['Check the brake servo and its non-return valve.', 'The alternator brushes are worn.', 'Read the tensioner wear lines.', 'The oil pressure switch is cheap.']);
  for (const id of ['servo', 'non-return-valve', 'alternator', 'brushes', 'wear-lines', 'oil-pressure-switch']) ok(got.includes(id), id);
  const plain = ids(['Brush the dust off the seat and drain the washing-up bowl.']);
  ok(!plain.includes('brushes') && !plain.includes('battery-drain'), 'brush and drain are everyday words here');
});

/* ---------- last batch: faults 18 to 20 and jobs 4 to 7 ---------- */

test('the last batch is loaded: all 20 faults and all 12 jobs, numbered without gaps', () => {
  const want = { 'takeup-clunk': 18, lt230: 19, 'wheel-bearing-swivel-uj': 20 };
  for (const [id, number] of Object.entries(want)) equal(kb.faults.get(id) && kb.faults.get(id).number, number, id);
  const jobs = { 'rear-wheel-bearing': 4, 'propshaft-uj': 5, 'driveline-oils': 6, brakes: 7 };
  for (const [id, number] of Object.entries(jobs)) equal(kb.jobs.get(id) && kb.jobs.get(id).number, number, id);
  equal([...kb.faults.values()].map((f) => f.number).sort((a, b) => a - b), Array.from({ length: 20 }, (_, i) => i + 1));
  equal([...kb.jobs.values()].map((j) => j.number).sort((a, b) => a - b), Array.from({ length: 12 }, (_, i) => i + 1));
  const pins = { 'rear-hub': 12, 'propshaft-uj': 9, 'oil-level-plugs': 7, 'brake-bleed': 8 };
  for (const [id, count] of Object.entries(pins)) equal(kb.diagrams.get(id).pins.length, count, 'drawing ' + id);
});

test('every symptom chip now leads to at least one cause, and every link between entries resolves', () => {
  const used = usableSymptoms(kb);
  for (const id of kb.symptoms.keys()) ok(used.has(id), 'symptom ' + id + ' has a cause');
  for (const fault of kb.faults.values()) {
    for (const cause of fault.causes) {
      if (cause.job) ok(kb.jobs.has(cause.job), fault.id + '/' + cause.id + ' job ' + cause.job);
      if (cause.seeFault) ok(kb.faults.has(cause.seeFault), fault.id + '/' + cause.id + ' fault ' + cause.seeFault);
    }
  }
  ok(!kb.symptoms.has('jumps-out') && !kb.symptoms.has('difflock-fault'), 'early placeholder chips are gone');
});

test('a clunk on take-up starts with the joints you can check by hand, and each hand check confirms its own cause', () => {
  const r = likely({ symptoms: ['clunk-takeup'] });
  const keysLikely = r.causes.filter((c) => c.band === 'likely').map((c) => c.key);
  for (const key of ['takeup-clunk/a-frame-ball-joint', 'takeup-clunk/gearbox-transfer-splines', 'wheel-bearing-swivel-uj/propshaft-uj', 'takeup-clunk/propshaft-bolts-loose']) ok(keysLikely.includes(key), key);
  const uj = likely({ symptoms: ['clunk-takeup'], answers: { 'uj-play': 'yes' } });
  equal(uj.causes[0].key, 'wheel-bearing-swivel-uj/propshaft-uj');
  equal(uj.causes[0].band, 'confirmed');
  const aFrame = likely({ symptoms: ['clunk-takeup'], answers: { 'propshaft-nuts-turn': 'no', 'uj-play': 'no', 'a-frame-pin-moves': 'yes' } });
  equal(aFrame.causes[0].key, 'takeup-clunk/a-frame-ball-joint');
  ok(!keys(aFrame.causes).includes('takeup-clunk/propshaft-bolts-loose'), 'tight nuts rule the bolts out');
  equal(top({ symptoms: ['clunk-takeup', 'drive-slack'], answers: { 'knock-in-transfer-neutral': 'yes' } }), 'takeup-clunk/gearbox-transfer-splines');
  const easy = rank(kb, session({ symptoms: ['clunk-takeup'] }));
  ok(['takeup-clunk/propshaft-bolts-loose', 'wheel-bearing-swivel-uj/propshaft-uj'].includes(easy.causes[0].key), 'the cheapest check comes first: ' + easy.causes[0].key);
});

test('gearbox and transfer box internals are honest about needing a workshop', () => {
  for (const [fault, cause] of [['takeup-clunk', 'gearbox-transfer-splines'], ['takeup-clunk', 'axle-diff-backlash'], ['lt230', 'input-seal-leak'], ['lt230', 'input-gear-bearings'], ['lt230', 'centre-diff-wear']]) {
    const c = causeOf(fault, cause);
    ok(c.noSafeBush && !c.bush, fault + '/' + cause + ' has no bush fix');
    ok(c.workshop.garage, fault + '/' + cause + ' has words for the garage');
  }
  for (const [fault, cause] of [['takeup-clunk', 'propshaft-bolts-loose'], ['takeup-clunk', 'a-frame-ball-joint'], ['lt230', 'handbrake-contaminated'], ['lt230', 'range-jumps-out'], ['wheel-bearing-swivel-uj', 'front-wheel-bearing'], ['wheel-bearing-swivel-uj', 'propshaft-uj'], ['wheel-bearing-swivel-uj', 'brake-dragging'], ['vacuum-pump', 'air-or-fluid-loss']]) {
    ok(causeOf(fault, cause).stop, fault + '/' + cause + ' carries a stop warning');
  }
});

test('transfer box leaks are told apart by where the oil is', () => {
  const r = likely({ symptoms: ['oil-under-middle'] });
  const keysLikely = r.causes.filter((c) => c.band === 'likely').map((c) => c.key);
  for (const key of ['lt230/cover-intermediate-leak', 'lt230/oil-low-breather', 'lt230/output-seal-leak']) ok(keysLikely.includes(key), key);
  const cover = likely({ symptoms: ['oil-under-middle'], answers: { 'drip-from-bottom-cover': 'yes' } });
  equal(cover.causes[0].key, 'lt230/cover-intermediate-leak');
  equal(cover.causes[0].band, 'confirmed');
  const drum = likely({ symptoms: ['handbrake-oily'], answers: { 'handbrake-drum-wet': 'yes' } });
  equal(drum.causes[0].key, 'lt230/output-seal-leak');
  equal(top({ symptoms: ['transfer-jumps-out'] }), 'lt230/range-jumps-out');
  equal(top({ symptoms: ['diff-lock-stuck'] }), 'lt230/diff-lock-fault');
  equal(causeOf('lt230', 'oil-low-breather').job, 'driveline-oils');
});

test('wheel faults: front or rear, bearing or swivel, bearing or brake', () => {
  equal(top({ symptoms: ['wheel-play'], answers: { 'affected-wheel-front': 'no' } }), 'wheel-bearing-swivel-uj/rear-wheel-bearing');
  const rear = likely({ symptoms: ['wheel-play'], answers: { 'affected-wheel-front': 'no' } });
  for (const gone of ['front-wheel-bearing', 'swivel-pin-wear']) ok(!keys(rear.causes).includes('wheel-bearing-swivel-uj/' + gone), gone + ' is ruled out at a rear wheel');
  equal(top({ symptoms: ['wheel-play'], answers: { 'affected-wheel-front': 'yes', 'wheel-play-brake': 'no' } }), 'wheel-bearing-swivel-uj/swivel-pin-wear');
  equal(top({ symptoms: ['wheel-play'], answers: { 'affected-wheel-front': 'yes', 'wheel-play-brake': 'yes' } }), 'wheel-bearing-swivel-uj/front-wheel-bearing');
  const hot = likely({ symptoms: ['hub-hot'], answers: { 'hot-wheel-turns-freely': 'no' } });
  equal(hot.causes[0].key, 'wheel-bearing-swivel-uj/brake-dragging');
  equal(hot.causes[0].band, 'confirmed');
  equal(top({ symptoms: ['speed-squeak'] }), 'wheel-bearing-swivel-uj/propshaft-uj');
  equal(top({ symptoms: ['swivel-leak'] }), 'wheel-bearing-swivel-uj/swivel-seal-leak');
  equal(top({ symptoms: ['click-on-lock'] }), 'wheel-bearing-swivel-uj/cv-joint');
  equal(top({ symptoms: ['vibration-speed'], answers: { 'uj-play': 'no' } }), 'wheel-bearing-swivel-uj/propshaft-slip-joint');
  equal(causeOf('wheel-bearing-swivel-uj', 'front-wheel-bearing').job, 'front-wheel-bearing');
  equal(causeOf('wheel-bearing-swivel-uj', 'rear-wheel-bearing').job, 'rear-wheel-bearing');
  equal(causeOf('wheel-bearing-swivel-uj', 'propshaft-uj').job, 'propshaft-uj');
  equal(causeOf('wheel-bearing-swivel-uj', 'brake-dragging').job, 'brakes');
});

test('a soft brake pedal and a hard brake pedal lead to different causes', () => {
  ok(kb.symptoms.get('brake-pedal-soft').stop, 'soft pedal is a stop warning');
  equal(top({ symptoms: ['brake-pedal-soft'] }), 'vacuum-pump/air-or-fluid-loss');
  ok(!keys(likely({ symptoms: ['brake-pedal-hard'] }).causes).includes('vacuum-pump/air-or-fluid-loss'), 'not offered for a hard pedal');
  equal(causeOf('vacuum-pump', 'air-or-fluid-loss').job, 'brakes');
  equal(top({ symptoms: ['brake-grind'] }), 'wheel-bearing-swivel-uj/brake-pads-worn');
  equal(causeOf('wheel-bearing-swivel-uj', 'brake-pads-worn').job, 'brakes');
  ok(causeOf('wheel-bearing-swivel-uj', 'brake-pads-worn').stop, 'worn pads carry a stop warning');
});

test('typed descriptions of the last batch find their chips', () => {
  const found = (text) => detectSymptoms(kb, text).map((d) => d.id);
  ok(found('clunk when I let the clutch up').includes('clunk-takeup'), 'clunk-takeup');
  ok(found('vibration at 80 km/h').includes('vibration-speed'), 'vibration-speed');
  ok(!found('vibration at idle').includes('vibration-speed'), 'idle vibration is not a road speed vibration');
  ok(found('oil dripping from the transfer box').includes('oil-under-middle'), 'oil-under-middle');
  ok(found('handbrake does not hold').includes('handbrake-oily'), 'handbrake-oily');
  ok(found('diff lock light stays on').includes('diff-lock-stuck'), 'diff-lock-stuck');
  ok(found('jumps out of low range').includes('transfer-jumps-out'), 'transfer-jumps-out');
  ok(found('one wheel is running hot').includes('hub-hot'), 'hub-hot');
  ok(found('brake pedal sinks to the floor').includes('brake-pedal-soft'), 'brake-pedal-soft');
  ok(found('grinding when braking').includes('brake-grind'), 'brake-grind');
  ok(found('wheel bearing noise').includes('wheel-rumble'), 'wheel-rumble');
});

test('the rear hub job follows the front one, with its own caliper, shaft and axle oil steps', () => {
  const j = kb.jobs.get('rear-wheel-bearing');
  equal(j.steps.length, 23);
  const ids = j.steps.map((s) => s.id);
  ok(ids.includes('axle-oil-check') && !ids.includes('swivel-check'), 'axle oil check replaces the swivel check');
  const order = ['make-safe', 'raise', 'rock-test', 'wheel-off', 'caliper-off', 'drive-member-off', 'hub-nuts-off', 'hub-off', 'bearings-out', 'pack-bearings', 'seal-in', 'hub-on', 'adjust', 'lock', 'drive-member-on', 'caliper-on', 'wheel-on', 'road-test'];
  for (let i = 1; i < order.length; i += 1) ok(ids.indexOf(order[i - 1]) >= 0 && ids.indexOf(order[i - 1]) < ids.indexOf(order[i]), order[i - 1] + ' before ' + order[i]);
  const step = (id) => j.steps.find((s) => s.id === id);
  for (const id of ['caliper-off', 'hub-nuts-off', 'adjust', 'lock', 'seal-in', 'caliper-on']) ok(step(id).checkManual, id + ' is marked CHECK AGAINST MANUAL');
  ok(/\[\[/.test(step('adjust').do.map(stepText).join(' ')), 'the adjustment figure is a placeholder');
  equal(step('hub-off').diagram.id, 'rear-hub');
});

test('the propshaft job marks everything before it comes apart and never hammers a cup home blind', () => {
  const j = kb.jobs.get('propshaft-uj');
  const ids = j.steps.map((s) => s.id);
  equal(ids, ['make-safe', 'measure', 'mark', 'shaft-off', 'circlips-out', 'cups-out', 'clean-yokes', 'prepare-new', 'fit-cross', 'fit-second', 'grease', 'shaft-on', 'finish']);
  const step = (id) => j.steps.find((s) => s.id === id);
  ok(/sliding joint/.test(step('mark').do.map(stepText).join(' ')), 'the sliding joint is marked');
  ok(step('measure').checkManual && step('fit-cross').checkManual && step('shaft-on').checkManual, 'unsure steps are marked');
  ok(j.safety.some((s) => /handbrake works on the transmission/.test(s)), 'the handbrake warning is in the safety list');
  equal(kb.inventory.get('uj-75').carried || kb.inventory.get('uj-82').carried, true);
  ok(/\[\[propshaft-bolt-torque\]\]|\[\[propshaft-nut-torque\]\]|\[\[/.test(step('shaft-on').do.map(stepText).join(' ')), 'the torque is a placeholder');
});

test('the oil job loosens the filler before the drain, and each box and axle can be skipped', () => {
  const j = kb.jobs.get('driveline-oils');
  equal(j.steps.length, 12);
  const step = (id) => j.steps.find((s) => s.id === id);
  for (const id of ['gearbox-drain', 'gearbox-fill', 'transfer-drain', 'transfer-fill', 'front-axle-drain', 'front-axle-fill', 'rear-axle-drain', 'rear-axle-fill']) ok(step(id).skipIf, id + ' can be skipped');
  for (const id of ['prepare', 'find-plugs', 'swivels-breathers', 'finish']) ok(!step(id).skipIf, id + ' always applies');
  for (const id of ['gearbox-drain', 'transfer-drain', 'front-axle-drain', 'rear-axle-drain']) {
    const lines = step(id).do.map(stepText);
    const filler = lines.findIndex((t) => /filler/i.test(t));
    const drain = lines.findIndex((t) => /drain plug/i.test(t) && /remove|undo|take/i.test(t));
    ok(filler >= 0 && drain >= 0 && filler <= drain, id + ': filler plug before drain plug');
  }
  equal(kb.inventory.get('gearbox-oil').carried, false);
  equal(kb.inventory.get('transfer-diff-oil').carried, false);
  const branches = Object.values(j.stuck).filter(Array.isArray).flat();
  for (const id of ['gearbox-oil', 'transfer-diff-oil']) {
    const b = branches.find((x) => x.for === id);
    ok(b && b.steps.some((t) => /Do not drain what you cannot refill/.test(stepText(t))), 'no ' + id + ': leave the old oil in');
  }
  const all = j.steps.map((s) => s.do.map(stepText).join(' ')).join(' ');
  for (const v of ['gearbox-oil-grade', 'transfer-oil-grade', 'axle-oil-grade']) ok(all.includes('[[' + v + ']]') || JSON.stringify(j).includes('[[' + v + ']]'), v + ' is a placeholder');
});

test('the brake job keeps to the manual bleed order and never reuses fluid', () => {
  const j = kb.jobs.get('brakes');
  const ids = j.steps.map((s) => s.id);
  equal(ids, ['inspect', 'wheel-off', 'pins-out', 'pistons-back', 'pads-in', 'pump-wheel-on', 'bleed-prepare', 'master-bleed', 'bleed-first', 'bleed-rest', 'finish']);
  const step = (id) => j.steps.find((s) => s.id === id);
  const text = (id) => step(id).do.map(stepText).join(' ');
  for (const id of ['wheel-off', 'pins-out', 'pistons-back', 'pads-in', 'pump-wheel-on']) ok(/only bleeding/.test(step(id).skipIf), id + ' can be skipped for a bleed');
  for (const id of ['bleed-prepare', 'master-bleed', 'bleed-first', 'bleed-rest']) ok(/no pipe, hose or bleed screw/.test(step(id).skipIf), id + ' can be skipped when nothing was opened');
  ok(!step('inspect').skipIf && !step('finish').skipIf, 'first and last steps always apply');
  ok(/driver's side/.test(text('bleed-first')) && /front caliper/.test(text('bleed-first')), 'front, driver\'s side first');
  ok(/pedal held fully down, tighten the bleed screw/.test(text('bleed-first')), 'screw closed with the pedal down');
  ok(/other front caliper/.test(text('bleed-rest')) && /rear caliper/.test(text('bleed-rest')), 'other front, then rears');
  ok(/never fall below MIN/.test(text('bleed-prepare')), 'reservoir kept above MIN');
  ok(/new brake fluid/.test(text('pistons-back')), 'pistons cleaned with new brake fluid');
  ok(/new split pins/.test(text('pads-in')), 'new split pins');
  ok(j.safety.some((s) => /Never reuse fluid/.test(s)), 'no reuse of bled fluid');
  ok(j.safety.some((s) => /Nobody presses the brake pedal while pads are out/.test(s)), 'pedal left alone with pads out');
  for (const v of ['brake-bleed-screw-torque', 'brake-fluid-grade', 'brake-pad-min-thickness', 'wheel-nut-torque', 'brake-fluid-bleed-quantity']) ok(JSON.stringify(j).includes('[[' + v + ']]'), v + ' is a placeholder');
  equal(step('bleed-first').diagram.id, 'brake-bleed');
});

test('the brake job is honest about what is not carried', () => {
  const j = kb.jobs.get('brakes');
  for (const id of ['brake-pad-pins', 'split-pins', 'bleed-hose']) equal(kb.inventory.get(id).carried, false, id);
  for (const id of ['brake-pads-front', 'brake-pads-rear', 'dot4', 'brake-hose']) equal(kb.inventory.get(id).carried, true, id);
  const branches = Object.values(j.stuck).filter(Array.isArray).flat();
  for (const id of ['brake-pad-pins', 'split-pins', 'bleed-hose', 'dot4']) ok(branches.some((b) => b.for === id), 'a way forward without ' + id);
  ok(/Measure the used spare pads/.test(j.vehicleNote), 'used spares are to be measured');
  ok(/no ABS/.test(j.vehicleNote), 'no ABS');
  ok(branches.some((b) => b.kind === 'stop' && /No heat/.test(b.title)), 'no heat on brake parts');
});

test('the words added for the last batch are found in their own steps', () => {
  const ids = (lines) => stuck.termsIn(kb.glossary, lines).map((t) => t.id);
  const got = ids(['Check the A-frame ball joint and the lower link bushes.', 'Mark the sliding joint and each yoke.', 'A needle roller has fallen across the bearing cup.', 'Engage the diff lock.', 'Remove the filler and level plug.', 'Pull out the split pin and the anti-rattle spring.', 'Check the axle breather.']);
  for (const id of ['a-frame-ball-joint', 'lower-link', 'sliding-joint', 'yoke', 'needle-rollers', 'bearing-cup', 'diff-lock', 'level-plug', 'split-pin', 'anti-rattle-spring', 'breather']) ok(got.includes(id), id);
  ok(kb.glossary.size >= 247, 'glossary has ' + kb.glossary.size + ' words');
});

/* ---------- stage 7: notes and the job summary ---------- */

const aNote = (extra = {}) => ({ ...emptyNote('dx:now'), ...extra });
const NOW = new Date(2026, 11, 28, 9, 30).getTime();

test('a note id says what the note belongs to', () => {
  equal(noteId('job', 'fuel-filter'), 'job:fuel-filter');
  equal(emptyNote('job:fuel-filter').jobId, 'fuel-filter');
  equal(emptyNote('dx:now').jobId, null);
});

test('a damaged saved note is made safe to use', () => {
  const note = tidyNote('dx:now', { established: 5, lines: [{ text: 'ok', at: 1 }, 'junk', null], photos: 'x', snapshot: [] });
  equal(note.established, '');
  equal(note.lines.length, 1);
  equal(note.photos, []);
  equal(note.snapshot, null);
  ok(!noteHasContent(tidyNote('dx:now', null)), 'an empty note has no content');
  ok(noteHasContent(note), 'a note with one line has content');
});

test('the summary of a diagnosis carries symptoms, answers, tests and ruled-out causes', () => {
  const fault = [...kb.faults.values()][0];
  const cause = fault.causes[0];
  const symptom = Object.keys(cause.fits)[0];
  const s = session({ symptoms: [symptom], text: 'it died on a hill', tests: { [fault.id + '/' + cause.id]: 'fail' } });
  const facts = diagnosisFacts(kb, s);
  equal(facts.kind, 'dx');
  ok(facts.symptoms.includes(kb.symptoms.get(symptom).label), 'symptom label is in the facts');
  equal(facts.tests, [{ title: cause.title, result: 'fail' }]);
  const text = buildSummary({ note: aNote({ established: 'Fuel reaches the pump\nBattery is good', ruledOut: 'Not the filter', question: 'What next?' }), facts, vehicle: kb.vehicle, mode: 'bush', now: NOW });
  for (const part of ['LAND ROVER DEFENDER 110 300Tdi: JOB SUMMARY', 'Written 28 Dec 2026', 'VEHICLE', 'SYMPTOMS', 'In my words: it died on a hill', 'ESTABLISHED', '- Fuel reaches the pump', '- Battery is good', 'fault found', 'RULED OUT', '- Not the filter', 'MY QUESTION', 'What next?', 'limited tools and spares']) {
    ok(text.includes(part), 'summary should contain: ' + part);
  }
  ok(text.includes(kb.symptoms.get(symptom).label), 'symptom label is in the text');
});

test('the summary never invents a question and asks for figures to be confirmed', () => {
  const text = buildSummary({ note: aNote(), facts: null, vehicle: null, mode: 'workshop', now: NOW });
  ok(text.includes('What should I check or do next?'), 'default question');
  ok(text.includes('confirm in the workshop manual'), 'asks for figures to be marked');
  ok(text.includes('access to a workshop'), 'workshop mode wording');
  ok(!text.includes('VEHICLE'), 'no vehicle section when no vehicle is given');
  ok(!text.includes('SYMPTOMS'), 'no symptoms section for a loose note');
});

test('the summary leaves out the VIN and the photos themselves', () => {
  const note = aNote({ photos: [{ id: 'p1', caption: 'Wet patch under the pump', stepLabel: 'Step 2', at: NOW }, { id: 'p2', caption: '', at: NOW }] });
  const text = buildSummary({ note, facts: null, vehicle: kb.vehicle, now: NOW });
  ok(text.includes('2 on my phone, not attached here.'), 'photo count');
  ok(text.includes('Step 2: Wet patch under the pump'), 'caption with its step');
  ok(!/\bVIN\b[^\n]*[A-HJ-NPR-Z0-9]{17}/.test(text), 'no 17-character VIN');
  ok(!/base64|data:image/.test(text), 'no picture data');
});

test('the summary of a job says what is done, where you are and where you stopped', () => {
  const job = kb.jobs.get('fuel-filter') || [...kb.jobs.values()][0];
  const progress = run.normalise(job, run.emptyProgress(job.id));
  run.start(job, progress, 1000);
  run.tick(job, progress, 0, 2000);
  run.visit(job, progress, 1, 3000);
  run.addStuckNote(job, progress, 1, 'Bowl will not unscrew', NOW, 'seized');
  run.block(job, progress, 1, 'seized', NOW);
  const rows = [{ name: 'Strap wrench', have: false }, { name: 'Rag', have: true }, { name: 'Drain tray', have: null }];
  const facts = jobFacts(job, progress, rows);
  equal(facts.done.map((d) => d.n), [1]);
  equal(facts.missing, ['Strap wrench']);
  equal(facts.unanswered, ['Drain tray']);
  equal(facts.blocked.n, 2);
  const text = buildSummary({ note: emptyNote('job:' + job.id), facts, vehicle: null, now: NOW });
  for (const part of ['Job: ' + job.title, 'In progress: 1 of ' + job.steps.length + ' steps done', 'STEPS DONE', '1. ' + job.steps[0].title, 'STEPS STILL TO DO', 'WHERE I AM STUCK', 'Stopped at step 2', 'Bowl will not unscrew', 'I do NOT have: Strap wrench.']) {
    ok(text.includes(part), 'summary should contain: ' + part);
  }
});

test('pasted answers and dated notes go into the summary in order', () => {
  const note = aNote({ lines: [{ text: 'Bled the filter', at: NOW, stepLabel: 'Step 3: bleed' }], answers: [{ text: 'Check   the\nlift pump', at: NOW }] });
  const text = buildSummary({ note, now: NOW });
  ok(text.includes('- 28 Dec 2026, Step 3: bleed: Bled the filter'), 'dated note line');
  ok(text.includes('- 28 Dec 2026: Check the lift pump'), 'answer on one line');
  ok(text.indexOf('MY NOTES') < text.indexOf('ANSWERS I ALREADY HAVE'), 'notes come before answers');
  ok(text.indexOf('ANSWERS I ALREADY HAVE') < text.indexOf('MY QUESTION'), 'question comes last');
});

test('a photo is shrunk to fit and never enlarged', () => {
  equal(fitInside(4000, 3000, 1600), { width: 1600, height: 1200 });
  equal(fitInside(3000, 4000, 1600), { width: 1200, height: 1600 });
  equal(fitInside(800, 600, 1600), { width: 800, height: 600 });
  equal(fitInside(0, 600, 1600), { width: 0, height: 0 });
});

/* ---------- stage 7: the service log ---------- */

const entry = (extra) => ({ ...slog.emptyEntry(NOW), title: 'Engine oil and filter', date: '2026-12-01', ...extra });

test('dates and odometer readings are read as typed', () => {
  ok(slog.isDate('2026-12-28') && !slog.isDate('2026-13-01') && !slog.isDate('28/12/2026') && !slog.isDate('2026-02-30'), 'dates');
  equal(slog.today(NOW), '2026-12-28');
  equal(slog.daysBetweenDates('2026-12-28', '2027-01-04'), 7);
  equal(slog.parseDistance('245,300'), 245300);
  equal(slog.parseDistance('245 300'), 245300);
  equal(slog.parseDistance(''), null);
  ok(Number.isNaN(slog.parseDistance('about 245k')), 'nonsense is not a number');
  equal(slog.showDistance(245300), '245,300');
});

test('a log entry with a mistake is refused in plain words', () => {
  equal(slog.entryProblems(entry({ odo: 245000, dueOdo: 255000, dueDate: '2027-06-01' })), []);
  ok(slog.entryProblems(entry({ title: ' ' })).some((p) => /what was done/i.test(p)), 'title needed');
  ok(slog.entryProblems(entry({ odo: 245000, dueOdo: 240000 })).some((p) => /higher reading/.test(p)), 'due reading must be higher');
  ok(slog.entryProblems(entry({ dueDate: '2026-11-01' })).some((p) => /later than/.test(p)), 'due date must be later');
  ok(slog.entryProblems(entry({ odo: NaN })).some((p) => /must be a number/.test(p)), 'bad reading');
});

test('the log has no reminder unless you set one', () => {
  ok(!slog.hasReminder(entry({ odo: 245000 })), 'no due reading or date means no reminder');
  equal(slog.dueList([entry({ odo: 245000 })], 250000, '2026-12-28', 'km'), []);
});

test('what is due is sorted: overdue, then soon, then later', () => {
  const entries = [
    entry({ id: 'a', title: 'Later', dueOdo: 260000 }),
    entry({ id: 'b', title: 'Soon by distance', dueOdo: 250800 }),
    entry({ id: 'c', title: 'Overdue by date', dueDate: '2026-12-20' }),
    entry({ id: 'd', title: 'Soon by date', dueDate: '2027-01-10' }),
    entry({ id: 'e', title: 'Overdue by distance', dueOdo: 249000 }),
    entry({ id: 'f', title: 'Dismissed', dueOdo: 100, dueClosed: true })
  ];
  const due = slog.dueList(entries, 250000, '2026-12-28', 'km');
  equal(due.map((d) => d.level), ['overdue', 'overdue', 'soon', 'soon', 'later']);
  ok(!due.some((d) => d.entry.id === 'f'), 'a dismissed reminder is not listed');
  const byId = (id) => due.find((d) => d.entry.id === id);
  ok(/overdue by 1,000 km/.test(byId('e').detail), byId('e').detail);
  ok(/overdue by 8 days/.test(byId('c').detail), byId('c').detail);
  ok(/800 km to go/.test(byId('b').detail), byId('b').detail);
  ok(/13 days to go/.test(byId('d').detail), byId('d').detail);
});

test('a reminder by reading still shows when the odometer is not known', () => {
  const due = slog.dueList([entry({ dueOdo: 260000 })], null, '2026-12-28', 'miles');
  equal(due.length, 1);
  equal(due[0].level, 'later');
  ok(/set the odometer reading/.test(due[0].detail), due[0].detail);
});

test('the reminder text can be different from the work done', () => {
  const due = slog.dueList([entry({ dueDate: '2027-03-01', dueNote: 'Check the level again' })], null, '2026-12-28');
  equal(due[0].what, 'Check the level again');
});

test('the latest reading is the highest one known', () => {
  equal(slog.latestReading([entry({ odo: 245000 }), entry({ odo: 247500 })], { value: 246000 }), 247500);
  equal(slog.latestReading([entry({ odo: 245000 })], { value: 251000 }), 251000);
  equal(slog.latestReading([], { value: null }), null);
});

test('logging a job again closes the older reminder for it', () => {
  const old = entry({ id: 'old', jobId: 'engine-oil', dueOdo: 255000 });
  const other = entry({ id: 'other', jobId: 'fuel-filter', dueOdo: 255000 });
  const later = entry({ id: 'later', jobId: 'engine-oil', date: '2027-02-01', dueOdo: 270000 });
  const saved = entry({ id: 'new', jobId: 'engine-oil', date: '2026-12-28', odo: 254000, dueOdo: 264000 });
  const changed = slog.closeOlderReminders([old, other, later, saved], saved);
  equal(changed.map((e) => e.id), ['old']);
  ok(old.dueClosed && !other.dueClosed && !later.dueClosed && !saved.dueClosed, 'only the older one for the same job closes');
  const source = entry({ id: 'src', dueDate: '2027-01-01' });
  equal(slog.closeOlderReminders([source], entry({ id: 'n2', closes: 'src', date: '2026-12-28' })).map((e) => e.id), ['src']);
});

test('log entries are listed newest first', () => {
  const list = slog.sortEntries([entry({ id: '1', date: '2026-01-01' }), entry({ id: '2', date: '2026-12-01', createdAt: 5 }), entry({ id: '3', date: '2026-12-01', createdAt: 9 })]);
  equal(list.map((e) => e.id), ['3', '2', '1']);
});

/* ---------- stage 7: backup ---------- */

const photoBytes = new Uint8Array([0, 1, 2, 250, 251, 252, 253, 254, 255, 13, 10]);
const sampleStores = () => ({
  settings: [{ id: 'mode', value: 'bush' }],
  vehicle: [{ id: 'mine', vin: 'SALLDHMF8TA000000', updatedAt: 10 }],
  jobNotes: [{ id: 'job:fuel-filter', established: 'Fuel reaches the pump', updatedAt: 20 }],
  progress: [{ id: 'fuel-filter', at: 2, updatedAt: 20 }],
  serviceLog: [{ id: 'log:1', title: 'Oil', updatedAt: 30 }],
  verifiedValues: [{ id: 'wheel-nut-torque', value: 'typed by me', verifiedAt: 40 }],
  inventory: [],
  customContent: [],
  photos: [{ id: 'photo:1', noteId: 'job:fuel-filter', type: 'image/jpeg', data: photoBytes.buffer, createdAt: 50 }]
});

test('photo data survives the trip to text and back', () => {
  const text = backup.bytesToBase64(photoBytes.buffer);
  ok(/^[A-Za-z0-9+/]+=*$/.test(text), 'is base64');
  equal([...backup.base64ToBytes(text)], [...photoBytes]);
  const big = new Uint8Array(100000).map((_, i) => i % 251);
  equal(backup.base64ToBytes(backup.bytesToBase64(big)).length, 100000);
});

test('a backup file round-trips through JSON with nothing lost', () => {
  const file = backup.buildBackup(sampleStores(), { appVersion: '1.0.0', now: NOW });
  equal(file.app, 'd110-guide');
  equal(file.counts.photos, 1);
  const checked = backup.checkBackup(JSON.stringify(file));
  equal(checked.problems, []);
  ok(checked.ok, 'file is accepted');
  equal(checked.counts.jobNotes, 1);
  equal(checked.appVersion, '1.0.0');
  equal(checked.exportedAt, NOW);
  equal(checked.stores.jobNotes[0].established, 'Fuel reaches the pump');
  equal([...backup.base64ToBytes(checked.stores.photos[0].data)], [...photoBytes]);
});

test('a backup without photos says so and keeps everything else', () => {
  const file = backup.buildBackup(sampleStores(), { includePhotos: false, now: NOW });
  equal(file.counts.photos, 0);
  const checked = backup.checkBackup(file);
  ok(checked.ok, 'accepted');
  equal(checked.photosIncluded, false);
  ok(checked.notes.some((n) => /without photos/.test(n)), 'note about photos');
  equal(checked.counts.serviceLog, 1);
});

test('a file that is not a backup is refused before anything is written', () => {
  ok(!backup.checkBackup('{ not json').ok, 'broken JSON');
  ok(/cannot be read/.test(backup.checkBackup('{ not json').problems[0]), 'says why');
  ok(!backup.checkBackup('[]').ok, 'a list');
  ok(backup.checkBackup({ app: 'something-else', format: 1, stores: {} }).problems.some((p) => /not made by/.test(p)), 'another app');
  ok(backup.checkBackup({ app: 'd110-guide', format: 99, stores: {} }).problems.some((p) => /newer version/.test(p)), 'newer format');
  ok(backup.checkBackup({ app: 'd110-guide', format: 1 }).problems.some((p) => /stores/.test(p)), 'no stores');
  ok(backup.checkBackup({ app: 'd110-guide', format: 1, stores: {} }).problems.some((p) => /empty/.test(p)), 'empty');
});

test('damaged records in a backup are left out and reported', () => {
  const file = backup.buildBackup(sampleStores(), { now: NOW });
  file.stores.jobNotes.push({ noId: true }, 'junk');
  file.stores.photos.push({ id: 'photo:bad', data: 'not base64 !!' });
  file.stores.somethingNew = [{ id: 'x' }];
  const checked = backup.checkBackup(file);
  ok(checked.ok, 'the good records are still usable');
  equal(checked.counts.jobNotes, 1);
  equal(checked.counts.photos, 1);
  ok(checked.notes.some((n) => /2 records in "job notes"/.test(n)), 'dropped notes reported');
  ok(checked.notes.some((n) => /1 record in "photos"/.test(n)), 'dropped photo reported');
  ok(checked.notes.some((n) => /somethingNew/.test(n)), 'unknown section reported');
});

test('merging keeps the newer copy of each record', () => {
  const here = [{ id: 'a', updatedAt: 10, v: 'here' }, { id: 'b', updatedAt: 50, v: 'here' }, { id: 'c', verifiedAt: 5, v: 'here' }];
  const file = [{ id: 'a', updatedAt: 20, v: 'file' }, { id: 'b', updatedAt: 40, v: 'file' }, { id: 'c', verifiedAt: 5, v: 'file' }, { id: 'd', v: 'file' }];
  const merged = backup.mergeRecords(here, file);
  equal([merged.added, merged.replaced, merged.kept], [1, 1, 2]);
  equal(merged.write.map((r) => r.id).sort(), ['a', 'd']);
});

test('the backup file name carries the date and time', () => {
  equal(backup.fileName(NOW), 'defender-guide-backup-2026-12-28-0930.json');
});

test('the backup covers every store that holds something you typed', () => {
  for (const name of ['jobNotes', 'progress', 'serviceLog', 'verifiedValues', 'photos', 'customContent', 'vehicle', 'inventory', 'settings']) {
    ok(backup.BACKUP_STORES.includes(name), name + ' is backed up');
    ok(backup.STORE_LABEL[name], name + ' has a plain name');
  }
  ok(!backup.BACKUP_STORES.includes('meta'), 'device housekeeping is not backed up');
});

/* ---------- stage 7: faults and jobs of your own ---------- */

const faultDraft = (extra = {}) => ({
  ...custom.emptyFaultDraft(), id: 'my-rear-door-will-not-latch', title: 'Rear door will not latch', summary: 'The rear door swings open.',
  why: 'The striker has moved.', symptoms: [[...kb.symptoms.keys()][0]], keywords: 'door, latch, rear door open', safety: 'Chock the wheels.',
  testSteps: 'Close the door slowly.\nWatch where the latch meets the striker.', testPass: 'The latch meets the striker squarely.', testFail: 'The latch hits above or below the striker.',
  testMinutes: '5', needs: 'Torch', bushAchieves: 'Keeps the door shut.', bushSteps: 'Tie the door shut with a ratchet strap.', bushLasts: 'Until the next stop.',
  bushRisks: 'The strap can chafe the paint.', bushSpeed: 'Normal road speed', bushDistance: 'Any', workshopSummary: 'Move the striker.', workshopSteps: 'Slacken the striker.\nMove it.\nTighten it.', garage: 'Rear door striker needs adjusting.',
  ...extra
});
const jobDraft = (extra = {}) => ({
  ...custom.emptyJobDraft(), id: 'my-change-the-cab-air-filter', title: 'Change the cab air filter', summary: 'Fit a clean filter.', minutes: '20', difficulty: '1',
  safety: 'Engine off.', needs: 'Screwdriver', before: 'Park in the shade.',
  steps: [{ ...custom.emptyStepDraft(1), title: 'Remove the cover', do: 'Undo the two screws.\nLift the cover.', expect: 'The cover lifts off.', mistake: 'A screw drops into the vent.' },
    { ...custom.emptyStepDraft(2), title: 'Swap the filter', do: 'Lift out the old filter.', expect: 'The new one sits flat.', mistake: 'The filter is upside down.', warning: 'Dust: do not breathe it in.' }],
  checks: 'Air flows from the vents.', noBush: true, noBushWhy: 'Not needed: the vehicle can be driven without it.', garage: 'Cab air filter needs changing.',
  ...extra
});

test('an id for an entry of your own is made from its title and never clashes', () => {
  equal(custom.slug('Rear door lock sticks!'), 'my-rear-door-lock-sticks');
  equal(custom.slug('   '), 'my-entry');
  ok(custom.slug('x'.repeat(200)).length <= 43, 'long titles are cut');
  equal(custom.freeId('Fuel filter', (id) => id === 'my-fuel-filter'), 'my-fuel-filter-2');
  equal(custom.freeId('Fuel filter', () => false), 'my-fuel-filter');
  equal(custom.recordId('fault', 'my-x'), 'fault/my-x');
});

test('an empty form is refused with a list of what is missing', () => {
  const fault = custom.draftProblems(custom.emptyFaultDraft());
  ok(fault.includes('Give it a title.') && fault.includes('Give at least one safety warning.'), 'title and safety are required');
  ok(fault.some((p) => /Bush fix/.test(p)), 'a bush fix or "no safe bush option" is required');
  const job = custom.draftProblems(custom.emptyJobDraft());
  ok(job.some((p) => /^Step 1: /.test(p)), 'step problems name the step');
  ok(custom.draftProblems({ ...custom.emptyFaultDraft(), noBush: true }).includes('No safe bush option: say why not.'), 'no bush option needs a reason');
  equal(custom.draftProblems(faultDraft()), []);
  equal(custom.draftProblems(jobDraft()), []);
});

test('a fault made with the form passes the same checks as a content file', () => {
  const doc = custom.buildFault(faultDraft());
  equal(validate(doc, SCHEMAS['fault/1']), []);
  equal(doc.causes[0].quickTest.ifFail, 'supports');
  equal(custom.buildFault(faultDraft({ testSure: true })).causes[0].quickTest.ifFail, 'confirms');
  ok(doc.causes[0].bush && !doc.causes[0].noSafeBush, 'has a bush fix');
  const none = custom.buildFault(faultDraft({ noBush: true, noBushWhy: 'Do not drive with the door open.' }));
  equal(validate(none, SCHEMAS['fault/1']), []);
  ok(none.causes[0].noSafeBush && !none.causes[0].bush, 'no safe bush option');
});

test('a job made with the form passes the same checks as a content file', () => {
  const doc = custom.buildJob(jobDraft());
  equal(validate(doc, SCHEMAS['job/1']), []);
  equal(doc.steps.length, 2);
  equal(doc.steps[1].warning, 'Dust: do not breathe it in.');
  ok(doc.steps.every((step) => step.stuck.ifStop && step.explain.breakdown.length >= 2), 'every step has stop advice and a breakdown');
  ok(doc.noSafeBush, 'carries the "no safe bush option" reason');
});

test('entries of your own load next to the built-in content and are marked as yours', () => {
  const files = [...realFiles(),
    { name: 'Your own fault: Rear door will not latch', data: custom.build(faultDraft()), custom: true },
    { name: 'Your own job: Change the cab air filter', data: custom.build(jobDraft()), custom: true }];
  const built = buildKnowledgeBase(files);
  equal(built.problems.filter((p) => p.level === 'error'), []);
  equal(built.kb.own, { faults: 1, jobs: 1 });
  ok(built.kb.faults.get('my-rear-door-will-not-latch').custom, 'fault is marked');
  ok(built.kb.jobs.get('my-change-the-cab-air-filter').custom, 'job is marked');
  equal(built.kb.faults.size, kb.faults.size + 1);
  equal(built.kb.files.listed, kb.files.listed);
  equal(built.problems.filter((p) => /^Your own/.test(p.file || p.name || '')), []);
  ok(!kb.faults.get([...kb.faults.keys()][0]).custom, 'built-in faults are not marked');
  equal(kb.own, { faults: 0, jobs: 0 });
});

test('a fault of your own is found by Diagnose from its symptom and from its keywords', () => {
  const draft = faultDraft();
  const built = buildKnowledgeBase([...realFiles(), { name: 'Your own fault: door', data: custom.build(draft), custom: true }]).kb;
  const bySymptom = rank(built, session({ symptoms: draft.symptoms }));
  ok(keys(bySymptom.causes).includes('my-rear-door-will-not-latch/cause'), 'found from the chip');
  const byWords = rank(built, session({ text: 'rear door open and will not latch' }));
  ok(keys(byWords.causes).includes('my-rear-door-will-not-latch/cause'), 'found from typed words');
});

test('an entry of your own cannot replace a built-in entry or break the guide', () => {
  const clash = custom.build(faultDraft({ id: [...kb.faults.keys()][0] }));
  const built = buildKnowledgeBase([...realFiles(), { name: 'Your own fault: clash', data: clash, custom: true }]);
  ok(built.problems.some((p) => p.level === 'error'), 'the clash is reported');
  equal(built.kb.faults.size, kb.faults.size);
  ok(!built.kb.faults.get([...kb.faults.keys()][0]).custom, 'the built-in entry is kept');
  const broken = buildKnowledgeBase([...realFiles(), { name: 'Your own fault: broken', data: { schema: 'fault/1', id: 'my-broken' }, custom: true }]);
  equal(broken.kb.faults.size, kb.faults.size);
  ok(broken.problems.some((p) => p.level === 'error'), 'the broken entry is reported');
  const wrongKind = buildKnowledgeBase([...realFiles(), { name: 'Your own: glossary', data: { schema: 'glossary/1', terms: [] }, custom: true }]);
  ok(wrongKind.problems.some((p) => /must be a fault or a job/.test(p.message || p.text || JSON.stringify(p))), 'only faults and jobs can be added');
});

test('the figures a step refers to are listed once each, in order', () => {
  equal(figureIds({ a: 'Tighten to [[wheel-nut-torque]].', b: ['Check [[brake-fluid-grade]] and [[wheel-nut-torque]] again.'], c: { d: 'No figure here.' } }), ['wheel-nut-torque', 'brake-fluid-grade']);
  equal(figureIds({ a: 'Nothing' }), []);
  const job = kb.jobs.get('brake-pads') || [...kb.jobs.values()].find((j) => figureIds(j).length);
  ok(figureIds(job).every((id) => kb.values.has(id)), 'every figure a job names is in the figures list');
});

test('every figure in the guide is still unverified in the content files', () => {
  ok([...kb.values.values()].every((v) => v.value === null), 'no figure is stored in content');
  equal(kb.values.size, 130);
});

/* ---------- report ---------- */

console.log('\nDefender field guide tests\n');
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.ok ? '' : '\n      ' + r.detail}`);
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed} passed, ${failed} failed\n`);
process.exit(failed ? 1 : 0);
