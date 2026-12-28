/*
  "I'm stuck": which pre-written ways forward to show, in what order, and which to hide.
  Also the glossary word matching. No screen code and no storage here, so it can be
  tested on its own (tools/test.mjs).

  Branches come from three places, most specific first:
    1. the step itself (or the quick test of a cause)
    2. the job's own "stuck" list, which applies to every step of that job
    3. content/stuck.json, general help that applies everywhere
  Nothing is generated: every branch is written out in the content files.
*/

export const OPTIONS = [
  { id: 'missing-tool', label: "I don't have the tool", hint: 'Substitute tools and other ways to do it' },
  { id: 'seized', label: 'A fastener is seized or rounded', hint: 'Stuck, rusted, rounded off or sheared' },
  { id: 'no-part', label: "I don't have the part", hint: 'Or the new part does not fit' },
  { id: 'unexpected', label: 'The result is not as expected', hint: 'It did not do what the step said it would' },
  { id: 'damage', label: 'I found a leak or damage', hint: 'Something is leaking, cracked, worn or broken' },
  { id: 'dont-understand', label: "I don't understand", hint: 'Simpler words, smaller steps and the reason why' }
];

export const KIND_LABEL = {
  substitute: 'Use something else',
  method: 'Another way',
  bush: 'Bush option · temporary',
  check: 'Check this next',
  stop: 'Stop'
};

export function optionLabel(id) {
  const option = OPTIONS.find((o) => o.id === id);
  return option ? option.label : id;
}

/* A name for a branch that stays the same when other branches are added or moved. */
export function branchKey(option, branch) {
  return option + '|' + branch.title;
}

/* Every branch for one option, most specific first. */
export function gather({ option, own, shared, general, system }) {
  const out = [];
  const add = (source, list) => {
    for (const branch of list || []) {
      if (source === 'general' && system && (branch.notFor || []).includes(system)) continue;
      const key = branchKey(option, branch);
      if (out.some((row) => row.key === key)) continue; // the more specific one wins
      out.push({ branch, source, key });
    }
  };
  add('step', own && own[option]);
  add('job', shared && shared[option]);
  add('general', general && general[option]);
  return out;
}

/*
  Sorts the branches for showing.
    has(id)   -> true, false or null (not known). From what you said you have for this job,
                 then from your carried list.
    tried     -> { branchKey: 'failed' } for branches you marked as no good
  Returns:
    shown   branches you can use, best first. Each has:
              lacking  true when the branch stands in for something you do not have
              failed   true when you marked it as no good
    hidden  branches that need something you said you do not have, with "missing": [ids]
    aside   job-wide and general branches that stand in for something you said you DO have.
            They are kept out of the way, not removed: the thing you have may be broken.
*/
export function arrange(rows, has, tried = {}) {
  const shown = [];
  const hidden = [];
  const aside = [];
  rows.forEach((row, order) => {
    const missing = (row.branch.needs || []).filter((id) => has(id) === false);
    const item = { ...row, order, missing, failed: tried[row.key] === 'failed', lacking: !!row.branch.for && has(row.branch.for) === false };
    if (missing.length) hidden.push(item);
    else if (row.source !== 'step' && row.branch.for && has(row.branch.for) === true && !item.failed) aside.push(item);
    else shown.push(item);
  });
  const rankOf = (item) => (item.branch.kind === 'stop' ? 3 : item.failed ? 2 : item.lacking ? 0 : 1);
  shown.sort((a, b) => rankOf(a) - rankOf(b) || a.order - b.order);
  return { shown, hidden, aside };
}

/* True when nothing is left to try: every usable branch has been marked as no good,
   or there was never one to begin with. "Stop" branches do not count as something to try. */
export function nothingLeft(shown) {
  return shown.filter((item) => item.branch.kind !== 'stop').every((item) => item.failed);
}

/* How many ways forward each option has, for the menu. */
export function countFor({ option, own, shared, general, system, has }) {
  const { shown, hidden } = arrange(gather({ option, own, shared, general, system }), has);
  return { usable: shown.filter((item) => item.branch.kind !== 'stop').length, hidden: hidden.length };
}

/* ---------- explanation layers ---------- */

/* What the "Explain simpler" button says next, and whether there is a simpler level left. */
export function simplerState(explain, level) {
  const total = explain ? explain.simpler.length : 0;
  const shownLevel = Math.max(0, Math.min(level, total));
  return {
    level: shownLevel,
    total,
    text: shownLevel ? explain.simpler[shownLevel - 1] : null,
    more: shownLevel < total,
    button: shownLevel === 0 ? 'Explain simpler' : shownLevel < total ? 'Simpler still' : 'Simplest version shown'
  };
}

/* ---------- glossary ---------- */

function escapeRule(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/* The glossary terms that appear in some text, in the order they first appear.
   Matches whole words only, ignores capitals, and allows a plural "s". */
export function termsIn(glossary, texts) {
  const text = ' ' + [].concat(texts).filter(Boolean).join(' \n ') + ' ';
  const found = [];
  for (const term of glossary.values()) {
    let first = -1;
    for (const word of [term.term, ...(term.also || [])]) {
      const rule = new RegExp('(?:^|[^a-z0-9])' + escapeRule(word.toLowerCase()) + '(?:s|es)?(?=$|[^a-z0-9])', 'i');
      const hit = rule.exec(text);
      if (hit && (first === -1 || hit.index < first)) first = hit.index;
    }
    if (first !== -1) found.push({ term, first });
  }
  return found.sort((a, b) => a.first - b.first || b.term.term.length - a.term.term.length).map((f) => f.term);
}

/* Glossary search: every word typed must appear in the term, its other names or its meaning. */
export function searchGlossary(glossary, query) {
  const words = String(query || '').toLowerCase().split(/\s+/).filter(Boolean);
  const terms = [...glossary.values()].sort((a, b) => a.term.localeCompare(b.term));
  if (!words.length) return terms;
  const scored = [];
  for (const term of terms) {
    const names = [term.term, ...(term.also || [])].join(' ').toLowerCase();
    const all = names + ' ' + term.means.toLowerCase();
    if (!words.every((w) => all.includes(w))) continue;
    scored.push({ term, score: words.every((w) => names.includes(w)) ? 0 : 1 });
  }
  return scored.sort((a, b) => a.score - b.score || a.term.term.localeCompare(b.term.term)).map((s) => s.term);
}
