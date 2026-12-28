/*
  Builds the knowledge base from the content files and checks it.

  Input:  a list of { name, data } for .json files, { name, text } for .svg drawings,
          or { name, error } for a file that could not be read
  Output: { kb, problems }

  A file with an ERROR is left out, and the rest of the guide carries on working.
  A WARNING is shown on the Content check screen but the file is still used.

  Shared by the app (js/content.js) and by tools/check.mjs. No browser features here.
*/

import { validate } from './validate.js';
import { SCHEMAS, STUCK_OPTIONS } from './schema.js';

export const TOKEN = /\[\[([^\[\]]+)\]\]/g;

/* Figures that must never be typed straight into the text. They belong in
   content/values.json as an UNVERIFIED entry, referred to as [[value-id]]. */
const FIGURE_RULES = [
  { name: 'a torque figure', rule: /\b\d+(?:\.\d+)?\s*(?:Nm|N\.m|N·m|lbf\.?\s?ft|lb\.?\s?ft|ft\.?\s?lbs?|kgf\.?\s?m)\b/i },
  { name: 'a pressure figure', rule: /\b\d+(?:\.\d+)?\s*(?:bar|psi|kPa|kgf\/cm2)\b/i },
  { name: 'a capacity figure', rule: /\b\d+(?:\.\d+)?\s*(?:litres?|liters?|pints?|ml|cc)\b/i },
  { name: 'a clearance figure', rule: /\b\d+\.\d+\s*(?:mm|in|inch|inches)\b|\b\d+(?:\.\d+)?\s*thou\b/i },
  { name: 'a timing figure', rule: /\b\d+(?:\.\d+)?\s*(?:°|degrees?)\s*(?:BTDC|ATDC)\b/i },
  { name: 'what looks like a part number', rule: /\b[A-Z]{2,4}\d{3,6}[A-Z]{0,3}\b/ }
];

/* The ids of every [[figure]] used anywhere inside a fault, a cause, a job or a step. */
export function figureIds(node) {
  const ids = [];
  eachString(node, (text) => {
    for (const match of text.matchAll(TOKEN)) if (!ids.includes(match[1])) ids.push(match[1]);
  });
  return ids;
}

/* Names that look like part numbers but are not. */
const NOT_PART_NUMBERS = /\b(?:LT230|LT77|LT85|DOT4|WD40)\b/g;

function eachString(node, visit, path = '') {
  if (typeof node === 'string') { visit(node, path); return; }
  if (Array.isArray(node)) { node.forEach((item, i) => eachString(item, visit, `${path}[${i + 1}]`)); return; }
  if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      if (key.startsWith('_') || key === 'id' || key === 'schema') continue;
      eachString(value, visit, path ? `${path}.${key}` : key);
    }
  }
}

export function stepText(step) {
  return typeof step === 'string' ? step : step.text;
}

