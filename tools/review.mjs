#!/usr/bin/env node
/*
  Writes docs/REVIEW.md: a plain list of everything in the guide that still
  needs checking against the paper workshop manual or on the vehicle.

  Run from the guide folder:   node tools/review.mjs
  Needs Node.js 18 or newer. No packages to install.

  For each fault and job it lists:
    - its review status and note from content/status.json
    - every step or branch marked CHECK AGAINST MANUAL
    - every figure it uses, which stay UNVERIFIED until typed into Verified values
*/

import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildKnowledgeBase, TOKEN } from '../js/kb.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => JSON.parse(readFileSync(join(root, name), 'utf8'));
const index = read('content/index.json');
const files = index.files.map((name) => (/\.svg$/i.test(name)
  ? { name, text: readFileSync(join(root, name), 'utf8') }
  : { name, data: read(name) }));
const { kb, problems } = buildKnowledgeBase(files);
const errors = problems.filter((p) => p.level === 'error');
if (errors.length) {
  console.error('Content has errors. Run node tools/check.mjs first.');
  process.exit(1);
}

const status = read('content/status.json');
const values = new Map(read('content/values.json').values.map((v) => [v.id, v]));
const statusOf = (id) => status.entries.find((e) => e.id === id) || { status: 'no status entry', note: '' };
const short = (text, n = 150) => (text.length > n ? text.slice(0, n - 1).trimEnd() + '...' : text);

/* Walk an entry and collect figures used and CHECK AGAINST MANUAL marks. */
function scan(node, where, out) {
  if (typeof node === 'string') {
    for (const m of node.matchAll(TOKEN)) out.figures.add(m[1]);
    return;
  }
  if (Array.isArray(node)) { node.forEach((item) => scan(item, where, out)); return; }
  if (!node || typeof node !== 'object') return;
  if (node.checkManual === true) {
    const text = node.text || node.title || (Array.isArray(node.do) ? node.do[0] : '') || '';
    out.checks.push({ where, text: short(text.replace(TOKEN, (m, id) => 'the manual figure (' + (values.get(id) ? values.get(id).label : id) + ')')) });
  }
  for (const [key, value] of Object.entries(node)) {
    if (key === 'id' || key === 'schema' || key.startsWith('_')) continue;
    scan(value, where, out);
  }
}

const lines = [];
const say = (text = '') => lines.push(text);
const totals = { checks: 0, figures: new Set(), entries: 0, review: 0 };

function report(kind, entry, parts) {
  const row = statusOf(kind + '/' + entry.id);
  totals.entries += 1;
  if (row.status !== 'reviewed') totals.review += 1;
  say(`## ${kind === 'fault' ? 'Fault' : 'Job'} ${entry.number}: ${entry.title}`);
  say();
  say(`- File: \`content/${kind}s/${entry.id}.json\``);
  say(`- Status: ${row.status}`);
  if (row.note) say(`- Note: ${row.note}`);
  if (entry.manual) say(`- Manual section: ${entry.manual}`);
  say();
  say(kind === 'fault' ? '### Causes' : '### Steps');
  say();
  const all = { checks: [], figures: new Set() };
  parts.forEach((part, i) => {
    const out = { checks: [], figures: new Set() };
    scan(part, `${kind === 'fault' ? 'Cause' : 'Step'} ${i + 1}`, out);
    const flags = [];
    if (out.checks.length) flags.push(`${out.checks.length} to check against the manual`);
    if (out.figures.size) flags.push(`${out.figures.size} unverified figure${out.figures.size === 1 ? '' : 's'}`);
    if (kind === 'fault') flags.unshift(part.noSafeBush ? 'no safe bush option' : 'bush fix given');
    say(`${i + 1}. ${part.title}${flags.length ? ' (' + flags.join('; ') + ')' : ''}`);
    all.checks.push(...out.checks);
    out.figures.forEach((f) => all.figures.add(f));
  });
  const rest = { ...entry };
  delete rest.causes; delete rest.steps;
  const outRest = { checks: [], figures: new Set() };
  scan(rest, 'Whole entry', outRest);
  all.checks.push(...outRest.checks);
  outRest.figures.forEach((f) => all.figures.add(f));
  say();
  say('### Marked CHECK AGAINST MANUAL');
  say();
  if (!all.checks.length) say('None.');
  for (const c of all.checks) say(`- ${c.where}: ${c.text}`);
  say();
  say('### Figures used, all UNVERIFIED until you type them in');
  say();
  if (!all.figures.size) say('None.');
  for (const id of all.figures) {
    const v = values.get(id);
    say(`- ${v ? v.label : id}${v && v.manual ? '. ' + v.manual : ''}`);
    totals.figures.add(id);
  }
  say();
  totals.checks += all.checks.length;
}

const byNumber = (a, b) => a.number - b.number;
const faults = [...kb.faults.values()].sort(byNumber);
const jobs = [...kb.jobs.values()].sort(byNumber);
const body = [];
for (const f of faults) report('fault', f, f.causes);
for (const j of jobs) report('job', j, j.steps);
body.push(...lines.splice(0));

say('# Review sheet');
say();
say('Everything in the guide that still needs checking against the paper workshop manual');
say('or on the vehicle. Made by `node tools/review.mjs`. Do not edit by hand: it is rewritten');
say('each time the script runs.');
say();
say(`- Faults and jobs loaded: ${totals.entries}`);
say(`- Still marked "general knowledge - needs my review": ${totals.review}`);
say(`- Steps and options marked CHECK AGAINST MANUAL: ${totals.checks}`);
say(`- Figures used and still unverified: ${totals.figures.size} (of ${values.size} listed in content/values.json)`);
say();
say('How to clear an item:');
say();
say('1. Read the entry in the guide with the workshop manual open at the section named.');
say('2. Correct the wording in the content file if it is wrong.');
say('3. Type each figure into Verified values when that screen is built (stage 7). Until then');
say('   every figure shows as UNVERIFIED.');
say('4. When you are satisfied with an entry, change its status in `content/status.json` to `reviewed`.');
say();
lines.push(...body);

writeFileSync(join(root, 'docs/REVIEW.md'), lines.join('\n').replace(/\n{3,}/g, '\n\n') + '\n');
console.log(`docs/REVIEW.md written: ${totals.entries} entries, ${totals.checks} CHECK AGAINST MANUAL marks, ${totals.figures.size} unverified figures.`);
