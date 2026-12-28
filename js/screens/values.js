/*
  Verified values. Views, chosen by the address:
    #/values                  every figure the guide refers to, and any of your own
    #/values/<id>             type in one figure from your paper manual  (?from=jobs/... gives the way back)
    #/values/new              a figure of your own that the guide does not ask for

  The guide never holds a figure of its own. Until you type one in here it
  shows "UNVERIFIED - check workshop manual". Once you have, every screen that
  uses the figure shows your value as "VERIFIED (my manual)".
*/

import { esc, icon, toast, formatDate } from '../ui.js';
import { getContent } from '../content.js';
import { figureIds } from '../kb.js';
import { VALUE_KINDS } from '../schema.js';
import { UNVERIFIED, VERIFIED } from '../values.js';
import * as store from '../userdata.js';

const KIND_HEADING = {
  torque: 'Torques', clearance: 'Clearances', preload: 'Bearing preload', 'end-float': 'End-float',
  timing: 'Timing', capacity: 'Capacities', pressure: 'Pressures', 'part number': 'Part numbers',
  specification: 'Specifications', other: 'Other'
};

let confirmRemove = false;
let show = 'all'; // 'all', 'todo' or 'done'

const hasValue = (record) => !!record && String(record.value ?? '').trim() !== '';

function valueText(record, entry) {
  const unit = record.unit || (entry && entry.unit) || '';
  return record.value + (unit ? ' ' + unit : '');
}

/* Every fault and job that uses a figure: Map of value id -> [{ href, label }] */
function usedIn(kb) {
  const map = new Map();
  const add = (id, link) => {
    if (!map.has(id)) map.set(id, []);
    if (!map.get(id).some((l) => l.href === link.href)) map.get(id).push(link);
  };
  for (const fault of kb.faults.values()) {
    for (const cause of fault.causes) {
      for (const id of figureIds(cause)) add(id, { href: `#/diagnose/cause/${encodeURIComponent(fault.id)}/${encodeURIComponent(cause.id)}`, label: 'Fault: ' + cause.title });
    }
  }
  for (const job of kb.jobs.values()) {
    const top = { ...job, steps: [] };
    for (const id of figureIds(top)) add(id, { href: `#/jobs/${encodeURIComponent(job.id)}`, label: 'Job: ' + job.title });
    job.steps.forEach((step, i) => {
      for (const id of figureIds(step)) add(id, { href: `#/jobs/${encodeURIComponent(job.id)}/step/${i + 1}`, label: `Job: ${job.title}, step ${i + 1}` });
    });
  }
  return map;
}

/* ---------- view: the list ---------- */

async function renderList() {
  const { kb } = await getContent();
  const mine = new Map((await store.allVerified()).map((record) => [record.id, record]));
  const figures = [...kb.values.values()];
  const done = figures.filter((entry) => hasValue(mine.get(entry.id))).length;
  const own = [...mine.values()].filter((record) => record.own && hasValue(record)).sort((a, b) => String(a.label).localeCompare(String(b.label)));

  const row = (id, label, record, entry, extra = '') => `
    <li data-row data-done="${hasValue(record)}" data-text="${esc((label + ' ' + (entry ? entry.kind : '') + ' ' + extra).toLowerCase())}">
      <a class="row-link" href="#/values/${encodeURIComponent(id)}">
        <span>
          <span class="row-label">${esc(label)}</span>
          <span class="row-note">${hasValue(record)
            ? `<span class="figure-flag figure-flag-ok">${VERIFIED}</span>: ${esc(valueText(record, entry))}`
            : `<span class="figure-flag figure-flag-no">UNVERIFIED</span>${entry && entry.manual ? ' · ' + esc(entry.manual) : ''}`}</span>
        </span>
        ${icon('chevron-right', 20)}
      </a>
    </li>`;

  const groups = VALUE_KINDS.map((kind) => {
    const entries = figures.filter((entry) => entry.kind === kind);
    if (!entries.length) return '';
    const verified = entries.filter((entry) => hasValue(mine.get(entry.id))).length;
    return `
      <section data-group>
        <h2>${esc(KIND_HEADING[kind] || kind)} <span class="count">${verified} of ${entries.length}</span></h2>
        <ul class="link-list">${entries.map((entry) => row(entry.id, entry.label, mine.get(entry.id), entry)).join('')}</ul>
      </section>`;
  }).join('');

  return `
    <a class="back-link" href="#/more">${icon('chevron-left', 20)} More</a>
    <h1>Verified values</h1>
    <p class="lede">Torques, clearances, capacities and part numbers, typed in by you from your paper workshop manual.</p>
    <section class="notice ${done === figures.length && figures.length ? 'notice-good' : 'notice-warn'}">
      <p class="notice-title">${done} of ${figures.length} figures verified</p>
      <p>The guide holds no figures of its own. Each one shows "${UNVERIFIED}" until you type it in here. Do the ones for the jobs you are most likely to need first.</p>
    </section>

    <form class="form" id="values-form" role="search">
      <label for="values-search">Search ${figures.length} figures</label>
      <input id="values-search" type="search" inputmode="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="For example: wheel nut">
    </form>
    <div class="segmented segmented-3" role="group" aria-label="Which figures to show">
      <button type="button" data-show="all" aria-pressed="${show === 'all'}">All</button>
      <button type="button" data-show="todo" aria-pressed="${show === 'todo'}">Still to do</button>
      <button type="button" data-show="done" aria-pressed="${show === 'done'}">Verified</button>
    </div>
    <p class="hint" id="values-none" hidden>Nothing matches.</p>

    ${groups}

    <section data-group>
      <h2>My own figures <span class="count">${own.length}</span></h2>
      ${own.length ? `<ul class="link-list">${own.map((record) => row(record.id, record.label, record, null, record.kind || '')).join('')}</ul>` : '<p class="hint" data-keep>Figures that the guide does not ask for, such as your tyre pressures.</p>'}
    </section>
    <a class="btn btn-secondary" href="#/values/new">Add a figure of my own</a>`;
}

