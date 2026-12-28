/*
  Glossary: plain-English meanings of workshop words.
    #/glossary          every term, with a search box
    #/glossary/<id>     opens with that term at the top
  The words are in content/glossary.json. The search is in js/stuck.js.
*/

import { esc, icon } from '../ui.js';
import { getContent } from '../content.js';
import { searchGlossary } from '../stuck.js';

function termMarkup(kb, term, open) {
  const related = (term.see || []).map((id) => kb.glossary.get(id)).filter(Boolean);
  return `
    <li id="term-${esc(term.id)}" data-term="${esc(term.id)}">
      <details class="fold" ${open ? 'open' : ''}>
        <summary>${esc(term.term)}</summary>
        <div class="fold-body">
          <p>${esc(term.means)}</p>
          ${(term.also || []).length ? `<p class="hint">Also called: ${esc(term.also.join(', '))}.</p>` : ''}
          ${related.length ? `
            <p class="hint">See also</p>
            <div class="chips">${related.map((r) => `<a class="chip" href="#/glossary/${esc(r.id)}">${esc(r.term)}</a>`).join('')}</div>` : ''}
        </div>
      </details>
    </li>`;
}

export default {
  title: 'Glossary',
  tab: 'more',
  hasForm: true, // the search box: never redraw it while typing

  async render(ctx) {
    const { kb } = await getContent();
    const terms = searchGlossary(kb.glossary, '');
    const wanted = ctx.params[0];
    if (!terms.length) {
      return `
        <a class="back-link" href="#/more">${icon('chevron-left', 20)} More</a>
        <h1>Glossary</h1>
        <section class="notice notice-bad">
          <p class="notice-title">The glossary could not be loaded</p>
          <p>Open the content check to see what is wrong with content/glossary.json.</p>
          <a class="btn btn-small btn-secondary" href="#/content">Content check</a>
        </section>`;
    }
    return `
      <a class="back-link" href="#/more">${icon('chevron-left', 20)} More</a>
      <h1>Glossary</h1>
      <p class="lede">Plain-English meanings of the workshop words used in this guide.</p>
      <form class="form" id="glossary-form" role="search">
        <label for="glossary-search">Search ${terms.length} words</label>
        <input id="glossary-search" type="search" inputmode="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="For example: banjo">
      </form>
      <p class="hint" id="glossary-count" aria-live="polite"></p>
      <ul class="glossary" id="glossary-terms">
        ${terms.map((term) => termMarkup(kb, term, term.id === wanted)).join('')}
      </ul>
      <p class="hint" id="glossary-none" hidden>No word matches. Try fewer letters, or another name for it.</p>`;
  },

  async mount(root, ctx) {
    const screen = root.querySelector('.screen');
    const { kb } = await getContent();
    const box = screen.querySelector('#glossary-search');
    if (!box) return;
    const list = screen.querySelector('#glossary-terms');
    const rows = new Map([...list.children].map((li) => [li.dataset.term, li]));

    const apply = () => {
      const found = searchGlossary(kb.glossary, box.value);
      const ids = new Set(found.map((t) => t.id));
      for (const [id, li] of rows) li.hidden = !ids.has(id);
      for (const term of found) list.appendChild(rows.get(term.id)); // best match first
      screen.querySelector('#glossary-none').hidden = found.length > 0;
      screen.querySelector('#glossary-count').textContent = box.value.trim() ? `${found.length} of ${rows.size} words shown` : '';
    };
    box.addEventListener('input', apply);
    screen.querySelector('#glossary-form').addEventListener('submit', (event) => { event.preventDefault(); box.blur(); });

    const wanted = ctx.params[0];
    if (wanted && rows.has(wanted)) rows.get(wanted).scrollIntoView({ block: 'start' });
  }
};
