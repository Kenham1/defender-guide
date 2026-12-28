import { esc, icon, checkRow, toast } from '../ui.js';
import { runChecks, runOfflineTest, checkForUpdate, hasWaitingUpdate } from '../offline.js';

let lastTest = null; // kept while the app is open so the result survives a re-draw

function testResult() {
  if (!lastTest) return '';
  if (!lastTest.ran) {
    return `
      <section class="notice notice-bad" id="test-result">
        <p class="notice-title">Test could not run</p>
        <p>${esc(lastTest.reason)}</p>
      </section>`;
  }
  if (lastTest.failures.length === 0) {
    return `
      <section class="notice notice-good" id="test-result">
        <p class="notice-title">Passed: ${lastTest.passed} of ${lastTest.total} files</p>
        <p>Every file was served from this device with the network blocked for the test. Now do the real test below.</p>
      </section>`;
  }
  return `
    <section class="notice notice-bad" id="test-result">
      <p class="notice-title">Failed: ${lastTest.failures.length} of ${lastTest.total} files</p>
      <ul class="plain-list">
        ${lastTest.failures.slice(0, 12).map((f) => `<li><span class="mono">${esc(f.file)}</span>: ${esc(f.reason)}</li>`).join('')}
      </ul>
      <p>Go online, close the app fully, open it again and re-test.</p>
    </section>`;
}

export default {
  title: 'Offline readiness',
  tab: 'more',

  async render(ctx) {
    const result = await runChecks({
      daysSinceOpened: ctx.state.daysSinceOpened,
      staleAfterDays: ctx.state.staleAfterDays
    });
    const headline = result.offlineReady
      ? `<p class="headline headline-pass">${icon('check', 24)} Ready to use offline</p>`
      : `<p class="headline headline-fail">${icon('x', 24)} Not ready for offline use</p>`;

    return `
      <h1>Offline readiness</h1>
      ${headline}

      <ul class="checks">
        ${result.checks.map(checkRow).join('')}
      </ul>

      <div class="button-stack">
        <button type="button" class="btn" id="test-offline">Test offline</button>
        <button type="button" class="btn btn-secondary" id="recheck">Re-check</button>
        <button type="button" class="btn btn-secondary" id="check-update">Check for update</button>
        <a class="btn btn-secondary" href="#/backup">Backup</a>
      </div>
      <p class="hint" id="test-progress" aria-live="polite"></p>
      ${testResult()}

      <h2>The real test</h2>
      <ol class="steps">
        <li>Switch the phone to aeroplane mode, with Wi-Fi off.</li>
        <li>Close the guide fully: swipe up from the bottom, then swipe the guide off the top of the screen.</li>
        <li>Open the guide from its Home Screen icon.</li>
        <li>It should open normally and Home should say "Ready to use offline".</li>
        <li>Switch aeroplane mode off again.</li>
      </ol>
      <p class="hint">Repeat this after every update, and before any long stretch without signal.</p>`;
  },

  mount(root, ctx) {
    const progress = root.querySelector('#test-progress');

    root.querySelector('#test-offline').addEventListener('click', async (event) => {
      const button = event.currentTarget;
      button.disabled = true;
      progress.textContent = 'Testing…';
      lastTest = await runOfflineTest((done, total) => {
        progress.textContent = `Testing file ${done} of ${total}…`;
      });
      await ctx.rerender();
      const result = document.getElementById('test-result');
      if (result) result.scrollIntoView({ block: 'nearest' });
    });

    root.querySelector('#recheck').addEventListener('click', async () => {
      await ctx.rerender();
      toast('Checks run again.');
    });

    root.querySelector('#check-update').addEventListener('click', async (event) => {
      const button = event.currentTarget;
      button.disabled = true;
      progress.textContent = 'Checking for a new version…';
      const outcome = await checkForUpdate();
      button.disabled = false;
      const messages = {
        found: 'A new version is downloading. You will be asked to update when it is ready.',
        none: hasWaitingUpdate()
          ? 'A new version has already downloaded. Tap "Update now" when you are ready.'
          : 'You have the latest version.',
        failed: 'Could not check. You need a connection to check for updates.',
        unavailable: 'Updates cannot be checked in this browser view.'
      };
      progress.textContent = messages[outcome];
    });
  }
};
