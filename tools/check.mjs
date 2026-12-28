#!/usr/bin/env node
/*
  Pre-upload check for the Defender field guide.

  Run from the guide folder:   node tools/check.mjs
  Needs Node.js 18 or newer. No packages to install.

  It checks that:
    1. sw.js has a VERSION and a SHELL list that can be read
    2. every file listed for offline use exists
    3. every app file on disk is listed for offline use (nothing forgotten)
    4. every .json file is valid JSON
    5. the manifest icons exist
    6. no app file loads anything from another website at run time
    7. no path starts with "/" (that breaks on GitHub Pages sub-folders)
    8. every content file passes its schema, and every cross-reference
       (symptom ids, tool and part ids, [[figure]] ids, question targets,
       drawings used by job steps) exists
    9. no figure is stored in a content file: every "value" in values.json is empty
   10. the fault template and the job template in docs/ are still valid
   11. every fault and job has an entry in content/status.json

  Exit code 0 means everything passed.
*/

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildKnowledgeBase } from '../js/kb.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const results = [];
const pass = (name, detail = '') => results.push({ ok: true, name, detail });
const fail = (name, detail = '') => results.push({ ok: false, name, detail });

/* Files that are part of the folder but are not needed by the running app. */
const NOT_SHIPPED = [/^tools\//, /^docs\//, /^package\.json$/, /^README\.md$/, /^LICENSE/, /^\.git/, /^\.nojekyll$/, /^\.DS_Store$/, /\/\.DS_Store$/];

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else out.push(relative(root, full).split(sep).join('/'));
  }
  return out;
}

// 1. sw.js
let version = null;
let shell = [];
try {
  const sw = readFileSync(join(root, 'sw.js'), 'utf8');
  const v = sw.match(/const VERSION = '([^']+)'/);
  if (!v) throw new Error("could not find: const VERSION = '...'");
  version = v[1];
  const block = sw.match(/\/\* SHELL-START \*\/\s*const SHELL = (\[[\s\S]*?\]);\s*\/\* SHELL-END \*\//);
  if (!block) throw new Error('could not find the SHELL list between SHELL-START and SHELL-END');
  shell = JSON.parse(block[1]);
  pass('sw.js readable', `version ${version}, ${shell.length} app files listed`);
} catch (e) {
  fail('sw.js readable', e.message);
}

// content index
let contentFiles = [];
try {
  const index = JSON.parse(readFileSync(join(root, 'content/index.json'), 'utf8'));
  if (!Array.isArray(index.files)) throw new Error('"files" must be a list');
  contentFiles = index.files;
  pass('content/index.json readable', `${contentFiles.length} content files listed`);
} catch (e) {
  fail('content/index.json readable', e.message);
}

const listed = [...shell.filter((f) => f !== './'), 'content/index.json', ...contentFiles];

// 2. listed files exist
const missing = listed.filter((f) => !existsSync(join(root, f)));
if (missing.length) fail('Every listed file exists', 'missing: ' + missing.join(', '));
else pass('Every listed file exists', `${listed.length} files`);

const duplicates = listed.filter((f, i) => listed.indexOf(f) !== i);
if (duplicates.length) fail('No file listed twice', duplicates.join(', '));
else pass('No file listed twice');

// 3. nothing on disk forgotten
const onDisk = walk(root).filter((f) => !NOT_SHIPPED.some((rule) => rule.test(f)) && f !== 'sw.js');
const forgotten = onDisk.filter((f) => !listed.includes(f));
if (forgotten.length) {
  fail('Every app file is listed for offline use',
    'not listed: ' + forgotten.join(', ') + '  (add app files to SHELL in sw.js, content files to content/index.json)');
} else {
  pass('Every app file is listed for offline use', `${onDisk.length} files on disk`);
}

// 4. JSON validity
const badJson = [];
for (const f of walk(root).filter((f) => f.endsWith('.json') || f.endsWith('.webmanifest'))) {
  try { JSON.parse(readFileSync(join(root, f), 'utf8')); } catch (e) { badJson.push(`${f}: ${e.message}`); }
}
if (badJson.length) fail('Every JSON file is valid', badJson.join(' | '));
else pass('Every JSON file is valid');

// 5. manifest icons
try {
  const manifest = JSON.parse(readFileSync(join(root, 'manifest.webmanifest'), 'utf8'));
  const lost = (manifest.icons || []).filter((i) => !existsSync(join(root, i.src))).map((i) => i.src);
  if (lost.length) fail('Manifest icons exist', lost.join(', '));
  else pass('Manifest icons exist', `${(manifest.icons || []).length} icons`);
} catch (e) {
  fail('Manifest icons exist', e.message);
}

