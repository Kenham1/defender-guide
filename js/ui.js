/* Small helpers for building screens without a framework. */

import { icon } from './icons.js';

/* Escape text before putting it into HTML. */
export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

/* Turn an HTML string into a DOM fragment. */
export function html(markup) {
  const template = document.createElement('template');
  template.innerHTML = markup.trim();
  return template.content;
}

export function formatBytes(bytes) {
  if (typeof bytes !== 'number' || !isFinite(bytes)) return 'unknown';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let value = bytes;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) { value /= 1024; i += 1; }
  return (value >= 100 || i === 0 ? Math.round(value) : value.toFixed(1)) + ' ' + units[i];
}

export function formatDate(ms) {
  if (!ms) return 'never';
  try {
    return new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  } catch (e) {
    return new Date(ms).toDateString();
  }
}

export function daysBetween(fromMs, toMs) {
  return Math.floor((toMs - fromMs) / 86400000);
}

/* A status row: green tick, red cross or amber note. */
export function checkRow({ level, title, detail }) {
  const iconName = level === 'pass' ? 'check' : level === 'fail' ? 'x' : 'circle-alert';
  const word = level === 'pass' ? 'OK' : level === 'fail' ? 'Problem' : 'Note';
  return `
    <li class="check check-${level}">
      <span class="check-mark" aria-hidden="true">${icon(iconName, 22)}</span>
      <div class="check-body">
        <p class="check-title"><span class="sr-only">${word}: </span>${esc(title)}</p>
        <p class="check-detail">${esc(detail)}</p>
      </div>
    </li>`;
}

let toastTimer = null;
export function toast(message) {
  const node = document.getElementById('toast');
  if (!node) return;
  node.textContent = message;
  node.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { node.hidden = true; }, 4000);
}

export { icon };
