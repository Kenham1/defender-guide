import * as db from '../db.js';
import { esc, toast } from '../ui.js';
import { markChanged } from '../userdata.js';

async function loadProfile() {
  const response = await fetch('content/vehicle.json');
  if (!response.ok) throw new Error('content/vehicle.json could not be loaded');
  return response.json();
}

export default {
  title: 'Vehicle profile',
  tab: 'more',
  hasForm: true,

  async render() {
    let profile;
    try {
      profile = await loadProfile();
    } catch (e) {
      return `
        <h1>Vehicle profile</h1>
        <section class="notice notice-bad">
          <p class="notice-title">The vehicle file could not be read</p>
          <p>${esc(e.message)}. Check content/vehicle.json for a typing mistake.</p>
        </section>`;
    }
    const mine = (await db.get('vehicle', 'profile')) || {};

    const sections = (profile.sections || []).map((section) => `
      <h2>${esc(section.title)}</h2>
      <section class="card">
        <dl class="facts">
          ${(section.items || []).map((item) => `
            <div>
              <dt>${esc(item.label)}</dt>
              <dd>${esc(item.value)}${item.note ? `<span class="fact-note">${esc(item.note)}</span>` : ''}</dd>
            </div>`).join('')}
        </dl>
      </section>`).join('');

    const openItems = (profile.open_items || []).length ? `
      <h2>Open items</h2>
      <section class="card">
        <ul class="plain-list">
          ${profile.open_items.map((item) => `<li>${esc(item.text)} <span class="fact-note">Recorded ${esc(item.recorded)}</span></li>`).join('')}
        </ul>
      </section>` : '';

    return `
      <h1>Vehicle profile</h1>
      <p class="lede">${esc(profile.summary || '')}</p>

      <form class="card form" id="vehicle-form">
        <label for="vin">VIN (chassis number)</label>
        <input id="vin" name="vin" type="text" inputmode="text" autocomplete="off" autocapitalize="characters"
               spellcheck="false" maxlength="17" value="${esc(mine.vin || '')}" placeholder="Not recorded yet">
        <p class="hint">17 characters. Usually on a plate under the bonnet near the brake servo, and stamped on the front right chassis rail. CHECK AGAINST MANUAL.</p>

        <label for="vehicle-notes">My notes on this vehicle</label>
        <textarea id="vehicle-notes" name="notes" rows="4" placeholder="Anything else non-standard">${esc(mine.notes || '')}</textarea>

        <button type="submit" class="btn">Save</button>
        <p class="hint">Saved on this device only.</p>
      </form>

      ${sections}
      ${openItems}

      <p class="hint">The details above come from the file content/vehicle.json. Edit that file to correct them. Because this vehicle was built from a kit and its VIN is not recorded, every part number in the guide stays UNVERIFIED until you check it.</p>`;
  },

  mount(root) {
    const form = root.querySelector('#vehicle-form');
    if (!form) return;
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const record = {
        id: 'profile',
        vin: form.elements.vin.value.trim().toUpperCase(),
        notes: form.elements.notes.value.trim(),
        updatedAt: Date.now()
      };
      try {
        await db.put('vehicle', record);
        await markChanged();
        form.elements.vin.value = record.vin;
        toast(db.storageState.mode === 'indexeddb' ? 'Saved on this device.' : 'Held for now, but this view cannot keep it.');
      } catch (e) {
        toast('Could not save: ' + String(e && e.message || e));
      }
    });
  }
};