// 6 and 7. no run-time network use, no absolute paths
const networkHits = [];
const absoluteHits = [];
const loaders = [
  /\b(?:src|href)\s*=\s*["']https?:\/\//i,          // tags that load a remote file (plain links are checked below)
  /url\(\s*["']?https?:\/\//i,                        // CSS
  /\bimport\s*(?:\(|[^;]*from\s*)["']https?:\/\//i,   // JS imports
  /\bfetch\(\s*["'`]https?:\/\//i,                    // JS fetch
  /\bimportScripts\(\s*["']https?:\/\//i,
  /new\s+(?:WebSocket|EventSource)\(/i,
  /XMLHttpRequest|sendBeacon/i
];
for (const f of [...onDisk, 'sw.js'].filter((f) => /\.(html|css|js)$/.test(f))) {
  const lines = readFileSync(join(root, f), 'utf8').split('\n');
  lines.forEach((line, i) => {
    const isPlainLink = /<a\s[^>]*href\s*=\s*["']https?:\/\//i.test(line);
    if (!isPlainLink && loaders.some((rule) => rule.test(line))) networkHits.push(`${f}:${i + 1}`);
    if (/\b(?:src|href)\s*=\s*["']\/(?!\/)/i.test(line) || /fetch\(\s*["'`]\/(?!\/)/.test(line)) absoluteHits.push(`${f}:${i + 1}`);
  });
}
if (networkHits.length) fail('No run-time loading from other websites', networkHits.join(', '));
else pass('No run-time loading from other websites');
if (absoluteHits.length) fail('No paths starting with "/"', absoluteHits.join(', '));
else pass('No paths starting with "/"');

// 8, 9 and 10. content schema and cross-references
function readContent(name) {
  if (/\.svg$/i.test(name)) {
    try { return { name, text: readFileSync(join(root, name), 'utf8') }; }
    catch (e) { return { name, error: 'the file is missing' }; }
  }
  try { return { name, data: JSON.parse(readFileSync(join(root, name), 'utf8')) }; }
  catch (e) { return { name, error: existsSync(join(root, name)) ? 'this is not valid JSON: ' + e.message : 'the file is missing' }; }
}
const contentNotes = [];
try {
  const { kb, problems } = buildKnowledgeBase(contentFiles.map(readContent));
  const errors = problems.filter((p) => p.level === 'error');
  contentNotes.push(...problems.filter((p) => p.level === 'warning'));
  if (errors.length) fail('Content passes schema and cross-reference checks', errors.map((p) => `${p.file}: ${p.message}`).join(' | '));
  else pass('Content passes schema and cross-reference checks', `${kb.faults.size} faults, ${kb.jobs.size} jobs, ${kb.diagrams.size} drawings, ${kb.symptoms.size} symptoms, ${kb.values.size} figures, ${kb.inventory.size} inventory items, ${kb.glossary.size} glossary words, general stuck help ${kb.stuckGeneral ? 'loaded' : 'MISSING'}`);

  const filled = [...kb.values.values()].filter((v) => v.value !== null && v.value !== undefined);
  if (filled.length) fail('No figures stored in content files', 'these must be null in content/values.json: ' + filled.map((v) => v.id).join(', '));
  else pass('No figures stored in content files', `${kb.values.size} figures, all UNVERIFIED until typed into the app`);

  for (const [label, templatePath] of [['Fault template is valid', 'docs/fault-template.json'], ['Job template is valid', 'docs/job-template.json']]) {
    if (!existsSync(join(root, templatePath))) { fail(label, templatePath + ' is missing'); continue; }
    const withTemplate = buildKnowledgeBase([...contentFiles.map(readContent), readContent(templatePath)]);
    const templateErrors = withTemplate.problems.filter((p) => p.level === 'error' && p.file === templatePath);
    if (templateErrors.length) fail(label, templateErrors.map((p) => p.message).join(' | '));
    else pass(label);
  }

  // every step id and every drawing a job uses is checked by buildKnowledgeBase; here, the review list
  const unlisted = [...[...kb.faults.keys()].map((id) => 'fault/' + id), ...[...kb.jobs.keys()].map((id) => 'job/' + id)].filter((id) => !kb.status.has(id));
  if (unlisted.length) fail('Every fault and job is in content/status.json', 'missing: ' + unlisted.join(', '));
  else pass('Every fault and job is in content/status.json', `${kb.status.size} entries`);
} catch (e) {
  fail('Content passes schema and cross-reference checks', e.message);
}

// report
console.log(`\nDefender field guide check, version ${version ?? 'unknown'}\n`);
for (const r of results) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? '  (' + r.detail + ')' : ''}`);
}
if (contentNotes.length) {
  console.log(`\n${contentNotes.length} content notes (these do not stop the guide working):`);
  for (const note of contentNotes) console.log(`NOTE  ${note.file}: ${note.message}`);
}
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed} passed, ${failed} failed\n`);
process.exit(failed ? 1 : 0);