function mountList(screen, ctx) {
  const box = screen.querySelector('#values-search');
  const apply = () => {
    const words = box.value.toLowerCase().split(/\s+/).filter(Boolean);
    let any = false;
    for (const group of screen.querySelectorAll('[data-group]')) {
      let shown = 0;
      for (const li of group.querySelectorAll('[data-row]')) {
        const matches = words.every((word) => li.dataset.text.includes(word))
          && (show === 'all' || (show === 'done') === (li.dataset.done === 'true'));
        li.hidden = !matches;
        if (matches) shown += 1;
      }
      group.hidden = shown === 0 && (!!words.length || show !== 'all' || !group.querySelector('[data-keep]'));
      if (shown) any = true;
    }
    screen.querySelector('#values-none').hidden = any;
  };
  box.addEventListener('input', apply);
  screen.querySelector('#values-form').addEventListener('submit', (event) => { event.preventDefault(); box.blur(); });
  screen.addEventListener('click', (event) => {
    const button = event.target.closest('[data-show]');
    if (!button) return;
    show = button.dataset.show;
    for (const b of screen.querySelectorAll('[data-show]')) b.setAttribute('aria-pressed', String(b === button));
    apply();
  });
  apply();
}

/* ---------- view: one figure ---------- */

function backFor(ctx) {
  const from = ctx.query.from;
  // Only ever a route inside the guide.
  if (from && /^(jobs|diagnose|notes|values)(\/[A-Za-z0-9_\-%.:]+)*$/.test(from)) return { href: '#/' + from, label: 'Back to where you were' };
  return { href: '#/values', label: 'Verified values' };
}

