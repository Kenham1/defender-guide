# Defender 110 300Tdi field guide

An offline diagnostic and repair guide for one specific vehicle: a 2001-registered
Land Rover Defender 110 300Tdi (R380, LT230, Salisbury rear axle, Zeus timing gears).

It is a Progressive Web App written in plain HTML, CSS and JavaScript. There is no
build step, no framework, no account, no API and no network use once it is installed.

Current stage: 7 of 7 complete, version 1.0.0. The guide holds the offline shell, the
content checker, the diagnosis engine, the guided walkthrough for jobs, the pre-written
"I'm stuck" help, the three explanation layers, the glossary, 20 faults and 12 jobs, and
your own records: job notes with photos, the "Copy job summary" button, the service log
with reminders, verified values, faults and jobs of your own, and backup to a file.

Every fault and job is a draft written from general knowledge that needs your review,
and every figure is UNVERIFIED until you type it in from your paper workshop manual.
See `docs/REVIEW.md` for the full list and `docs/HANDOVER.md` for the end-of-build notes.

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
  js/validate.js          The checker that tests a content file against its schema
  js/schema.js            The schemas: which fields each kind of content file must have
  js/kb.js                Builds the knowledge base from the content files and cross-checks it
  js/diagnose.js          The diagnosis engine: word matching, ranking, follow-up questions
  js/content.js           Loads the content files into the app
  js/values.js            Shows figures as UNVERIFIED or VERIFIED (my manual)
  js/session.js           Saves the diagnosis in progress
  js/jobrun.js            The guided walkthrough rules: ticking, skipping, resuming, what you have
  js/jobstore.js          Saves the progress of each job on the device
  js/stuck.js             The stuck rules: which pre-written options to show, hide or set aside
  js/stuckview.js         The stuck screens and the Explain buttons, shared by Jobs and Diagnose
  js/render.js            Pieces of screen shared by Diagnose and Jobs (bush block, drawings)
  js/userdata.js          Your records: notes, photos, verified values, service log, own entries
  js/summary.js           Builds the "Copy job summary" text
  js/servicelog.js        The service log rules: what is due soon and what is overdue
  js/backup.js            Builds a backup file, checks one, and merges or replaces on import
  js/custom.js            Turns the "add a fault or job" form into a content entry and checks it
  js/screens/             One file per screen
  content/index.json      List of every content file. Add new files here
  content/vehicle.json    Facts about this vehicle
  content/symptoms.json   The symptom chips
  content/values.json     Every figure the guide refers to. All empty: you enter them from your manual
  content/inventory.json  Tools, parts and consumables carried, from your spreadsheet
  content/status.json     Review status of every fault and job
  content/stuck.json      General stuck help used on every step, and the "cannot help further" wording
  content/glossary.json   Plain-English meanings of workshop words
  content/faults/         One file per fault
  content/jobs/           One file per guided job
  content/diagrams/       Simple line drawings (.svg) used by job steps
  docs/CONTENT-FORMAT.md  How to write and edit content. Not part of the running app
  docs/fault-template.json  A fault to copy. Not part of the running app
  docs/job-template.json    A job to copy. Not part of the running app
  docs/REVIEW.md          Review sheet: everything still to check against the manual. Not part of the running app
  docs/HANDOVER.md        End-of-build notes: test checklist, backup routine, what is still unverified
  icons/                  App icons
  tools/check.mjs         Pre-upload check. Not part of the running app
  tools/test.mjs          Tests for the checker, the diagnosis engine, the walkthrough and the stuck help. Not part of the running app
  tools/review.mjs        Rewrites docs/REVIEW.md from the content. Not part of the running app
  package.json            Lets Node.js run the tools. Nothing to install
  README.md               This file. Not part of the running app
