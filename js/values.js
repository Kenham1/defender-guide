/*
  Shows figures. In content text a figure is written as [[value-id]].
    - If you have typed the figure in from your paper manual it shows as
      "VERIFIED (my manual)" with your value.
    - Otherwise it shows as "UNVERIFIED - check workshop manual" with the likely manual section.
  The guide never shows a figure of its own.
*/

import { esc } from './ui.js';
import { TOKEN } from './kb.js';

export const UNVERIFIED = 'UNVERIFIED - check workshop manual';
export const VERIFIED = 'VERIFIED (my manual)';

export function figure(kb, user, id) {
  const entry = kb.values.get(id);
  const label = entry ? entry.label : id;
  const mine = user && user.verified.get(id);
  if (mine && mine.value !== undefined && mine.value !== null && String(mine.value).trim() !== '') {
    const unit = mine.unit || (entry && entry.unit) || '';
    return `<span class="figure figure-ok"><span class="figure-flag">${VERIFIED}</span>: ${esc(label)} <strong>${esc(mine.value)}${unit ? ' ' + esc(unit) : ''}</strong></span>`;
  }
  const manual = entry && entry.manual ? entry.manual.charAt(0).toLowerCase() + entry.manual.slice(1) : 'look this up in the manual';
  return `<span class="figure figure-no"><span class="figure-flag">${UNVERIFIED}</span>: ${esc(label)} (${esc(manual)})</span>`;
}

/* Escape a piece of content text and swap every [[value-id]] for its figure. */
export function rich(kb, user, text) {
  const parts = String(text ?? '').split(TOKEN); // odd positions are value ids
  return parts.map((part, i) => (i % 2 ? figure(kb, user, part) : esc(part))).join('');
}
