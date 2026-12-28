/*
  The diagnosis engine. Rule-based: no AI, no network.

  HOW IT RANKS (kept simple on purpose so you can check it by hand)

  Each cause gets a score:
      how common it is on this engine      very common 4, common 3, occasional 2, rare 1
    + each of your symptoms it explains    hallmark 6, often 4, sometimes 2
    + words in your description            3 for each cause keyword found, 1 if the fault's keywords match
    + each answer or test result           confirms +10, supports +4, weakens -4

  "rulesOut" moves a cause to the Ruled out list (unless something else confirms it).

  Causes are then put into bands by score compared with the best one:
      Likely    60% of the top score or more
      Possible  30% or more
      Unlikely  the rest
  Inside each band the cheapest, easiest check comes first (test difficulty, then test time).

  The next question asked is the unanswered one that would move the Likely and Possible causes the most.
*/

import { editDistance } from './validate.js';

export const WEIGHTS = {
  commonness: { 'very common': 4, common: 3, occasional: 2, rare: 1 },
  fit: { hallmark: 6, often: 4, sometimes: 2 },
  effect: { confirms: 10, supports: 4, weakens: -4, rulesOut: 0, nothing: 0 },
  causeKeyword: 3,
  faultKeyword: 1
};
const BAND_ORDER = { confirmed: 0, likely: 1, possible: 2, unlikely: 3 };
const BAND_WEIGHT = { confirmed: 3, likely: 3, possible: 2, unlikely: 1 };

/* ---------- free-text matching ---------- */

const STOP_WORDS = new Set((
  'a an the is it its i im my me we our of to and or in on at for with when then than but from that this there ' +
  'be been being has have had very really just some bit little quite as so are was were will would can could ' +
  'does do did got get gets getting going goes seems seem like kind sort also still only too up out off into while ' +
  'landy defender car vehicle truck'
).split(' '));

const NEGATIONS = new Set(['no', 'not', 'wont', 'cant', 'doesnt', 'dont', 'didnt', 'isnt', 'wouldnt', 'couldnt', 'never', 'without', 'refuses', 'fails', 'failed', 'unable']);

const IRREGULAR = {
  dies: 'die', died: 'die', dying: 'die', dead: 'die',
  smoky: 'smoke', smokey: 'smoke', smoking: 'smoke', smokes: 'smoke',
  leaky: 'leak', revs: 'rev', revving: 'rev',
  lost: 'lose', loses: 'lose', losing: 'lose', loss: 'lose', looses: 'lose', loosing: 'lose',
  hotter: 'hot', colder: 'cold', mornings: 'morning',
  ran: 'run', runs: 'run', running: 'run',
  cutting: 'cut', cuts: 'cut', stopping: 'stop', stopped: 'stop', stops: 'stop',
  tyre: 'tyre', tyres: 'tyre', gears: 'gear'
};

export function stem(word) {
  if (IRREGULAR[word]) return IRREGULAR[word];
  if (NEGATIONS.has(word)) return 'no';
  let w = word;
  if (w.length > 5 && w.endsWith('ing')) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith('ed')) w = w.slice(0, -2);
  else if (w.length > 4 && w.endsWith('es') && !w.endsWith('ses')) w = w.slice(0, -1);
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1);
  return w;
}

export function tokens(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[’'`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter((w) => w && !STOP_WORDS.has(w))
    .map(stem);
}

/* Words that look like a longer form of another word but mean a different thing:
   "starter" is not "start", "heater" is not "heat". These must match exactly. */
const EXACT_ONLY = new Set(['starter', 'heater', 'charger', 'cooler', 'washer', 'breather', 'filler']);

/* Two words count as the same if they are equal, one starts the other, or they differ by a typing slip. */
export function wordsMatch(a, b) {
  if (a === b) return true;
  if (EXACT_ONLY.has(a) || EXACT_ONLY.has(b)) return false;
  const short = a.length <= b.length ? a : b;
  const long = a.length <= b.length ? b : a;
  if (short.length >= 4 && long.startsWith(short) && long.length - short.length <= 3) return true;
  /* One letter swapped for another often makes a different real word
     ("changing" and "charging"), so that slip is only forgiven in long words. */
  if (a.length === b.length && a.length < 7) {
    let different = 0;
    for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) different += 1;
    if (different === 1) return false;
  }
  if (short.length >= 5 && editDistance(a, b) <= 1) return true;
  if (short.length >= 9 && editDistance(a, b) <= 2) return true;
  return false;
}

/* A phrase is found when every one of its words is somewhere in the text, and any
   "not" sits just before the word it belongs to. Returns its word count, or 0. */
