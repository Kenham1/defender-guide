import { esc, icon } from '../ui.js';
import { getInfo } from '../offline.js';

const LINKS = [
  { route: 'ready', label: 'Offline readiness', note: 'Checks and the offline test' },
  { route: 'vehicle', label: 'Vehicle profile', note: 'What is fitted to this Defender' },
  { route: 'help', label: 'Hosting, install and updates', note: 'Step-by-step help' },
  { route: 'content', label: 'Content check', note: 'Files loaded, review status, unverified figures' },
  { route: 'values', label: 'Verified values', note: 'Figures typed in from your paper manual' },
  { route: 'log', label: 'Service log', note: 'Work done, odometer reading, what is due next' },
  { route: 'backup', label: 'Backup: export and import', note: 'Save everything you typed as one file' },
  { route: 'notes', label: 'Job notes', note: 'Notes, photos and the job summary' },
  { route: 'mine', label: 'My own faults and jobs', note: 'Add an entry with a form' },
  { route: 'glossary', label: 'Glossary', note: 'Plain-English meanings of workshop words' }
];

export default {
  title: 'More',
  tab: 'more',

  async render() {
    const info = await getInfo();
    return `
      <h1>More</h1>
      <ul class="link-list">
        ${LINKS.map((link) => `
          <li>
            <a class="row-link" href="#/${link.route}">
              <span>
                <span class="row-label">${esc(link.label)}</span>
                <span class="row-note">${esc(link.note)}</span>
              </span>
              ${icon('chevron-right', 20)}
            </a>
          </li>`).join('')}
      </ul>

      <h2>About</h2>
      <section class="card">
        <dl class="facts">
          <div><dt>Version</dt><dd>${info ? esc(info.version) : 'Not installed for offline use'}</dd></div>
          <div><dt>Running cost</dt><dd>None. No accounts, no AI service, no network calls while you use it.</dd></div>
          <div><dt>Your data</dt><dd>Stays on this device. Nothing is sent anywhere.</dd></div>
          <div><dt>Icons</dt><dd>Lucide, ISC licence.</dd></div>
        </dl>
      </section>`;
  }
};