/* A drawing is put straight into the page, so it must be a plain drawing and nothing else. */
const SVG_BANNED = [
  [/<script/i, 'a <script> tag'],
  [/<style/i, 'a <style> tag (use the d-... classes instead, see docs/CONTENT-FORMAT.md)'],
  [/<foreignObject/i, 'a <foreignObject> tag'],
  [/<image/i, 'an <image> tag (no photos or scans inside a drawing)'],
  [/<iframe|<object|<embed/i, 'an embedded page'],
  [/\son[a-z]+\s*=/i, 'an on...= attribute'],
  [/javascript:/i, 'a javascript: link'],
  [/(?:href|src)\s*=\s*["'](?:https?:)?\/\//i, 'a link to another website']
];

export function diagramId(fileName) {
  return fileName.split('/').pop().replace(/\.svg$/i, '');
}

/* Returns { svg, pins } or { error }. */
export function checkDiagram(text) {
  const svg = String(text || '').replace(/<\?xml[\s\S]*?\?>/g, '').replace(/<!--[\s\S]*?-->/g, '').trim();
  if (!/^<svg[\s>]/i.test(svg)) return { error: 'a drawing must start with <svg' };
  if (!/<\/svg>\s*$/i.test(svg)) return { error: 'a drawing must end with </svg>' };
  if (!/\sviewBox\s*=/.test(svg.slice(0, svg.indexOf('>') + 1))) return { error: 'the <svg> tag needs a viewBox, or the drawing cannot scale to the screen' };
  for (const [rule, what] of SVG_BANNED) {
    if (rule.test(svg)) return { error: `a drawing must not contain ${what}` };
  }
  const pins = new Set([...svg.matchAll(/data-pin\s*=\s*["'](\d+)["']/g)].map((m) => Number(m[1])));
  return { svg, pins: [...pins].sort((a, b) => a - b) };
}

export function buildKnowledgeBase(files) {
  const problems = [];
  const error = (file, message) => problems.push({ level: 'error', file, message });
  const warn = (file, message) => problems.push({ level: 'warning', file, message });

  const kb = {
    groups: [],
    symptoms: new Map(),
    faults: new Map(),
    jobs: new Map(),
    diagrams: new Map(),
    values: new Map(),
    inventory: new Map(),
    inventorySource: '',
    status: new Map(),
    glossary: new Map(),
    stuckGeneral: null,
    vehicle: null,
    files: { listed: files.filter((file) => !file.custom).length, used: 0 },
    own: { faults: 0, jobs: 0 }       // faults and jobs you added with the in-app form
  };

  /* Every [[figure]] must exist, and no figure may be typed straight into the text. */
  const lintText = (node, name, own = false) => {
    eachString(node, (text, path) => {
      for (const match of text.matchAll(TOKEN)) {
        if (!kb.values.has(match[1])) error(name, `${path}: [[${match[1]}]] is not in content/values.json`);
      }
      if (own) return; // an entry of your own is your own responsibility: no notes about figures
      const plain = text.replace(TOKEN, '').replace(NOT_PART_NUMBERS, '');
      for (const { name: what, rule } of FIGURE_RULES) {
        const hit = plain.match(rule);
        if (hit) warn(name, `${path}: contains ${what} ("${hit[0]}"). Put it in content/values.json as UNVERIFIED and refer to it as [[its-id]]`);
      }
    });
  };
  const inInventory = (name, where, label, list) => {
    for (const itemId of list || []) {
      if (!kb.inventory.has(itemId)) error(name, `${where}${label} names "${itemId}", which is not in content/inventory.json`);
    }
  };

  /* Stuck branches. "links" collects the "see" links, which are checked once everything is loaded. */
  const links = [];
  const checkStuck = (name, where, stuck, own) => {
    if (!stuck) return;
    for (const option of STUCK_OPTIONS) {
      const titles = new Set();
      (stuck[option] || []).forEach((branch, i) => {
        const at = `${where}stuck "${option}" branch ${i + 1}`;
        if (titles.has(branch.title)) error(name, `${at}: the title "${branch.title}" is used twice in this list`);
        titles.add(branch.title);
        if (branch.for && !kb.inventory.has(branch.for)) error(name, `${at}: "for" names "${branch.for}", which is not in content/inventory.json`);
        for (const itemId of branch.needs || []) {
          if (!kb.inventory.has(itemId)) error(name, `${at}: "needs" names "${itemId}", which is not in content/inventory.json`);
        }
        if (branch.for && (branch.needs || []).includes(branch.for)) error(name, `${at}: "needs" includes "${branch.for}", the very thing this branch is meant to replace`);
        if (branch.kind === 'bush' && !branch.limits) error(name, `${at}: a "bush" branch must have "limits": how long it lasts and how far and how fast it is safe to go`);
        if (branch.kind === 'stop' && !branch.unsafe) error(name, `${at}: a "stop" branch must have "unsafe": why carrying on is unsafe or causes damage`);
        if (branch.kind === 'check' && !branch.see) warn(name, `${at}: a "check" branch usually has "see", a link to the fault, cause or job to look at next`);
        if (branch.see) {
          const see = branch.see;
          if (!see.fault && !see.job) error(name, `${at}: "see" must name a "fault" or a "job"`);
          if (see.cause && !see.fault) error(name, `${at}: "see" has a "cause" but no "fault"`);
          if (see.step && !see.job) error(name, `${at}: "see" has a "step" but no "job"`);
          links.push({ name, at, see, own });
        }
      });
    }
  };

  const good = [];
  for (const file of files) {
    if (file.error) { error(file.name, file.error); continue; }
    if (/\.svg$/i.test(file.name)) {
      const drawing = checkDiagram(file.text);
      const id = diagramId(file.name);
      if (drawing.error) { error(file.name, drawing.error); continue; }
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) { error(file.name, 'the file name must be lower-case letters, numbers and hyphens only, like "fuel-filter.svg"'); continue; }
      if (kb.diagrams.has(id)) { error(file.name, `another drawing is already called "${id}"`); continue; }
      kb.diagrams.set(id, { id, file: file.name, svg: drawing.svg, pins: drawing.pins });
      kb.files.used += 1;
      continue;
    }
    const data = file.data;
    const kind = data && typeof data === 'object' ? data.schema : null;
    if (!kind || !SCHEMAS[kind]) {
      error(file.name, `the "schema" field is ${kind ? `"${kind}", which is not known` : 'missing'}. It must be one of: ${Object.keys(SCHEMAS).join(', ')}`);
      continue;
    }
    if (file.custom && kind !== 'fault/1' && kind !== 'job/1') { error(file.name, 'an entry of your own must be a fault or a job'); continue; }
    const issues = validate(data, SCHEMAS[kind]);
    if (issues.length) {
      for (const issue of issues.slice(0, 12)) error(file.name, issue);
      if (issues.length > 12) error(file.name, `and ${issues.length - 12} more problems`);
      continue;
    }
    good.push({ name: file.name, kind, data, custom: !!file.custom });
  }

  /* Pass 1: the reference lists that faults point at. */
  for (const { name, kind, data } of good) {
    if (kind === 'symptoms/1') {
      const groupIds = new Set(data.groups.map((g) => g.id));
      kb.groups.push(...data.groups);
      for (const symptom of data.symptoms) {
        if (kb.symptoms.has(symptom.id)) { error(name, `symptom id "${symptom.id}" is used twice`); continue; }
        if (!groupIds.has(symptom.group)) { error(name, `symptom "${symptom.id}" is in group "${symptom.group}", which is not in the groups list`); continue; }
        kb.symptoms.set(symptom.id, symptom);
      }
      kb.files.used += 1;
    } else if (kind === 'values/1') {
      for (const value of data.values) {
        if (kb.values.has(value.id)) { error(name, `value id "${value.id}" is used twice`); continue; }
        kb.values.set(value.id, value);
      }
      kb.files.used += 1;
    } else if (kind === 'inventory/1') {
      kb.inventorySource = data.source || '';
      for (const item of data.items) {
        if (kb.inventory.has(item.id)) { error(name, `inventory id "${item.id}" is used twice`); continue; }
        kb.inventory.set(item.id, item);
      }
      kb.files.used += 1;
    } else if (kind === 'status/1') {
      for (const entry of data.entries) kb.status.set(entry.id, entry);
      kb.files.used += 1;
    } else if (kind === 'vehicle/1') {
      kb.vehicle = data;
      kb.files.used += 1;
    } else if (kind === 'glossary/1') {
      for (const term of data.terms) {
        if (kb.glossary.has(term.id)) { error(name, `glossary id "${term.id}" is used twice`); continue; }
        kb.glossary.set(term.id, term);
      }
      for (const term of data.terms) {
        for (const other of term.see || []) {
          if (!data.terms.some((t) => t.id === other)) warn(name, `term "${term.id}": "see" names "${other}", which is not in the glossary`);
        }
      }
      kb.files.used += 1;
    }
  }

  /* Pass 1b: the general stuck help. It names tools, so it is read after the carried list. */
  for (const { name, kind, data } of good) {
    if (kind === 'glossary/1') lintText(data, name);
    if (kind !== 'stuck/1') continue;
    if (kb.stuckGeneral) { error(name, 'general stuck help is already loaded from another file'); continue; }
    const errorsBefore = problems.filter((p) => p.level === 'error').length;
    checkStuck(name, 'general ', data.general, {});
    lintText(data, name);
    if (problems.filter((p) => p.level === 'error').length > errorsBefore) continue;
    kb.stuckGeneral = { file: name, cannotHelp: data.cannotHelp, general: data.general };
    kb.files.used += 1;
  }

  /* Pass 2: faults, checked against the reference lists. */
  const questionText = new Map();
  for (const { name, kind, data, custom } of good) {
    if (kind !== 'fault/1') continue;
    const fault = data;
    const errorsBefore = problems.filter((p) => p.level === 'error').length;

    if (kb.faults.has(fault.id)) { error(name, `fault id "${fault.id}" is already used by another file`); continue; }

    const causeIds = new Set();
    for (const cause of fault.causes) {
      const where = `cause "${cause.id}"`;
      if (causeIds.has(cause.id)) error(name, `${where}: this id is used twice in the file`);
      causeIds.add(cause.id);

      for (const symptomId of Object.keys(cause.fits)) {
        if (!kb.symptoms.has(symptomId)) error(name, `${where}: "fits" names symptom "${symptomId}", which is not in content/symptoms.json`);
      }
      if (!Object.keys(cause.fits).length && !(cause.keywords || []).length) {
        error(name, `${where}: needs at least one symptom in "fits" or one keyword, or it can never be found`);
      }
      const lists = [
        ['quickTest.tools', cause.quickTest.tools],
        ['bush.tools', cause.bush && cause.bush.tools],
        ['bush.parts', cause.bush && cause.bush.parts],
        ['workshop.tools', cause.workshop.tools],
        ['workshop.parts', cause.workshop.parts]
      ];
      for (const [label, list] of lists) {
        for (const itemId of list || []) {
          if (!kb.inventory.has(itemId)) error(name, `${where}: ${label} names "${itemId}", which is not in content/inventory.json`);
        }
      }
      checkStuck(name, `${where}: `, cause.stuck, { fault: fault.id });
      if (cause.fieldFix === 'no' && cause.bush) {
        warn(name, `${where}: "fieldFix" is "no" but a bush fix is given. Use "temporary" if the bush fix gets you moving`);
      }
      if (cause.fieldFix !== 'no' && cause.noSafeBush && !cause.job && !cause.seeFault && !(cause.workshop.steps || []).length) {
        warn(name, `${where}: "fieldFix" is "${cause.fieldFix}" but there is no bush fix, no workshop steps, no linked job and no linked fault`);
      }
    }

    const questionIds = new Set();
    for (const question of fault.questions) {
      const where = `question "${question.id}"`;
      if (questionIds.has(question.id)) error(name, `${where}: this id is used twice in the file`);
      questionIds.add(question.id);
      const targets = [...Object.keys(question.yes), ...Object.keys(question.no)];
      if (!targets.length) error(name, `${where}: must change at least one cause under "yes" or "no"`);
      for (const causeId of targets) {
        if (!causeIds.has(causeId)) error(name, `${where}: names cause "${causeId}", which is not in this file`);
      }
      for (const symptomId of question.skipIfSymptom || []) {
        if (!kb.symptoms.has(symptomId)) error(name, `${where}: "skipIfSymptom" names symptom "${symptomId}", which is not in content/symptoms.json`);
      }
      // The same question may appear in two faults. It is then asked once, so the wording must match.
      const seen = questionText.get(question.id);
      if (seen && seen.text !== question.text) {
        error(name, `${where}: is also in ${seen.file} with different wording. Make the text identical or change the id`);
      } else if (!seen) {
        questionText.set(question.id, { text: question.text, file: name });
      }
    }

    lintText(fault, name, custom);

    const errorsAfter = problems.filter((p) => p.level === 'error').length;
    if (errorsAfter > errorsBefore) continue; // leave a broken fault out
    fault.file = name;
    if (custom) { fault.custom = true; kb.own.faults += 1; } else kb.files.used += 1;
    kb.faults.set(fault.id, fault);
  }

  /* Pass 2b: jobs, checked against the reference lists and the drawings. */
  for (const { name, kind, data, custom } of good) {
    if (kind !== 'job/1') continue;
    const job = data;
    const errorsBefore = problems.filter((p) => p.level === 'error').length;

    if (kb.jobs.has(job.id)) { error(name, `job id "${job.id}" is already used by another file`); continue; }

    inInventory(name, '', 'tools', job.tools);
    inInventory(name, '', 'parts', job.parts);
    inInventory(name, '', 'consumables', job.consumables);
    if (job.bush) {
      inInventory(name, '', 'bush.tools', job.bush.tools);
      inInventory(name, '', 'bush.parts', job.bush.parts);
    }
    const listed = new Set([...job.tools, ...job.parts, ...job.consumables]);
    const stepIds = new Set();
    checkStuck(name, 'job ', job.stuck, { job: job.id, steps: job.steps });
    job.steps.forEach((step, i) => {
      const where = `step ${i + 1} ("${step.id}")`;
      if (stepIds.has(step.id)) error(name, `${where}: this id is used twice in the file`);
      stepIds.add(step.id);
      checkStuck(name, `${where}: `, step.stuck, { job: job.id, steps: job.steps });
      for (const itemId of step.needs || []) {
        if (!kb.inventory.has(itemId)) error(name, `${where}: "needs" names "${itemId}", which is not in content/inventory.json`);
        else if (!listed.has(itemId)) error(name, `${where}: "needs" names "${itemId}", but it is not in the job's tools, parts or consumables list`);
      }
      if (step.diagram) {
        const drawing = kb.diagrams.get(step.diagram.id);
        if (!drawing) {
          error(name, `${where}: drawing "${step.diagram.id}" is not loaded. It should be content/diagrams/${step.diagram.id}.svg and be listed in content/index.json`);
        } else {
          const labels = (step.diagram.labels || []).length;
          const highest = drawing.pins.length ? drawing.pins[drawing.pins.length - 1] : 0;
          if (labels < highest) warn(name, `${where}: the drawing has pins up to ${highest} but only ${labels} ${labels === 1 ? 'label' : 'labels'}`);
          if (labels > highest) warn(name, `${where}: there are ${labels} labels but the drawing only has pins up to ${highest}`);
        }
      }
    });

    /* Every tool, part and consumable the job lists should have a branch saying what to do without it. */
    const covered = new Set();
    for (const stuck of [job.stuck, ...job.steps.map((step) => step.stuck)]) {
      for (const option of STUCK_OPTIONS) for (const branch of (stuck && stuck[option]) || []) if (branch.for) covered.add(branch.for);
    }
    for (const itemId of listed) {
      if (!custom && kb.inventory.has(itemId) && !covered.has(itemId)) {
        warn(name, `no stuck branch says what to do without "${itemId}". Add a branch with "for": "${itemId}" to the step that uses it, or to the job's own "stuck" list`);
      }
    }

    lintText(job, name, custom);

    const errorsAfter = problems.filter((p) => p.level === 'error').length;
    if (errorsAfter > errorsBefore) continue; // leave a broken job out
    job.file = name;
    if (custom) { job.custom = true; kb.own.jobs += 1; } else kb.files.used += 1;
    kb.jobs.set(job.id, job);
  }

  /* Pass 3: links between faults, and the content-status list. */
  for (const fault of kb.faults.values()) {
    for (const cause of fault.causes) {
      if (cause.seeFault && !kb.faults.has(cause.seeFault)) {
        warn(fault.file, `cause "${cause.id}": links to fault "${cause.seeFault}", which is not written yet`);
      }
      if (cause.job && !kb.jobs.has(cause.job)) {
        warn(fault.file, `cause "${cause.id}": links to job "${cause.job}", which is not written yet`);
      }
    }
    if (!fault.custom && !kb.status.has('fault/' + fault.id)) {
      warn(fault.file, `no entry for "fault/${fault.id}" in content/status.json. It is treated as "general knowledge - needs my review"`);
    }
  }
  for (const job of kb.jobs.values()) {
    if (!job.custom && !kb.status.has('job/' + job.id)) {
      warn(job.file, `no entry for "job/${job.id}" in content/status.json. It is treated as "general knowledge - needs my review"`);
    }
  }
  /* "see" links in stuck branches. A link into a file that is loaded must be exact.
     A link to a fault or job that is not written yet is only a note. */
  for (const { name, at, see, own } of links) {
    if (see.fault) {
      const target = kb.faults.get(see.fault);
      if (!target) {
        if (own.fault === see.fault) continue; // its own file was left out for another reason
        warn(name, `${at}: links to fault "${see.fault}", which is not written yet`);
      } else if (see.cause && !target.causes.some((c) => c.id === see.cause)) {
        error(name, `${at}: links to cause "${see.cause}", which is not in fault "${see.fault}"`);
      }
    }
    if (see.job) {
      const steps = own.job === see.job ? own.steps : (kb.jobs.get(see.job) || {}).steps;
      if (!steps) warn(name, `${at}: links to job "${see.job}", which is not written yet`);
      else if (see.step && !steps.some((step) => step.id === see.step)) {
        error(name, `${at}: links to step "${see.step}", which is not in job "${see.job}"`);
      }
    }
  }
  if (!kb.stuckGeneral) warn('content/index.json', 'no general stuck help is loaded (content/stuck.json). Stuck screens then only show what each step has of its own');
  if (!kb.glossary.size) warn('content/index.json', 'no glossary is loaded (content/glossary.json)');

  const usedDrawings = new Set();
  for (const job of kb.jobs.values()) for (const step of job.steps) if (step.diagram) usedDrawings.add(step.diagram.id);
  for (const drawing of kb.diagrams.values()) {
    if (!usedDrawings.has(drawing.id)) warn(drawing.file, 'this drawing is not used by any job step');
  }
  for (const id of kb.status.keys()) {
    const [kind, key] = id.split('/');
    if (kind === 'fault' && !kb.faults.has(key)) warn('content/status.json', `"${id}" is listed but no such fault is loaded`);
    if (kind === 'job' && !kb.jobs.has(key)) warn('content/status.json', `"${id}" is listed but no such job is loaded`);
  }
  if (!kb.symptoms.size) error('content/symptoms.json', 'no symptom list was loaded, so Diagnose cannot work');

  return { kb, problems };
}

export function statusOf(kb, id) {
  const entry = kb.status.get(id);
  return entry ? entry.status : 'general knowledge - needs my review';
}