export function phraseScore(phrase, textTokens) {
  const words = tokens(phrase);
  if (!words.length) return 0;
  for (let i = 0; i < words.length; i += 1) {
    const word = words[i];
    const next = words[i + 1];
    if (word === 'no' && next && next !== 'no') {
      /* "wont crank" means the "not" comes just before "crank". Without this,
         "cranks but will not fire" would also read as "wont crank". */
      const found = textTokens.some((t, at) => t === 'no' &&
        textTokens.slice(at + 1, at + 3).some((later) => wordsMatch(next, later)));
      if (!found) return 0;
    } else if (!textTokens.some((t) => wordsMatch(word, t))) return 0;
  }
  return words.length;
}

function bestPhrase(phrases, textTokens) {
  let best = null;
  for (const phrase of phrases) {
    const score = phraseScore(phrase, textTokens);
    if (score && (!best || score > best.score)) best = { phrase, score };
  }
  return best;
}

/* Which symptom chips does the typed description mention? */
export function detectSymptoms(kb, text) {
  const textTokens = tokens(text);
  if (!textTokens.length) return [];
  const found = [];
  for (const symptom of kb.symptoms.values()) {
    const hit = bestPhrase([symptom.label, ...(symptom.keywords || [])], textTokens);
    if (hit) found.push({ id: symptom.id, phrase: hit.phrase, score: hit.score, words: new Set(tokens(hit.phrase)) });
  }
  found.sort((a, b) => b.score - a.score);
  /* "starts then dies" should not also count as "died": drop a match whose
     words are all part of a longer match for a different symptom. */
  const kept = found.filter((a) => !found.some((b) =>
    b !== a && b.words.size > a.words.size && [...a.words].every((w) => b.words.has(w))));
  return kept.map(({ id, phrase, score }) => ({ id, phrase, score }));
}

/* Symptom chips that at least one loaded fault can use. The others are hidden. */
export function usableSymptoms(kb) {
  const used = new Set();
  for (const fault of kb.faults.values()) {
    for (const cause of fault.causes) for (const id of Object.keys(cause.fits)) used.add(id);
  }
  return used;
}

/* ---------- ranking ---------- */

export function emptySession() {
  return { symptoms: [], text: '', ignored: [], answers: {}, tests: {}, sort: 'easy' };
}

export function causeKey(faultId, causeId) {
  return faultId + '/' + causeId;
}

export function effectiveSymptoms(kb, session) {
  const usable = usableSymptoms(kb);
  const detected = detectSymptoms(kb, session.text).filter((d) => usable.has(d.id));
  const ids = new Set(session.symptoms.filter((id) => kb.symptoms.has(id)));
  for (const d of detected) if (!session.ignored.includes(d.id)) ids.add(d.id);
  return { ids: [...ids], detected };
}