```

Content (the `content` folder) is kept apart from the app code (`js`, `css`).
See `docs/CONTENT-FORMAT.md` for how to edit or add content.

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
change where the guide is hosted, it starts empty at the new address. More, Backup
is the way to move them: save a backup file at the old address and import it at the new one.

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

## Diagnose test checklist (stage 2)

1. Diagnose: type "wont start in the morning". Chips appear under "Understood from your words".
2. Tap one or two symptom chips, then Show likely causes.
3. Answer the question card. The list re-orders and shows Moved up and Moved down.
4. Tap Test this first on a cause, read the quick test, and tap Looked OK or Fault found.
5. Go back to the list. The cause is now ruled out or confirmed.
6. Switch between Bush and Workshop. The repair section on a cause swaps which fix is open.
7. Close the guide fully, turn on Aeroplane Mode, reopen it. Diagnose should offer to continue.
8. More, Content check: no errors.

## Guided job test checklist (stage 3)

Do this on the iPhone, from the Home Screen icon, after updating to version 0.3.0.

1. Home: the "Do a job" tile says "1 of 12 jobs loaded".
2. Jobs: open "Fuel filter, water drain and fuel system bleed".
3. Tap Start before ticking the safety box. It should refuse and scroll to the warnings.
4. Tick "I have read these warnings". Under "What do you actually have with you?",
   tap Don't have on one item.
5. Tap Start. Step 1 shows on its own, with Back, Stuck and Done at the bottom.
6. Tap Done, next a few times. The progress bar fills.
7. On step 2 check the drawing is readable, in the dark theme and in the sunlight theme.
8. On a step marked "This step may not apply", tap Skip this step.
9. Tap Back, then Untick this step.
10. Tap Stuck, type a note, tap Save this note, then go back to the step.
11. Open a step that uses the item you said you do not have. It should warn you.
12. Close the guide fully, turn on Aeroplane Mode, reopen it. Home should show
    "Job in progress" with a Resume button that returns to the step you were on.
13. Tap All steps: ticked, skipped and open steps are listed, and tapping one opens it.
14. Go through to the last step. Done leads to "How do I know it worked?".
15. Tick the checks and tap Finish job. Jobs then shows the finish date.
16. Open the job again and tap "Do this job again" twice. The ticks clear, and your
    Have / Don't have answers are kept.
17. More, Content check: no errors, and the job is listed as needing your review.

## Stuck and explain test checklist (stage 4)

Do this on the iPhone, from the Home Screen icon, after updating to version 0.4.0.

1. Jobs: open the fuel filter job and go to any step.
2. Tap Explain simpler twice. The wording gets simpler each time, then the button
   reads "Simplest version shown".
3. Tap Break this down, then Why. Each opens its own panel under the step.
4. Open "Words used here" and tap a word. It opens in the glossary.
5. Go to step 6 and tap Stuck. Six problems are listed, each with a count of ways forward.
6. Tap "I don't have the tool". The options written for this step come first, then the
   general ones. Stand-ins for tools you do have are behind a "Show them" button.
7. Go back to "Before you start", tap Don't have on the fuel filter, and return to the
   stuck help for step 6, "I don't have the tool". The menu says "1 hidden". The option
   that needs the new filter is hidden, with a line saying why and a button to show it anyway.
8. Tap "No good" on every option, or tap "None of these fit". The guide says plainly that
   it cannot help further, how to leave the vehicle safe, and what to tell a mechanic.
9. Go back to the step. It says "You stopped here", and the Jobs list says
   "Stopped at step 6 of 16: stuck".
10. Open the stuck help again and tap "I got past it after all". The stopped mark clears.
11. Type a note on the stuck screen and save it. It is listed with the step.
12. Diagnose: open any cause, tap Test this first, try the three Explain buttons, then
    tap "Stuck on this test". The same kind of help opens, with the next-best cause below it.
13. More, Glossary: type a word in the search box.
14. Close the guide fully, turn on Aeroplane Mode, reopen it and repeat steps 5 and 6.
15. More, Content check: no errors, and counts shown for stuck help, explanation layers
    and glossary.

## Records, summary and backup checklist (stage 7)

Do this on the iPhone, from the Home Screen icon, after updating to version 1.0.0.

1. Home shows version 1.0.0, all seven stages ticked, and a "Your records" list.
2. Diagnose: pick a symptom and tap Show likely causes. Tap "Notes and job summary".
3. Type a line under "What I have established". It saves as you type: there is no Save button.
4. Tap Add a photo. Take one with the camera, then add one from the photo library.
   Tap a photo, type a caption, and save it.
5. Tap Copy job summary. Open Notes or Messages and paste. Read it: it should list the
   vehicle, symptoms, what you have tried, what you have and one clear question.
   It must not contain your VIN.
6. Jobs: open any job, go to a step, tap Stuck. Check the "Job overview" and "All steps"
   buttons take you back out. Tap "Notes and job summary" from a step and add a note.
7. More, Verified values: search "wheel nut". Open it, type the figure from your paper
   manual, the unit and the page, and save. Open the brake job: the figure now shows
   as VERIFIED (my manual). Remove it again if it was only a test.
8. More, Service log: type the odometer reading and choose kilometres or miles.
9. Add a log entry with a "due next" reading a little above the current one. It shows
   under Due soon. Type a higher odometer reading: it moves to Overdue, and Home says so.
10. Finish any job: the last screen offers "Add to the service log".
11. More, My own faults and jobs: add a fault with a title, one cause and one symptom chip.
    Diagnose finds it from that chip, marked "My own entry".
12. More, Backup: tap Prepare backup, then Save backup file, then Save to Files.
    Open the Files app and check the file is there.
13. Delete the test note. Back in Backup, tap Choose a backup file, pick the file,
    and tap "Add to what is on this device". The note and its photo come back.
14. Turn on Aeroplane Mode, close the guide fully, reopen it, and repeat steps 3, 7 and 12.
15. More, Offline readiness: the backup line reads "Your records are backed up".

## Drive line, hubs and brakes batch checklist (stage 6, last batch)

Do this on the iPhone, from the Home Screen icon, after updating to version 0.9.0.
Have the paper workshop manual (Rear axle and final drive, Propeller shafts, Transfer
gearbox, Brakes and Maintenance sections) and `docs/REVIEW.md` to hand.

1. Home shows version 0.9.0, and stage 6 is ticked.
2. More, Content check: no errors and no notes, 20 faults and 12 jobs, all listed as
   needing your review.
3. Diagnose: tap "Clunk when taking up drive". The loose propeller shaft bolts and the
   universal joints are listed first, because they are the easiest to check. When asked
   whether there is movement in a universal joint, answer "yes": that cause is marked
   confirmed and offers the propshaft job.
4. Diagnose: start again and tap "Oil dripping under the middle of the vehicle". The
   bottom cover and intermediate shaft, a low oil level or blocked breather, and the
   output seal are all listed as likely.
5. Diagnose: start again and tap "Play at a wheel when rocked". Answer "no" to the front
   wheel question: the rear wheel bearing moves to the top, and the swivel pins disappear.
6. Diagnose: start again and tap "A wheel hub running hot". A red stop warning shows. A
   binding brake is listed with the two wheel bearings.
7. Diagnose: start again and tap "Brake pedal soft, spongy or sinking". A red stop warning
   shows, and the cause is air in the fluid or a fluid leak, not the vacuum pump.
8. Jobs: open "Rear wheel bearing replacement and hub adjustment" (23 steps) and compare
   its drawing with the front hub drawing.
9. Jobs: open "Propshaft UJ replacement (front and rear)" (13 steps). Step 3 marks the
   flanges, the sliding joint and the yokes before anything comes apart.
10. Jobs: open "Gearbox, transfer box and axle oil changes" (12 steps). Each drain and
    fill step can be skipped. Each drain step takes the filler plug out first.
11. Jobs: open "Brake pads and brake fluid bleed" (11 steps). The pad steps can be
    skipped for a bleed, and the bleed steps when nothing was opened.
12. Read against the manual: Rear axle, "Rear hub assembly" and "Hub components";
    Propeller shafts; Transfer gearbox, "Oil leaks" and "Oil seal locations"; Brakes,
    "Front brake pads", "Rear brake pads", "Brake system bleed" and "General brake service
    practice"; Maintenance, the gearbox, transfer box, axle and swivel oil pages. Note
    anything that does not match your vehicle, above all the rear caliper pins, whether
    your rear hubs have a stub axle oil seal, which universal joint size fits, and where
    the filler and drain plugs are on the ARB differential cover.
13. Field practice to judge for yourself, all marked CHECK AGAINST MANUAL: the whole
    method for pressing universal joint cups in and out (the manual pages read have no
    joint overhaul), pressing caliper pistons back with a lever, copper grease on pad
    edges, bleeding without a helper, bleeding the rear brakes only if a pipe was opened
    during the rear hub job (the manual lists a bleed), and every bush option.
14. Close the guide fully, turn on Aeroplane Mode, reopen it and repeat steps 3 and 11.

## Cooling, belt, oil pressure and electrical batch checklist (stage 6, third batch)

Do this on the iPhone, from the Home Screen icon, after updating.
Have the paper workshop manual (Cooling system, Electrical, Brakes and Engine sections)
and `docs/REVIEW.md` to hand.

1. Home shows the current version.
2. More, Content check: no errors, and every fault and job listed as needing your review.
3. Diagnose: tap "Temperature gauge high or in the red". A red stop warning shows. Low
   coolant and blocked radiator fins are listed first, with the head gasket below them.
4. Diagnose: start again and tap "Fan belt broken or come off". A red stop warning shows,
   and the broken belt cause has no bush fix.
5. Diagnose: start again and tap "Starter does nothing or only clicks". Battery terminals
   and earth straps are listed first. When asked whether the headlights go out completely
   when the key is turned, answer "yes": that cause is marked confirmed.
6. Diagnose: start again and tap "Oil light flickers at hot idle". The oil level is listed
   first. Tap "Oil light on while driving" as well: a red stop warning shows.
7. Diagnose: start again and tap "Brake pedal hard, needing much more force". A red stop
   warning shows. The vacuum pump and its hose are listed.
8. Diagnose: start again and tap "Coolant dripping at the front of the engine". The pump
   seal, the P-gasket and a hose or clip are all listed as likely.
9. Jobs: open "Timing belt and auxiliary belt inspection and replacement" (15 steps).
   Step 2 says there is no timing belt on your engine. Check the two drawings: how a belt
   drive works, and the tensioner wear lines. Neither shows the true belt route.
10. In that job, the steps from "Make room at the fan" to "Fit the belt" can each be
    skipped when the belt passes the inspection.
11. Read against the manual: Electrical, "Auxiliary drive belt"; Cooling system, "Fan cowl",
    "Viscous coupling and fan", "Thermostat", "Water pump" and "Auxiliary mounting bracket
    and gasket"; Brakes, "Vacuum pump" and "Servo non-return valve"; Engine, "Engine oil
    pressure test". Note anything that does not match your vehicle, above all the belt
    route, the direction the tensioner turns, and the alternator wiring.
12. Field practice to judge for yourself, all marked CHECK AGAINST MANUAL: slackening the
    expansion tank cap to slow a leak, taped hoses, the heater by-pass, the thumb test at
    the vacuum pump, regreasing a sealed tensioner bearing, thicker oil for a worn engine,
    tapping or bridging the starter solenoid, bump starting, and driving without an
    alternator.
13. Close the guide fully, turn on Aeroplane Mode, reopen it and repeat steps 3 and 9.

## Fuel, glow plug and turbo batch checklist (stage 6, second batch)

Do this on the iPhone, from the Home Screen icon, after updating.
Have the paper workshop manual (Fuel system and Cooling system sections) and
`docs/REVIEW.md` to hand.

1. Home shows the current version.
2. More, Content check: no errors, and every fault and job listed as needing your review.
3. Diagnose: tap "Black smoke". A blocked air filter is listed first and a boost hose
   second. Injectors come lower down.
4. Diagnose: start again and tap "Low power everywhere". The boost hose is first.
   A worn turbo and a worn injection pump are not in the "likely" group.
5. Diagnose: start again and tap "Hard to start from cold" and "White smoke on a cold
   start". The glow plug feed wire is listed first, because it is the easiest check. Tap
   "Most likely first": burnt-out glow plugs move to the top. Answer the questions, using
   "Not sure" where needed. When asked whether power reaches the glow plug feed, answer
   "no": the glow plug timer moves to the top, marked confirmed.
6. Diagnose: start again and tap "Will not switch off with the key". The stop solenoid
   stuck open is listed, with how to stall the engine.
7. Diagnose: start again and tap "Engine races by itself and will not slow
   down". A red stop warning shows the
   stall drill, and the cause has no bush fix.
8. Jobs: open "Coolant change, hose check and glow plug test" (17 steps). Check the two
   drawings: the cooling system fill and drain points, and the glow plugs.
9. In that job, step 2 asks what you have. The drain and refill steps can each be skipped
   when you are only doing the checks.
10. Read against the manual: Cooling system, "Drain and refill cooling system"; Fuel
    system, "Heater plugs", "Fuel injectors", "Fuel injection pump" and "Intercooler".
    Note anything that does not match your vehicle, above all where the glow plug timer
    and its fuse are, and the type of radiator and thermostat housing plugs fitted.
11. Field practice to judge for yourself, all marked CHECK AGAINST MANUAL: slackening
    injector unions at idle, softening a used injector washer, powering glow plugs by
    hand, sealant on an intercooler, and driving on a seized turbo.
12. Close the guide fully, turn on Aeroplane Mode, reopen it and repeat steps 3 and 8.

## Clutch batch checklist (stage 6, first batch)

Do this on the iPhone, from the Home Screen icon, after updating.
Have the paper workshop manual (Clutch section) and `docs/REVIEW.md` to hand.

1. Home shows the current version.
2. More, Content check: no errors, and every fault and job listed as needing your review.
3. Diagnose: tap "Fluid on the clutch pedal or in the footwell". The master cylinder
   leaking at the pedal end is listed first, with a link to job 10. The guide does not
   ask again whether there is fluid on the pedal.
4. Diagnose: start again and tap "Clutch pedal goes to the floor or stays down". Low fluid
   or air comes first. Answer "no" to a low reservoir and "yes" to the pedal sinking when
   held: the master cylinder seals move to the top.
5. Diagnose: start again and tap "Clutch pedal goes solid part-way down". The release
   fork is listed first, with a red stop warning. In Bush mode it shows clutchless driving
   with its risks, speed and distance.
6. Open any clutch cause and read the quick test. Each one says where to look for fluid,
   what the pedal feels like and what the slave push rod does.
7. Jobs: open "Clutch hydraulic bleed" (10 steps), "Clutch slave cylinder replacement"
   (16 steps) and "Clutch master cylinder replacement" (20 steps). Check the two drawings.
8. On the bleed step, tap Stuck, then "A tool is missing". You do not carry a bleed tube,
   so the stand-ins for it are listed.
9. Read each against the Clutch section of the manual: "Bleed hydraulic system",
   "Slave cylinder", "Master cylinder" and "Clutch pedal and master cylinder setting".
   Note anything that does not match your vehicle, above all how the air cleaner, trim
   and pedal box are arranged, and the type of pipe joint at the slave cylinder.
10. Close the guide fully, turn on Aeroplane Mode, reopen it and repeat steps 3 and 7.

## Content review checklist (stage 5)

Do this on the iPhone, from the Home Screen icon, after updating.
Have the paper workshop manual and `docs/REVIEW.md` to hand.

1. Home shows the current version and stage 5 ticked.
2. More, Content check: no errors, and every fault and job listed as needing your review.
3. Diagnose: tap "Chuffing or puffing from the engine". A gasket blown into a pushrod
   tube is listed first. Answer the follow-up questions and watch the list re-order.
4. Diagnose: start again and tap "Coolant hoses rock hard". Gas in the coolant from the
   gasket or from a cracked head comes first. Answer "yes" to a recent overheat and to
   a gasket already changed: the cracked or warped head moves up.
5. Diagnose: start again and tap "Whine or rattle from the timing cover". The first
   question asks whether the noise goes with the auxiliary belt off.
6. Open any cause. Switch between Bush and Workshop at the top and read both.
7. Jobs: open "Engine oil and filter". Read Before you start, then step through it.
   The drawing shows six numbered parts.
8. Jobs: open "Front wheel bearing replacement and hub adjustment". The drawing shows twelve
   numbered parts. Step 8 asks you to look at which hub nut type is fitted.
9. On any new step, try Explain simpler, Break this down, Why, and Stuck.
10. Read each fault and job against the manual section it names. Note anything wrong,
    anything that does not match your vehicle, and anything missing.
11. Close the guide fully, turn on Aeroplane Mode, reopen it and repeat steps 3 and 8.

## Edit and publish a change

1. Edit the file on the laptop.
2. Open `sw.js` and change the VERSION number near the top, for example from
   `1.0.0` to `1.0.1`. Without this, phones will not notice the change.
3. New content file: list it in `content/index.json`.
   New app file: add it to the SHELL list in `sw.js`.
4. Optional but recommended, if Node.js is installed: run `node tools/check.mjs`
   and `node tools/test.mjs` from the guide folder. Both should end with "0 failed".
   After a content change, `node tools/review.mjs` rewrites the review sheet.
5. Upload the changed files to GitHub the same way as before.
6. Wait up to 10 minutes, open the guide online, and tap Update now when the
   "Update available" bar appears. Your notes are not touched.
7. Run Test offline again.

If a listed file is missing, or a `.json` file has a typo that stops it being read,
the new version does not install. The phone keeps the old version and says so.

## Where your data lives

In the browser's on-device database (IndexedDB) for the web address the guide was
installed from. Nothing is sent anywhere. Each device keeps its own copy: the phone
and the laptop do not share notes. The only copy outside the device is the backup
file you save yourself.

## Backup routine

1. More, Backup. Leave "Include photos" ticked unless the file is too large to send.
2. Tap Prepare backup, then Save backup file. The iPhone share sheet opens.
3. Tap Save to Files and choose iCloud Drive, or On My iPhone when there is no signal.
4. Do this after every repair, after typing in verified values, and before any iOS update.
5. When you next have signal, check the file has reached iCloud Drive, or send it to
   yourself by email.
6. Once a month, open the newest backup with "Choose a backup file" and read the
   counts. Tap Cancel. That proves the file can be read without changing anything.

Home shows a notice when something has changed and no backup has been saved for 3 days.

The backup file can hold your VIN and your notes. Do not upload it to the public
GitHub folder.

To restore, or to copy your records to another device: More, Backup, Choose a backup
file, then "Add to what is on this device". "Replace everything on this device" is
for a new or wiped device and asks twice.

## Licences

Icons are from Lucide (https://lucide.dev), ISC licence, copied into `js/icons.js`.
No fonts, images or code are loaded from other websites.
