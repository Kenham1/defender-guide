/* Hosting, install and update help. Kept inside the app so it works offline. */

export default {
  title: 'Hosting, install and updates',
  tab: 'more',

  render() {
    return `
      <h1>Hosting, install and updates</h1>
      <p class="lede">Do these once, with a connection. After that the guide runs with no signal.</p>

      <h2>1. Put the guide on GitHub Pages</h2>
      <p class="hint">Free. Easiest from a laptop.</p>
      <ol class="steps">
        <li>Go to <span class="mono">github.com</span> and create a free account, or sign in.</li>
        <li>Top right, select <strong>+</strong>, then <strong>New repository</strong>.</li>
        <li>Name it <span class="mono">defender-guide</span>. Set visibility to <strong>Public</strong>. Switch <strong>Add README</strong> on. Select <strong>Create repository</strong>.</li>
        <li>Unzip the guide on the laptop and open the folder so you can see <span class="mono">index.html</span>.</li>
        <li>On the repository page select <strong>Add file</strong>, then <strong>Upload files</strong>.</li>
        <li>Select everything inside the guide folder and drag it onto the page. <span class="mono">index.html</span> must sit at the top level, not inside another folder.</li>
        <li>Choose <strong>Commit directly to the main branch</strong>, then select the green commit button.</li>
        <li>Open <strong>Settings</strong>, then <strong>Pages</strong> in the left sidebar.</li>
        <li>Under Source choose <strong>Deploy from a branch</strong>. Under Branch choose <strong>main</strong> and <strong>/ (root)</strong>. Select <strong>Save</strong>.</li>
        <li>Wait up to 10 minutes, reload the Pages settings, and select <strong>Visit site</strong>. The address looks like <span class="mono">https://YOUR-NAME.github.io/defender-guide/</span>.</li>
      </ol>
      <p class="hint">A free GitHub Pages site is public: anyone with the address can open the guide. Your notes, log and VIN are not on the site. They stay on your phone.</p>

      <h2>2. Install on the iPhone</h2>
      <ol class="steps">
        <li>Open <strong>Safari</strong> and go to the site address. It must be Safari.</li>
        <li>Tap the <strong>Share</strong> button. In the compact layout, tap <strong>⋯</strong> first, then <strong>Share</strong>.</li>
        <li>Scroll down and tap <strong>Add to Home Screen</strong>. If it is missing, scroll to the bottom, tap <strong>Edit Actions</strong> and add it.</li>
        <li>Make sure <strong>Open as Web App</strong> is on, then tap <strong>Add</strong>.</li>
        <li>While still online, open the guide from its new Home Screen icon. The Home Screen app has its own separate storage, so it downloads itself once more.</li>
        <li>Wait until Home says <strong>Ready to use offline</strong>.</li>
        <li>Go to More, then Offline readiness, and tap <strong>Test offline</strong>. Then do the aeroplane-mode test listed there.</li>
      </ol>
      <p class="hint">From now on, always open the guide from the Home Screen icon. Notes typed in a Safari tab are not shared with the Home Screen app.</p>

      <h2>3. Get an update</h2>
      <ol class="steps">
        <li>With a connection, open the guide. It checks for a new version by itself.</li>
        <li>If one is found it downloads in the background, then a bar appears: <strong>Update available</strong>.</li>
        <li>Tap <strong>Update now</strong>. The guide reloads on the new version. Your notes are not touched.</li>
        <li>You can also force a check: More, Offline readiness, <strong>Check for update</strong>.</li>
        <li>After every update, run <strong>Test offline</strong> again.</li>
      </ol>

      <h2>4. Publish a change you made</h2>
      <ol class="steps">
        <li>Edit the file on the laptop.</li>
        <li>Open <span class="mono">sw.js</span> and change the VERSION number at the top, for example from 1.0.0 to 1.0.1. Without this, phones will not notice the change.</li>
        <li>If you added a content file, list it in <span class="mono">content/index.json</span>.</li>
        <li>How to write a fault, a job or a drawing is in <span class="mono">docs/CONTENT-FORMAT.md</span>. After uploading, look at More, Content check: it lists any mistake in plain words.</li>
        <li>Upload the changed files to GitHub the same way as before.</li>
        <li>Wait up to 10 minutes, then open the guide online and tap Update now.</li>
      </ol>

      <h2>5. Back up what you have typed</h2>
      <p>Your notes, photos, service log, verified values and own entries live only on this device. An update does not touch them, but a lost phone or cleared data does.</p>
      <ol class="steps">
        <li>Open More, then <strong>Backup: export and import</strong>.</li>
        <li>Tap <strong>Prepare backup</strong>. Wait for the file name and size to show.</li>
        <li>Tap <strong>Save backup file</strong>. The share sheet opens.</li>
        <li>Tap <strong>Save to Files</strong>, pick iCloud Drive or On My iPhone, then tap Save.</li>
        <li>If the share sheet does not open, tap <strong>Download instead</strong>, or <strong>Copy as text instead</strong> and paste it into a note or an email to yourself.</li>
        <li>Keep a second copy off the phone when you can: email it to yourself or copy it to the laptop.</li>
      </ol>
      <p class="hint">The backup can hold your VIN and your notes. Do not upload it to the public GitHub folder.</p>

      <h2>6. Get it back, or copy it to another device</h2>
      <ol class="steps">
        <li>On the device that needs the data, open More, then Backup.</li>
        <li>Under Import, tap <strong>Choose a backup file</strong> and pick the file from Files.</li>
        <li>The guide checks the file and shows what is in it. Nothing changes yet.</li>
        <li>Tap <strong>Add to what is on this device</strong> to keep what is here (where a record is in both, the one changed most recently is kept), or <strong>Replace everything on this device</strong> to make this device match the file.</li>
      </ol>
      <p class="hint">The phone and the laptop each keep their own data. Export and Import is the only way to move it between them.</p>
      <a class="btn btn-secondary" href="#/backup">Open Backup</a>`;
  }
};