export function rank(kb, session) {
  const { ids: symptomIds, detected } = effectiveSymptoms(kb, session);
  const textTokens = tokens(session.text);
  const rows = [];

  for (const fault of kb.faults.values()) {
    const faultHit = textTokens.length ? bestPhrase([fault.title, ...(fault.keywords || [])], textTokens) : null;

    for (const cause of fault.causes) {
      const key = causeKey(fault.id, cause.id);
      const reasons = [];
      const explains = [];
      let score = 0;
      let evidence = 0; // anything that brings this cause into the list at all
      let confirmed = false;
      let ruledOut = false;

      for (const id of symptomIds) {
        const word = cause.fits[id];
        if (!word) continue;
        explains.push({ id, word });
        score += WEIGHTS.fit[word];
        evidence += 1;
      }

      if (textTokens.length) {
        const hits = [cause.title, ...(cause.keywords || [])].filter((p) => phraseScore(p, textTokens));
        if (hits.length) {
          score += WEIGHTS.causeKeyword * hits.length;
          evidence += 1;
          reasons.push({ text: `Your description mentions "${hits[0]}"`, effect: 'supports' });
        } else if (faultHit && explains.length) {
          score += WEIGHTS.faultKeyword;
        }
      }

      for (const question of fault.questions) {
        const answer = session.answers[question.id];
        if (answer !== 'yes' && answer !== 'no') continue;
        const effect = question[answer][cause.id];
        if (!effect) continue;
        score += WEIGHTS.effect[effect];
        if (effect === 'confirms') { confirmed = true; evidence += 1; }
        if (effect === 'supports') evidence += 1;
        if (effect === 'rulesOut') ruledOut = true;
        reasons.push({ text: `You answered ${answer.toUpperCase()} to: ${question.text}`, effect });
      }

      const test = session.tests[key];
      if (test === 'pass' || test === 'fail') {
        const effect = test === 'pass' ? cause.quickTest.ifPass : cause.quickTest.ifFail;
        score += WEIGHTS.effect[effect] || 0;
        if (effect === 'confirms') confirmed = true;
        if (effect === 'rulesOut') ruledOut = true;
        evidence += 1;
        reasons.push({
          text: test === 'pass' ? 'Your quick test passed: this part looked OK' : 'Your quick test failed: a fault was found',
          effect
        });
      }

      if (!evidence) continue;
      score += WEIGHTS.commonness[cause.commonness];
      if (confirmed) ruledOut = false; // a positive finding beats an earlier rule-out; the reasons show both

      rows.push({
        key, fault, cause, score, explains, reasons, confirmed, ruledOut,
        conflict: confirmed && reasons.some((r) => r.effect === 'rulesOut'),
        tested: test || null
      });
    }
  }

  /* A cause that only points at another fault is dropped when that fault's own causes are already listed. */
  const faultsListed = new Set(rows.filter((r) => !r.cause.seeFault).map((r) => r.fault.id));
  const kept = rows.filter((r) => !(r.cause.seeFault && faultsListed.has(r.cause.seeFault)));

  const live = kept.filter((r) => !r.ruledOut);
  const top = live.reduce((best, r) => Math.max(best, r.score), 0);
  for (const row of live) {
    if (row.confirmed) row.band = 'confirmed';
    else if (row.score >= top * 0.6) row.band = 'likely';
    else if (row.score >= top * 0.3) row.band = 'possible';
    else row.band = 'unlikely';
  }

  const byEase = (a, b) =>
    BAND_ORDER[a.band] - BAND_ORDER[b.band] ||
    a.cause.quickTest.difficulty - b.cause.quickTest.difficulty ||
    a.cause.quickTest.minutes - b.cause.quickTest.minutes ||
    b.score - a.score ||
    a.key.localeCompare(b.key);
  const byScore = (a, b) =>
    (b.confirmed ? 1 : 0) - (a.confirmed ? 1 : 0) || b.score - a.score || byEase(a, b);
  live.sort(session.sort === 'likely' ? byScore : byEase);
  live.forEach((row, i) => { row.rank = i + 1; });

  /* Follow-up questions. The same question id in two faults is asked once. */
  const questions = new Map();
  const liveByFault = new Map();
  for (const row of live) {
    if (!liveByFault.has(row.fault.id)) liveByFault.set(row.fault.id, new Map());
    liveByFault.get(row.fault.id).set(row.cause.id, row);
  }
  for (const [faultId, causes] of liveByFault) {
    for (const question of kb.faults.get(faultId).questions) {
      /* A question that only repeats a chip you have already picked is not asked. */
      if (!session.answers[question.id] && (question.skipIfSymptom || []).some((id) => symptomIds.includes(id))) continue;
      let impact = 0;
      let strong = false;
      const touched = new Set();
      for (const side of ['yes', 'no']) {
        for (const [causeId, effect] of Object.entries(question[side])) {
          const row = causes.get(causeId);
          if (!row) continue;
          const size = effect === 'rulesOut' ? 8 : Math.abs(WEIGHTS.effect[effect]);
          impact += size * BAND_WEIGHT[row.band];
          touched.add(row.key);
          if (row.band !== 'unlikely') strong = true;
        }
      }
      if (!touched.size) continue;
      const entry = questions.get(question.id) || { id: question.id, text: question.text, help: question.help || '', impact: 0, strong: false, touched: new Set(), faults: [] };
      entry.impact += impact;
      entry.strong = entry.strong || strong;
      for (const key of touched) entry.touched.add(key);
      entry.faults.push(faultId);
      if (!entry.help && question.help) entry.help = question.help;
      questions.set(question.id, entry);
    }
  }
  const all = [...questions.values()];
  const open = all.filter((q) => !session.answers[q.id] && q.strong).sort((a, b) => b.impact - a.impact);
  const answered = [];
  const seen = new Set();
  for (const fault of kb.faults.values()) {
    for (const question of fault.questions) {
      if (session.answers[question.id] && !seen.has(question.id)) {
        seen.add(question.id);
        answered.push({ id: question.id, text: question.text, answer: session.answers[question.id] });
      }
    }
  }

  const stops = [];
  for (const id of symptomIds) {
    const symptom = kb.symptoms.get(id);
    if (symptom && symptom.stop) stops.push({ title: symptom.label, text: symptom.stop });
  }
  for (const row of live) {
    if (row.cause.stop && (row.confirmed || row.band === 'likely')) {
      stops.push({ title: row.cause.title, text: row.cause.stop });
    }
  }

  return {
    symptomIds,
    detected,
    causes: live,
    ruledOut: kept.filter((r) => r.ruledOut),
    question: open[0] ? { ...open[0], affects: open[0].touched.size } : null,
    questionsLeft: open.length,
    answered,
    stops
  };
}
