/*
  Backup: export everything you have typed to ONE file, and import it again.
    #/backup
  The file format and the rules for merging are in js/backup.js.

  Saving a file from a Home Screen web app on an iPhone is done through the
  share sheet (Save to Files). The file is prepared first and saved on a second
  tap, because the phone only opens the share sheet as the direct result of a tap.
*/

import * as db from '../db.js';
import { esc, icon, toast, formatDate, formatBytes, daysBetween } from '../ui.js';
import { getInfo } from '../offline.js';
import * as backup from '../backup.js';
import { markBackedUp, markChanged, backupState } from '../userdata.js';

let includePhotos = true;
let prepared = null;        // { text, name, size, counts, file, url }
let checked = null;         // the result of checking a file that was chosen or pasted
let confirmReplace = false; // "Replace everything" needs two taps

function countLines(counts) {
  return backup.BACKUP_STORES
    .filter((name) => counts[name])
    .map((name) => `<div><dt>${esc(backup.STORE_LABEL[name].charAt(0).toUpperCase() + backup.STORE_LABEL[name].slice(1))}</dt><dd>${counts[name]}</dd></div>`)
    .join('');
}

/* A file the share sheet will take: .json if the phone allows it, otherwise the same text as .txt. */
function shareable(text, name) {
  if (typeof navigator.canShare !== 'function' || typeof navigator.share !== 'function' || typeof File !== 'function') return null;
  const tries = [
    () => new File([text], name, { type: 'application/json' }),
    () => new File([text], name.replace(/\.json$/, '.txt'), { type: 'text/plain' })
  ];
  for (const make of tries) {
    try {
      const file = make();
      if (navigator.canShare({ files: [file] })) return file;
    } catch (e) { /* try the next kind */ }
  }
  return null;
}

function release() {
  if (prepared && prepared.url) URL.revokeObjectURL(prepared.url);
  prepared = null;
}

