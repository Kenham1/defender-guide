/*
  Your own faults and jobs, added with the in-app form (More, Add my own fault or job).

  The form keeps a simple "draft" (the boxes you filled in). The functions here
  turn a draft into a full fault or job in exactly the same shape as the files
  in content/faults and content/jobs, so it is checked by the same rules and
  shown by the same screens. "Copy as JSON" gives you that file, ready to paste
  into the content folder on a laptop.

  No screen code and no storage here, so it can be tested on its own.
*/

export const COMMONNESS_WORDS = ['very common', 'common', 'occasional', 'rare'];

export function lines(text) {
  return String(text || '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
}

/* "Rear door lock sticks!" -> "my-rear-door-lock-sticks" */
export function slug(text) {
  const words = String(text || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return 'my-' + (words.slice(0, 40).replace(/-+$/g, '') || 'entry');
}

/* An id that no built-in entry and no other entry of yours uses. "taken" is a function: id -> true if in use. */
export function freeId(title, taken) {
  const base = slug(title);
  if (!taken(base)) return base;
  for (let n = 2; n < 500; n += 1) if (!taken(`${base}-${n}`)) return `${base}-${n}`;
  return `${base}-${Date.now().toString(36)}`;
}

const BUSH_DRAFT = {
  noBush: false, noBushWhy: '',
  bushAchieves: '', bushSteps: '', bushLasts: '', bushRisks: '', bushSpeed: '', bushDistance: ''
};

export function emptyFaultDraft() {
  return {
    kind: 'fault', id: '', title: '', cause: '', system: 'engine', summary: '', why: '',
    symptoms: [], keywords: '', commonness: 'occasional', safety: '',
    testSteps: '', testPass: '', testFail: '', testMinutes: '10', testDifficulty: '2', testSure: false, needs: '',
    fieldFix: 'temporary', ...BUSH_DRAFT,
    workshopSummary: '', workshopSteps: '', garage: ''
  };
}

export function emptyStepDraft(n) {
  return { id: 's' + n, title: '', do: '', expect: '', mistake: '', warning: '', ifStop: '' };
}

export function emptyJobDraft() {
  return {
    kind: 'job', id: '', title: '', system: 'engine', summary: '', minutes: '60', difficulty: '3',
    safety: '', needs: '', before: '', steps: [emptyStepDraft(1)], nextStep: 2,
    checks: '', ifNot: '', ...BUSH_DRAFT, garage: ''
  };
}

const whole = (text) => (/^\d+$/.test(String(text).trim()) ? Number(String(text).trim()) : NaN);

function bushProblems(draft, out) {
  if (draft.noBush) {
    if (!draft.noBushWhy.trim()) out.push('No safe bush option: say why not.');
    return;
  }
  if (!draft.bushAchieves.trim()) out.push('Bush fix: say what it achieves.');
  if (!lines(draft.bushSteps).length) out.push('Bush fix: give at least one step.');
  if (!draft.bushLasts.trim()) out.push('Bush fix: say how long it should last.');
  if (!lines(draft.bushRisks).length) out.push('Bush fix: give at least one risk.');
  if (!draft.bushSpeed.trim()) out.push('Bush fix: give a maximum safe speed.');
  if (!draft.bushDistance.trim()) out.push('Bush fix: give a maximum safe distance.');
}

/* What is still missing from a draft, in plain words. An empty list means it can be built. */
export function draftProblems(draft) {
  const out = [];
  if (!draft.title.trim()) out.push('Give it a title.');
  if (!lines(draft.safety).length) out.push('Give at least one safety warning.');
  if (draft.kind === 'fault') {
    if (!draft.summary.trim()) out.push('Say what goes wrong.');
    if (!draft.why.trim()) out.push('Say why it happens.');
    if (!draft.symptoms.length && !lines(draft.keywords.replace(/,/g, '\n')).length) out.push('Pick at least one symptom, or give at least one keyword, or Diagnose can never find it.');
    if (!lines(draft.testSteps).length) out.push('Quick test: give at least one step.');
    if (!draft.testPass.trim()) out.push('Quick test: say what you see if this is not the cause.');
    if (!draft.testFail.trim()) out.push('Quick test: say what you see if this is the cause.');
    if (!(whole(draft.testMinutes) >= 1)) out.push('Quick test: minutes must be a whole number, 1 or more.');
    if (!draft.workshopSummary.trim()) out.push('Say what the proper repair is.');
    if (!draft.garage.trim()) out.push('Say what to tell a garage.');
  } else {
    if (!draft.summary.trim()) out.push('Say what the job is for.');
    if (!(whole(draft.minutes) >= 1)) out.push('Time: minutes must be a whole number, 1 or more.');
    if (!draft.steps.length) out.push('Add at least one step.');
    draft.steps.forEach((step, i) => {
      const where = `Step ${i + 1}: `;
      if (!step.title.trim()) out.push(where + 'give it a title.');
      if (!lines(step.do).length) out.push(where + 'say what to do.');
      if (!step.expect.trim()) out.push(where + 'say what you should see or feel.');
      if (!step.mistake.trim()) out.push(where + 'say what a mistake looks like.');
    });
    if (!lines(draft.checks).length) out.push('Give at least one check that shows the job worked.');
    if (!draft.garage.trim()) out.push('Say what to tell a garage.');
  }
  bushProblems(draft, out);
  return out;
}

/* ---------- the parts every entry needs but the form does not ask for ---------- */

const OWN = 'This is your own entry.';

function explainFor(doLines, simpler, why) {
  const breakdown = doLines.length >= 2 ? doLines : [...doLines, 'Check the result before you move on.'];
  return {
    simpler: [simpler || `${OWN} No simpler wording has been written for it.`],
    breakdown,
    why: why || `${OWN} No reason has been written for it.`
  };
}

const UNEXPECTED = [{
  kind: 'stop',
  title: 'Stop and work out what is different',
  steps: [
    'Stop. Do not force anything.',
    'Compare what you see with your own notes and with the workshop manual.',
    'If you cannot explain what you see, get a mechanic.'
  ],
  unsafe: 'Carrying on when something is not as you expected can cause damage or injury.'
}];

function bushPart(draft) {
  if (draft.noBush) return { noSafeBush: draft.noBushWhy.trim() };
  return {
    bush: {
      achieves: draft.bushAchieves.trim(),
      steps: lines(draft.bushSteps),
      lastsFor: draft.bushLasts.trim(),
      risks: lines(draft.bushRisks),
      maxSpeed: draft.bushSpeed.trim(),
      maxDistance: draft.bushDistance.trim()
    }
  };
}

const optional = (key, value) => (Array.isArray(value) ? (value.length ? { [key]: value } : {}) : (String(value || '').trim() ? { [key]: String(value).trim() } : {}));

/* A draft that passes draftProblems -> a fault in the shape of content/faults/*.json */
export function buildFault(draft) {
  const fits = {};
  for (const id of draft.symptoms) fits[id] = 'often';
  const keywords = lines(draft.keywords.replace(/,/g, '\n'));
  const testSteps = lines(draft.testSteps);
  const workshopSteps = lines(draft.workshopSteps);
  return {
    schema: 'fault/1',
    id: draft.id,
    title: draft.title.trim(),
    system: draft.system,
    summary: draft.summary.trim(),
    safety: lines(draft.safety),
    causes: [{
      id: 'cause',
      title: (draft.cause || draft.title).trim(),
      commonness: COMMONNESS_WORDS.includes(draft.commonness) ? draft.commonness : 'occasional',
      fits,
      ...optional('keywords', keywords),
      why: draft.why.trim(),
      quickTest: {
        steps: testSteps,
        pass: draft.testPass.trim(),
        fail: draft.testFail.trim(),
        ifPass: draft.testSure ? 'rulesOut' : 'weakens',
        ifFail: draft.testSure ? 'confirms' : 'supports',
        difficulty: Math.min(5, Math.max(1, whole(draft.testDifficulty) || 2)),
        minutes: whole(draft.testMinutes),
        ...optional('also', lines(draft.needs))
      },
      fieldFix: ['yes', 'temporary', 'no'].includes(draft.fieldFix) ? draft.fieldFix : 'temporary',
      ...bushPart(draft),
      workshop: {
        summary: draft.workshopSummary.trim(),
        ...optional('steps', workshopSteps),
        garage: draft.garage.trim()
      },
      explain: explainFor(testSteps, '', draft.why.trim()),
      stuck: { unexpected: UNEXPECTED }
    }],
    questions: []
  };
}

/* A draft that passes draftProblems -> a job in the shape of content/jobs/*.json */
export function buildJob(draft) {
  return {
    schema: 'job/1',
    id: draft.id,
    title: draft.title.trim(),
    summary: draft.summary.trim(),
    system: draft.system,
    minutes: whole(draft.minutes),
    difficulty: Math.min(5, Math.max(1, whole(draft.difficulty) || 3)),
    safety: lines(draft.safety),
    tools: [],
    parts: [],
    consumables: [],
    ...optional('also', lines(draft.needs)),
    ...optional('before', lines(draft.before)),
    steps: draft.steps.map((step) => ({
      id: step.id,
      title: step.title.trim(),
      do: lines(step.do),
      expect: step.expect.trim(),
      mistake: step.mistake.trim(),
      ...optional('warning', step.warning),
      explain: explainFor(lines(step.do), '', ''),
      stuck: {
        ifStop: step.ifStop.trim() || `${OWN} Nothing was written about stopping at this step. Make the vehicle safe before you leave it.`,
        unexpected: UNEXPECTED
      }
    })),
    worked: { checks: lines(draft.checks), ...optional('ifNot', draft.ifNot) },
    ...bushPart(draft),
    garage: draft.garage.trim()
  };
}

export function build(draft) {
  return draft.kind === 'job' ? buildJob(draft) : buildFault(draft);
}

/* The record id used in the device's store for a fault or job of your own. */
export function recordId(kind, id) {
  return kind + '/' + id;
}
