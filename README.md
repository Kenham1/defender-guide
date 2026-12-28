# Defender 110 300Tdi field guide

An offline diagnostic and repair guide for one specific vehicle: a 2001-registered
Land Rover Defender 110 300Tdi (R380, LT230, Salisbury rear axle, Zeus timing gears).

It is a Progressive Web App written in plain HTML, CSS and JavaScript. There is no
build step, no framework, no account, no API and no network use once it is installed.

Current stage: 1 of 7 (offline shell). Diagnosis, jobs, notes, log, verified values
and backup arrive in later stages and show as "Not built yet" in the app.

## Folder structure

```
defender-guide/
  index.html              The one page of the app
  manifest.webmanifest    Name, icon and colours used when installed
  sw.js                   Service worker: offline store and updates. VERSION lives here
  css/app.css             All styling. Dark theme and sunlight theme
  js/app.js               Start-up, routing between screens, top bar, update bar
  js/db.js                Your data store on the device (IndexedDB)
  js/offline.js           Offline engine checks, "Test offline", update handling
  js/ui.js                Small shared helpers
  js/icons.js             Icons, stored in the app (Lucide, ISC licence)
  js/screens/             One file per screen
  content/index.json      List of every content file. Add new files here
  content/vehicle.json    Facts about this vehicle
  icons/                  App icons
  tools/check.mjs         Pre-upload check. Not part of the running app
  README.md               This file. Not part of the running app
```

Content (the `content` folder) is kept apart from the app code (`js`, `css`).

## Host it free on GitHub Pages

Easiest from a laptop. GitHub Pages is free for public repositories.

1. Go to github.com and create a free account, or sign in.
2. Top right, select +, then New repository.
3. Name it `defender-guide`. Set visibility to Public. Switch Add README on. Select Create repository.
4. Unzip the guide on the laptop and open the folder so you can see `index.html`.
5. On the repository page select Add file, then Upload files.
6. Select everything inside the guide folder (files and folders) and drag it onto the page.
   `index.html` must sit at the top level of the repository, not inside another folder.
   Uploading this README replaces the one GitHub made. That is fine.
7. Choose Commit directly to the main branch, then select the green commit button.
8. Open Settings, then Pages in the left sidebar.
9. Under Source choose Deploy from a branch. Under Branch choose main and / (root). Select Save.
10. Wait up to 10 minutes, reload the Pages settings, and select Visit site.
    The address looks like `https://YOUR-NAME.github.io/defender-guide/`.

A free GitHub Pages site is public: anyone with the address can open the guide.
Your notes, log and VIN are never on the site. They stay on your phone.

## Install on the iPhone

1. Open Safari and go to the site address. It must be Safari.
2. Tap the Share button. In the compact layout, tap the three dots first, then Share.
3. Scroll down and tap Add to Home Screen. If it is missing, scroll to the bottom,
   tap Edit Actions and add it.
4. Make sure Open as Web App is on, then tap Add.
5. While still online, open the guide from its new Home Screen icon. The Home Screen
   app has its own separate storage, so it downloads itself once more.
6. Wait until Home says "Ready to use offline".
7. Go to More, then Offline readiness, and tap Test offline.

Always open the guide from the Home Screen icon. Notes typed in a Safari tab are not
shared with the Home Screen app. Notes also do not move between web addresses: if you
change where the guide is hosted, it starts empty at the new address. Export and
Import (stage 7) are the way to move them.

## Offline test checklist (stage 1)

Do this on the iPhone, from the Home Screen icon.

1. Home shows "Ready to use offline".
2. More, Offline readiness: the first three checks are green.
3. Tap Test offline. It should say every file passed.
4. Vehicle profile: type the VIN or a note and tap Save.
5. Switch to Workshop mode and the sunlight theme.
6. Turn on Aeroplane Mode and turn Wi-Fi off.
7. Swipe the guide away in the app switcher so it is fully closed.
8. Open it again from the Home Screen. It should open normally.
9. Check the VIN or note, Workshop mode and the sunlight theme are all still there.
10. Open every tab. Nothing should fail to load.
11. Restart the phone, still in Aeroplane Mode, and open the guide again.
12. Turn Aeroplane Mode off.

The update test needs a new version to be uploaded. See below.

## Edit and publish a change

1. Edit the file on the laptop.
2. Open `sw.js` and change the VERSION number near the top, for example from
   `0.1.0` to `0.1.1`. Without this, phones will not notice the change.
3. New content file: list it in `content/index.json`.
   New app file: add it to the SHELL list in `sw.js`.
4. Optional but recommended, if Node.js is installed: run `node tools/check.mjs`
   from the guide folder. It should end with "0 failed".
5. Upload the changed files to GitHub the same way as before.
6. Wait up to 10 minutes, open the guide online, and tap Update now when the
   "Update available" bar appears. Your notes are not touched.
7. Run Test offline again.

If a listed file is missing, or a `.json` file has a typo that stops it being read,
the new version does not install. The phone keeps the old version and says so.

## Where your data lives

In the browser's on-device database (IndexedDB) for the web address the guide was
installed from. Nothing is sent anywhere. Until Export arrives in stage 7 there is
no backup, so do not rely on it yet for anything you cannot afford to lose.

## Licences

Icons are from Lucide (https://lucide.dev), ISC licence, copied into `js/icons.js`.
No fonts, images or code are loaded from other websites.