async function render(ctx) {
  if (ctx.fresh) { checked = null; confirmReplace = false; release(); }
  const state = await backupState();
  const counts = await backup.countStores();
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  const photoSize = await backup.photoBytes();
  const done = await db.getValue('meta', 'importResult');
  if (done) await db.remove('meta', 'importResult');
  const now = Date.now();
  const unsavedDays = state.unsavedSince ? daysBetween(state.unsavedSince, now) : null;

  const status = !state.lastBackup
    ? { tone: 'notice-warn', title: 'No backup has been made from this device', text: 'If the phone is lost, reset or clears its storage, everything you have typed is gone.' }
    : state.unsavedSince
      ? { tone: 'notice-warn', title: `Changes since the last backup (${formatDate(state.lastBackup)})`, text: unsavedDays >= 1 ? `The oldest change not backed up is ${unsavedDays} ${unsavedDays === 1 ? 'day' : 'days'} old.` : 'You have changed something today.' }
      : { tone: 'notice-good', title: `Backed up ${formatDate(state.lastBackup)}`, text: 'Nothing has changed since.' };

  return `
    <a class="back-link" href="#/more">${icon('chevron-left', 20)} More</a>
    <h1>Backup</h1>
    <p class="lede">Your notes, photos, service log, verified values and progress, saved as one file in Files or iCloud Drive.</p>

    ${done ? `
      <section class="notice notice-good" id="import-done">
        <p class="notice-title">Import finished</p>
        <p>${esc(done)}</p>
      </section>` : ''}

    <section class="notice ${status.tone}">
      <p class="notice-title">${esc(status.title)}</p>
      <p>${esc(status.text)}</p>
    </section>

    <h2>On this device</h2>
    <section class="card">
      ${total ? `<dl class="facts">${countLines(counts)}</dl>` : '<p>Nothing has been saved on this device yet.</p>'}
      ${photoSize ? `<p class="hint">Photos take about ${esc(formatBytes(photoSize))}.</p>` : ''}
    </section>

    <h2>Export</h2>
    ${counts.photos ? `
      <button type="button" class="tick-row" id="with-photos" aria-pressed="${includePhotos}">
        <span class="tick-box" aria-hidden="true">${includePhotos ? icon('check', 20) : ''}</span>
        <span>Include photos${photoSize ? ` (the file will be about ${esc(formatBytes(Math.round(photoSize * 1.37)))} larger)` : ''}</span>
      </button>` : ''}
    ${prepared ? `
      <section class="card" id="prepared">
        <p><strong>${esc(prepared.name)}</strong> is ready: ${esc(formatBytes(prepared.size))}.</p>
        <div class="button-stack">
          ${prepared.file ? '<button type="button" class="btn" id="share-backup">Save backup file</button>' : ''}
          <a class="btn ${prepared.file ? 'btn-secondary' : ''}" id="download-backup" href="${prepared.url}" download="${esc(prepared.name)}">${prepared.file ? 'Download instead' : 'Download backup file'}</a>
          <button type="button" class="btn btn-quiet" id="copy-backup">Copy as text instead</button>
        </div>
        ${prepared.file ? `
          <ol class="steps">
            <li>Tap <strong>Save backup file</strong>. The share sheet opens.</li>
            <li>Tap <strong>Save to Files</strong>.</li>
            <li>Choose <strong>iCloud Drive</strong> (copies itself off the phone when you next have signal) or <strong>On My iPhone</strong>, then tap <strong>Save</strong>.</li>
          </ol>
          <p class="hint">"Copy as text" is a last resort: paste the text into a note or an email to yourself.</p>` : `
          <p class="hint">This browser cannot hand a file to a share sheet, so use Download. "Copy as text" is a last resort: paste the text into a note or an email to yourself.</p>`}
      </section>` : `
      <button type="button" class="btn" id="prepare-backup" ${total ? '' : 'disabled'}>Prepare backup</button>
      <p class="hint">Step 1 of 2. This gathers everything into one file. Nothing leaves the phone.</p>`}

    <h2>Import</h2>
    <p>Reads a backup file made by this guide, on this device or another one.</p>
    ${checked ? importMarkup() : `
      <label class="btn btn-secondary file-btn" for="import-file">Choose a backup file</label>
      <input class="sr-only" id="import-file" type="file" accept=".json,.txt,application/json,text/plain">
      <details class="fold">
        <summary>Or paste the backup text</summary>
        <div class="fold-body form stack">
          <label for="import-text">Backup text</label>
          <textarea id="import-text" rows="5" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder='Starts with {"app":"d110-guide"'></textarea>
          <button type="button" class="btn btn-secondary" id="import-check">Check this text</button>
        </div>
      </details>`}

    <h2>Routine</h2>
    <ol class="steps">
      <li>Back up after every job, and before every update of the guide.</li>
      <li>Keep the file in iCloud Drive, and now and then send a copy to someone at home.</li>
      <li>Once in a while, import the file on the laptop to prove that it reads back.</li>
    </ol>
    <p class="hint">The phone and the laptop each keep their own data. Export on one and import on the other to carry it across. A backup may hold your VIN and notes: do not put it in the public GitHub folder.</p>`;
}