async function renderOne(ctx) {
  const { kb } = await getContent();
  const id = ctx.params[0];
  const isNew = id === 'new';
  const entry = isNew ? null : kb.values.get(id) || null;
  const record = isNew ? null : await store.getVerified(id);
  const back = backFor(ctx);
  if (!isNew && !entry && !(record && record.own)) {
    return `
      <a class="back-link" href="#/values">${icon('chevron-left', 20)} Verified values</a>
      <h1>Figure not found</h1>
      <p>The guide does not have a figure called "${esc(id)}".</p>
      <a class="btn" href="#/values">Back to Verified values</a>`;
  }
  const own = isNew || !entry;
  const uses = entry ? usedIn(kb).get(id) || [] : [];
  const saved = hasValue(record);

  return `
    <a class="back-link" href="${back.href}">${icon('chevron-left', 20)} ${esc(back.label)}</a>
    <p class="step-label">${own ? 'My own figure' : esc(entry.kind)}</p>
    <h1>${own ? (isNew ? 'Add a figure of my own' : esc(record.label)) : esc(entry.label)}</h1>
    ${own ? '' : `
      <section class="card">
        <dl class="facts">
          <div><dt>Where to look</dt><dd>${esc(entry.manual || 'Look this up in the workshop manual')}</dd></div>
          ${entry.note ? `<div><dt>Note</dt><dd>${esc(entry.note)}</dd></div>` : ''}
          <div><dt>Status</dt><dd>${saved ? `${VERIFIED}, entered ${esc(formatDate(record.verifiedAt))}` : UNVERIFIED}</dd></div>
        </dl>
        <p class="hint">"Where to look" is the likely section, written from general knowledge. CHECK AGAINST MANUAL: use the manual's own index if it is not there.</p>
      </section>`}

    <form class="form stack" id="value-form">
      ${own ? `
        <label for="value-label">What the figure is</label>
        <input id="value-label" name="label" type="text" autocomplete="off" value="${esc(record ? record.label : '')}" placeholder="For example: rear tyre pressure, loaded">
        <label for="value-kind">Kind</label>
        <select id="value-kind" name="kind">
          ${VALUE_KINDS.map((kind) => `<option value="${esc(kind)}" ${(record ? record.kind : 'other') === kind ? 'selected' : ''}>${esc(kind)}</option>`).join('')}
        </select>` : ''}
      <label for="value-value">Value from my manual</label>
      <input id="value-value" name="value" type="text" inputmode="text" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(record ? record.value : '')}" placeholder="Exactly as the manual gives it">
      <label for="value-unit">Unit</label>
      <input id="value-unit" name="unit" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(record && record.unit ? record.unit : (entry && entry.unit) || '')}" placeholder="For example: Nm">
      <p class="hint">Metric first. If the manual also gives imperial, put that in the note, in brackets.</p>
      <label for="value-source">Where I found it</label>
      <input id="value-source" name="source" type="text" autocomplete="off" value="${esc(record ? record.source : '')}" placeholder="Manual, section and page">
      <label for="value-note">Note</label>
      <textarea id="value-note" name="note" rows="2" placeholder="Anything that goes with the figure">${esc(record ? record.note : '')}</textarea>
      <section class="notice notice-warn">
        <p class="notice-title">The guide cannot check this figure</p>
        <p>It is shown exactly as you type it, everywhere it is used. Read it from the manual twice, and check that the entry in the manual is for the 300Tdi and for your axle or gearbox.</p>
      </section>
      <button type="submit" class="btn">${saved ? 'Save changes' : 'Save as verified'}</button>
    </form>
    ${saved ? `<button type="button" class="btn btn-quiet" id="value-remove">${confirmRemove ? 'Tap again to remove my value' : (own ? 'Delete this figure' : 'Remove my value (back to UNVERIFIED)')}</button>` : ''}

    ${uses.length ? `
      <h2>Used in</h2>
      <ul class="link-list">${uses.map((use) => `<li><a class="row-link" href="${use.href}"><span>${esc(use.label)}</span>${icon('chevron-right', 20)}</a></li>`).join('')}</ul>` : ''}`;
}

function mountOne(screen, ctx) {
  const form = screen.querySelector('#value-form');
  if (!form) return;
  const back = backFor(ctx);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const isNew = ctx.params[0] === 'new';
    const existing = isNew ? null : await store.getVerified(ctx.params[0]);
    const own = !!form.elements.label;
    const value = form.elements.value.value.trim();
    if (!value) { toast('Type the value first.'); form.elements.value.focus(); return; }
    if (own && !form.elements.label.value.trim()) { toast('Say what the figure is.'); form.elements.label.focus(); return; }
    const record = {
      ...(existing || {}),
      id: isNew ? 'own-' + Date.now() : ctx.params[0],
      value,
      unit: form.elements.unit.value,
      source: form.elements.source.value,
      note: form.elements.note.value
    };
    if (own) { record.own = true; record.label = form.elements.label.value.trim(); record.kind = form.elements.kind.value; }
    try {
      await store.saveVerified(record);
    } catch (e) { toast('Could not save: ' + String(e && e.message || e)); return; }
    toast('Saved. It now shows as ' + VERIFIED + '.');
    ctx.navigate(back.href.slice(2));
  });
  const remove = screen.querySelector('#value-remove');
  if (remove) {
    remove.addEventListener('click', async () => {
      if (!confirmRemove) { confirmRemove = true; remove.textContent = 'Tap again to remove my value'; return; }
      confirmRemove = false;
      await store.removeVerified(ctx.params[0]);
      toast('Removed.');
      ctx.navigate(back.href.slice(2));
    });
  }
}

export default {
  title: 'Verified values',
  tab: 'more',
  hasForm: true,

  async render(ctx) {
    if (ctx.fresh) confirmRemove = false;
    return ctx.params.length ? renderOne(ctx) : renderList();
  },

  mount(root, ctx) {
    const screen = root.querySelector('.screen');
    if (ctx.params.length) mountOne(screen, ctx);
    else mountList(screen, ctx);
  }
};
