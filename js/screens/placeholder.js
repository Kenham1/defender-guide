/* Screens that are planned but not built yet. They say so plainly. */

import { esc } from '../ui.js';

export function placeholder({ title, tab, stage, summary, points }) {
  return {
    title,
    tab,
    render() {
      const list = points && points.length
        ? `<ul class="plain-list">${points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>`
        : '';
      return `
        <h1>${esc(title)}</h1>
        <section class="card">
          <p class="tag tag-muted">Not built yet · stage ${stage} of 7</p>
          <p>${esc(summary)}</p>
          ${list}
        </section>
        <a class="btn btn-secondary" href="#/home">Back to Home</a>`;
    }
  };
}