function importMarkup() {
  if (!checked.ok) {
    return `
      <section class="notice notice-bad" id="import-result">
        <p class="notice-title">This file cannot be imported</p>
        <ul class="plain-list">${checked.problems.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
        <p>Nothing on this device has been changed.</p>
        <button type="button" class="btn btn-small btn-secondary" id="import-cancel">Choose another file</button>
      </section>`;
  }
  return `
    <section class="card" id="import-result">
      <p><strong>The file reads correctly.</strong> Made ${checked.exportedAt ? esc(formatDate(checked.exportedAt)) : 'on an unknown date'}${checked.appVersion ? ', by version ' + esc(checked.appVersion) : ''}.</p>
      <dl class="facts">${countLines(checked.counts)}</dl>
      ${checked.notes.length ? `<ul class="plain-list">${checked.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
      <div class="button-stack">
        <button type="button" class="btn" id="import-merge">Add to what is on this device</button>
        <button type="button" class="btn btn-secondary" id="import-replace">${confirmReplace ? 'Tap again: everything on this device is removed first' : 'Replace everything on this device'}</button>
        <button type="button" class="btn btn-quiet" id="import-cancel">Cancel</button>
      </div>
      <p class="hint"><strong>Add</strong> keeps what is here. Where the same note or entry is in both, the one changed most recently is kept. <strong>Replace</strong> removes everything on this device first${checked.photosIncluded ? '' : ' (photos on this device are kept, because this file has none)'}.</p>
    </section>`;
}

function mount(root, ctx) {
  const screen = root.querySelector('.screen');
  const readText = async (text) => {
    checked = backup.checkBackup(text);
    confirmReplace = false;
    await ctx.rerender();
    const result = document.querySelector('#import-result');
    if (result) result.scrollIntoView({ block: 'start' });
  };
  const finish = async (mode) => {
    let totals;
    try {
      totals = await backup.restore(checked, mode);
    } catch (e) { toast('Import failed: ' + String(e && e.message || e)); return; }
    const message = mode === 'replace'
      ? `This device now holds the ${totals.added} records from the backup.`
      : `${totals.added} added, ${totals.replaced} replaced by a newer copy from the file, ${totals.kept} left as they were.`;
    await db.setValue('meta', 'importResult', message);
    if (mode === 'merge' && (totals.added || totals.replaced)) await markChanged();
    checked = null;
    release();
    window.location.reload(); // so settings, progress and your own entries are all read afresh
  };

  const fileBox = screen.querySelector('#import-file');
  if (fileBox) {
    fileBox.addEventListener('change', async () => {
      const file = fileBox.files && fileBox.files[0];
      if (!file) return;
      let text = '';
      try { text = await file.text(); } catch (e) { text = ''; }
      readText(text);
    });
  }

  screen.addEventListener('click', async (event) => {
    if (event.target.closest('#with-photos')) {
      includePhotos = !includePhotos;
      release();
      ctx.rerender();
      return;
    }
    if (event.target.closest('#prepare-backup')) {
      const button = event.target.closest('#prepare-backup');
      button.disabled = true;
      button.textContent = 'Preparing…';
      try {
        const info = await getInfo();
        const data = await backup.gather({ appVersion: info ? info.version : null, includePhotos });
        const text = JSON.stringify(data);
        const name = backup.fileName(data.exportedAt);
        const blob = new Blob([text], { type: 'application/json' });
        prepared = { text, name, size: blob.size, counts: data.counts, file: shareable(text, name), url: URL.createObjectURL(blob) };
      } catch (e) {
        toast('The backup could not be prepared: ' + String(e && e.message || e));
      }
      await ctx.rerender();
      const card = document.querySelector('#prepared');
      if (card) card.scrollIntoView({ block: 'center' });
      return;
    }
    if (event.target.closest('#share-backup') && prepared && prepared.file) {
      try {
        await navigator.share({ files: [prepared.file], title: 'Defender guide backup' });
      } catch (e) {
        toast(e && e.name === 'AbortError' ? 'Not saved: the share sheet was closed.' : 'The share sheet did not open. Use Download or Copy as text.');
        return;
      }
      await markBackedUp();
      toast('Backup recorded. Check the file is in Files.');
      release();
      ctx.rerender();
      return;
    }
    if (event.target.closest('#download-backup') && prepared) {
      // The link itself does the download. Record it, and keep the file on offer in case it did not save.
      await markBackedUp();
      toast('Backup recorded. Check the file has saved.');
      return;
    }
    if (event.target.closest('#copy-backup') && prepared) {
      try {
        await navigator.clipboard.writeText(prepared.text);
        await markBackedUp();
        toast('Backup copied as text. Paste it somewhere safe now.');
      } catch (e) { toast('Could not copy. Use Save or Download.'); }
      return;
    }
    if (event.target.closest('#import-check')) {
      const text = screen.querySelector('#import-text').value.trim();
      if (!text) { toast('Paste the backup text first.'); return; }
      readText(text);
      return;
    }
    if (event.target.closest('#import-cancel')) { checked = null; confirmReplace = false; ctx.rerender(); return; }
    if (event.target.closest('#import-merge') && checked && checked.ok) { finish('merge'); return; }
    if (event.target.closest('#import-replace') && checked && checked.ok) {
      if (!confirmReplace) { confirmReplace = true; ctx.rerender(); return; }
      confirmReplace = false;
      finish('replace');
    }
  });
}

export default {
  title: 'Backup',
  tab: 'more',
  hasForm: true,
  render,
  mount
};
