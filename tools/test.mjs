#!/usr/bin/env node
/*
  Tests for the parts of the guide that make decisions: the content checker,
  the word matching and the ranking of causes.

  Run from the guide folder:   node tools/test.mjs
  Needs Node.js 18 or newer. No packages to install. Exit code 0 means all passed.
*/

import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validate, editDistance } from '../js/validate.js';
import { SCHEMAS } from '../js/schema.js';
import { buildKnowledgeBase } from '../js/kb.js';
import { rank, emptySession, detectSymptoms, tokens, wordsMatch, phraseScore } from '../js/diagnose.js';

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
const realFiles = () => index.files.map((name) => ({ name, data: read(name) }));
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
  ok(keys(result.causes).includes('air-in-fuel/stop-solenoid-closed'));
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
  ok(!keys(result.causes).includes('air-in-fuel/slow-cranking'));
  ok(keys(result.ruledOut).includes('air-in-fuel/slow-cranking'));
});

test('an answer can confirm a cause, and it goes to the top', () => {
  const result = rank(kb, session({ symptoms: ['cranks-no-start'], answers: { 'solenoid-clicks': 'no' } }));
  equal(result.causes[0].key, 'air-in-fuel/stop-solenoid-closed');
  equal(result.causes[0].band, 'confirmed');
});

test('answers re-rank: black smoke moves the boost leak above the lift pump', () => {
  const before = rank(kb, session({ symptoms: ['power-loss-top'], sort: 'likely' }));
  const after = rank(kb, session({ symptoms: ['power-loss-top'], sort: 'likely', answers: { 'black-smoke-with-power-loss': 'yes' } }));
  const pos = (result, key) => keys(result.causes).indexOf(key);
  ok(pos(before, 'lift-pump/pump-worn') < pos(before, 'lift-pump/boost-leak-not-fuel'), 'before');
  ok(pos(after, 'lift-pump/boost-leak-not-fuel') < pos(after, 'lift-pump/pump-worn'), 'after');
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
  const key = 'air-in-fuel/slow-cranking';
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
  ok(keys(result.causes).includes('air-in-fuel/stop-solenoid-closed'));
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

/* ---------- report ---------- */

console.log('\nDefender field guide tests\n');
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.ok ? '' : '\n      ' + r.detail}`);
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed} passed, ${failed} failed\n`);
process.exit(failed ? 1 : 0);
