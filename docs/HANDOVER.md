# Handover notes

End-of-build notes for the Defender 110 300Tdi field guide, version 1.0.0,
written 28 December 2026. Not part of the running app.

Contents:

1. What you have
2. Folder structure
3. Host it free on GitHub Pages
4. Install on the iPhone
5. Offline test checklist
6. Backup routine
7. What is still UNVERIFIED or needs your review
8. What was tested, and what was not

## 1. What you have

- A Progressive Web App in plain HTML, CSS and JavaScript. No build step, no framework,
  no account, no API, and no network use once it is installed.
- 20 faults and 12 guided jobs, 14 line drawings, 247 glossary words, 88 symptom chips.
- Diagnose, Bush and Workshop modes, guided jobs, "I'm stuck" help, three explanation
  layers, job notes with photos, "Copy job summary", verified values, a service log
  with reminders, faults and jobs of your own, and backup to a file.
- Every fault and job is a draft written from general knowledge. None has been
  reviewed. The guide holds no torque, clearance, capacity, timing figure or part
  number of its own: each one shows "UNVERIFIED - check workshop manual" until you
  type it in from your paper manual.
- Bush repairs are temporary. The guide says so on every screen.
- Some work needs a garage, and the guide says so on the cause concerned: injection
  pump and injector overhaul, cylinder head testing and machining, clutch replacement
  (gearbox out), the inside of the gearbox, transfer box and axle differentials,
  worn engine bearings, and a failed timing drive.

## 2. Folder structure

```
defender-guide/
  index.html              The one page of the app
  manifest.webmanifest    Name, icon and colours used when installed
  sw.js                   Service worker: offline store and updates. VERSION lives here
  css/app.css             All styling. Dark theme and sunlight theme
  js/                     App code. One file per job it does
  js/screens/             One file per screen
  content/index.json      List of every content file. Add new files here
  content/vehicle.json    Facts about this vehicle
  content/symptoms.json   The symptom chips
  content/values.json     Every figure the guide refers to. All empty
  content/inventory.json  Tools, parts and consumables carried
  content/status.json     Review status of every fault and job
  content/stuck.json      General stuck help
  content/glossary.json   Plain-English meanings of workshop words
  content/faults/         One file per fault (20)
  content/jobs/           One file per guided job (12)
  content/diagrams/       Line drawings (.svg) used by job steps (14)
  docs/CONTENT-FORMAT.md  How to write and edit content
  docs/fault-template.json, docs/job-template.json   Templates to copy
  docs/REVIEW.md          Review sheet, entry by entry
  docs/HANDOVER.md        This file
  icons/                  App icons
  tools/check.mjs         Pre-upload check
  tools/test.mjs          Tests
  tools/review.mjs        Rewrites docs/REVIEW.md from the content
  README.md               Full folder list, file by file, and every stage checklist
```

Content (the `content` folder) is kept apart from the app code (`js`, `css`).
`docs`, `tools` and `README.md` are not part of the running app.

## 3. Host it free on GitHub Pages

Easiest from a laptop. GitHub Pages is free for public repositories.

1. Go to github.com and create a free account, or sign in.
2. Top right, select +, then New repository.
3. Name it `defender-guide`. Set visibility to Public. Switch Add README on. Select Create repository.
4. Unzip the guide on the laptop and open the folder so you can see `index.html`.
5. On the repository page select Add file, then Upload files.
6. Select everything inside the guide folder (files and folders) and drag it onto the page.
   `index.html` must sit at the top level of the repository, not inside another folder.
7. Choose Commit directly to the main branch, then select the green commit button.
8. Open Settings, then Pages in the left sidebar.
9. Under Source choose Deploy from a branch. Under Branch choose main and / (root). Select Save.
10. Wait up to 10 minutes, reload the Pages settings, and select Visit site.
    The address looks like `https://YOUR-NAME.github.io/defender-guide/`.

A free GitHub Pages site is public: anyone with the address can open the guide.
Your notes, log, photos and VIN are never on the site. They stay on your phone.
Never upload a backup file to the repository.

To publish a change later:

1. Edit the file on the laptop.
2. Open `sw.js` and change the VERSION number near the top, for example from
   `1.0.0` to `1.0.1`. Without this, phones will not notice the change.
3. New content file: list it in `content/index.json`. New app file: add it to the
   SHELL list in `sw.js`.
4. If Node.js is installed, run `node tools/check.mjs` and `node tools/test.mjs` from
   the guide folder. Both should end with "0 failed".
5. Upload the changed files to GitHub the same way as before.
6. Wait up to 10 minutes, open the guide online, and tap Update now when the
   "Update available" bar appears. Your records are not touched.
7. Run Test offline again.

## 4. Install on the iPhone

1. Open Safari and go to the site address. It must be Safari.
2. Tap the Share button. In the compact layout, tap the three dots first, then Share.
3. Scroll down and tap Add to Home Screen. If it is missing, scroll to the bottom,
   tap Edit Actions and add it.
4. Make sure Open as Web App is on, then tap Add.
5. While still online, open the guide from its new Home Screen icon. The Home Screen
   app has its own separate storage, so it downloads itself once more.
6. Wait until Home says "Ready to use offline".
7. Go to More, then Offline readiness, and tap Test offline.

Always open the guide from the Home Screen icon. Records typed in a Safari tab are not
shared with the Home Screen app, and they do not move between web addresses or between
devices. A backup file is the only way to move them.

## 5. Offline test checklist

Do this on the iPhone, from the Home Screen icon, before you rely on the guide.
Do it again after every update.

### Aeroplane mode

1. While online, Home shows "Ready to use offline" and version 1.0.0.
2. More, Offline readiness: tap Test offline. It should say every file passed.
3. Turn on Aeroplane Mode and turn Wi-Fi off.
4. Swipe the guide away in the app switcher so it is fully closed.
5. Open it again from the Home Screen. It should open normally.
6. Open every tab, and under More open every line. Nothing should fail to load.

### Full job run, still in Aeroplane Mode

7. Diagnose: tap a symptom chip, tap Show likely causes, answer one question,
   open a cause, tap Test this first.
8. Tap "Notes and job summary", type a line, add a photo, tap Copy job summary,
   and paste it into the Notes app to read it.
9. Jobs: open "Fuel filter, water drain and fuel system bleed". Answer Have or
   Don't have for each item on "Before you start".
10. Step through to the end with Done, using Explain simpler, Break this down, Why
    and Stuck at least once each. The drawing should show on the steps that have one.
11. Tick the checks on "How do I know it worked?", tap Finish job, then
    "Add to the service log" and save the entry.
12. More, Verified values: open a figure, type a test value, save, then remove it.

### Restart

13. Still in Aeroplane Mode, restart the phone.
14. Open the guide. The note, the photo, the log entry and the finished job are all
    still there, and the mode and theme you chose are kept.
15. More, Backup: tap Prepare backup, then Save backup file, then Save to Files,
    On My iPhone. Open the Files app and check the file is there.

### Update

16. Turn Aeroplane Mode off.
17. On the laptop, change VERSION in `sw.js` (for example to `1.0.1`) and upload `sw.js`.
18. Wait up to 10 minutes. Open the guide. An "Update available" bar appears.
19. Tap Update now. Home shows the new version, and your records are unchanged.
20. More, Offline readiness: tap Test offline again, then repeat steps 3 to 6.

If the phone has no signal when you open the guide, nothing changes: it keeps the
version it has and looks for an update next time it is online.

## 6. Backup routine

1. More, Backup. Leave "Include photos" ticked unless the file is too large to send.
2. Tap Prepare backup, then Save backup file. The iPhone share sheet opens.
3. Tap Save to Files and choose iCloud Drive, or On My iPhone when there is no signal.
4. Do this after every repair, after typing in verified values, and before any iOS update.
5. When you next have signal, check the file has reached iCloud Drive, or send it to
   yourself by email.
6. Once a month, open the newest backup with "Choose a backup file" and read the
   counts. Tap Cancel. That proves the file can be read without changing anything.
7. Keep the last three files and delete older ones.

Home shows a notice when something has changed and no backup has been saved for 3 days.

To restore, or to copy records to the laptop or a new phone: More, Backup, Choose a
backup file, then "Add to what is on this device". Where the same note or entry is
in both, the one changed most recently is kept. "Replace everything on this device"
is for a new or wiped device and asks twice.

Things that can lose the records on a device, and why the file matters:

- Removing the Home Screen icon normally deletes the guide's data on that phone.
- Clearing Safari website data may delete it.
- The phone showed "Persistent storage" as granted on your iPhone in stage 1. If that
  ever shows as not granted, the phone may clear the data when it is very short of space.
- Moving the guide to a different web address starts it empty.

The backup file can hold your VIN, your notes and your photos. Do not put it in the
public GitHub folder.

## 7. What is still UNVERIFIED or needs your review

Totals on 28 December 2026:

- Faults and jobs marked "general knowledge - needs my review": 32 of 32.
- Figures marked "UNVERIFIED - check workshop manual": 130 of 130.
- Steps and options marked CHECK AGAINST MANUAL: 385. They are listed one by one,
  under each fault and job, in `docs/REVIEW.md`.

The live lists are in the app: More, Verified values, "Still to do", and More,
Content check. They change as you work. This section is a snapshot.

How to clear an item:

1. Read the entry in the guide with the paper workshop manual open at the section named.
2. Correct the wording in the content file if it is wrong.
3. Type each figure into More, Verified values, with the manual page as the source.
4. When you are satisfied with an entry, change its status in `content/status.json`
   to `reviewed`, change VERSION in `sw.js`, and upload.

### Vehicle facts not yet confirmed

- VIN not recorded. Every part number is therefore unverified for this vehicle,
  which is a CKD/ROW build and may differ from UK-market parts lists.
- Odometer unit (kilometres or miles). Set it in More, Service log.
- Rear pinion oil seal: which flange type is fitted.
- Zeus timing gears: no maker's instructions carried. The guide assumes only what you
  told me, that the gear case shares the engine oil. Service and inspection details
  for the gear set are not in the guide.
- Which size of universal joint the propeller shafts take.
- Where the fill and drain plugs sit on the ARB rear differential cover.

### Points to read with particular care

- Brake bleeding order and method, and the rule used for the rear calipers.
- Stub axle oil seal and the hub layout on front and rear axles.
- Universal joint fitting: the method described is field practice, not the manual's.
- Pressing caliper pistons back and the use of copper grease: field practice.
- The used spare brake pads must be measured against the manual's minimum before fitting.
- The gearbox plug tool and the correct gear oils are not on your carried list.
- The front swivel pin housing, steering linkage and wheel balancing pages of the
  manual were not read when the drive line content was written.

### Faults and jobs needing your review

### Faults (20)

- Hard starting and air in the fuel system (`fault/air-in-fuel`)
- Failing lift pump (`fault/lift-pump`)
- Head gasket failure (`fault/head-gasket`)
- Cracked cylinder head after overheating (`fault/cracked-head`)
- Timing drive: wear, misalignment or failure (`fault/timing-drive`)
- Clutch hydraulics and clutch fork or pivot failure (`fault/clutch`)
- Dribbling injectors and black smoke (`fault/injectors`)
- Turbo failure and boost or intercooler hose leaks (`fault/turbo-boost`)
- Injection pump leaks, wear and stop solenoid faults (`fault/injection-pump`)
- Glow plug faults and cold-start white smoke (`fault/glow-plugs`)
- Top-end oil leaks: rocker cover, valve stem caps and manifold gasket (`fault/top-end-oil-leaks`)
- Overheating: fan coupling, radiator, thermostat, water pump and head gasket (`fault/overheating`)
- Vacuum pump failure (`fault/vacuum-pump`)
- Auxiliary belt squeal and tensioner bearing noise (`fault/aux-belt`)
- Water pump and P-gasket coolant leaks (`fault/water-pump-p-gasket`)
- Oil pressure light flicker at hot idle (`fault/oil-pressure`)
- Starter, solenoid and charging faults (`fault/starter-charging`)
- Clunk on take-up (`fault/takeup-clunk`)
- LT230 transfer box leaks and wear (`fault/lt230`)
- Wheel bearing, swivel pin and propshaft UJ wear (`fault/wheel-bearing-swivel-uj`)

### Jobs (12)

- Fuel filter, water drain and fuel system bleed (`job/fuel-filter-bleed`)
- Engine oil and filter (`job/engine-oil`)
- Front wheel bearing replacement and hub adjustment (`job/front-wheel-bearing`)
- Clutch hydraulic bleed (`job/clutch-bleed`)
- Clutch slave cylinder replacement (`job/clutch-slave`)
- Clutch master cylinder replacement (`job/clutch-master`)
- Coolant change, hose check and glow plug test (`job/coolant-glow`)
- Timing belt and auxiliary belt inspection and replacement (`job/belts`)
- Rear wheel bearing replacement and hub adjustment (`job/rear-wheel-bearing`)
- Propshaft UJ replacement (front and rear) (`job/propshaft-uj`)
- Gearbox, transfer box and axle oil changes (`job/driveline-oils`)
- Brake pads and brake fluid bleed (`job/brakes`)

### Figures to enter from the workshop manual

The section named beside each one is a best guess at where to look, and is itself
to be checked.

### Torques (55)

- Stop solenoid tightening torque (Nm). Likely section 19, Fuel system (injection pump), or section 06, Torque values.
- Lift pump fixing torque (Nm). Likely section 19, Fuel system (lift pump), or section 06, Torque values.
- Injector pipe union torque (Nm). Likely section 19, Fuel system (injectors and pipes), or section 06, Torque values.
- Injection pump fuel inlet banjo bolt torque (Nm). Likely section 19, Fuel system (injection pump), or section 06, Torque values.
- Sump drain plug torque (Nm). Likely the Maintenance section: 'Renew engine oil and filter'.
- Cylinder head bolt tightening: torque, angle stages and sequence. Likely the Engine section (cylinder head gasket), or the torque values at the end of that section.
- Rocker shaft fixings: torque and angle. Likely the Engine section (cylinder head gasket), or the torque values at the end of that section.
- Injector clamp nut torque (Nm). Likely the Fuel system section: 'Fuel injectors', or its torque values.
- Crankshaft pulley bolt torque (Nm). Likely the Engine section: 'Crankshaft pulley', or its torque values.
- Hub adjusting nut: first tightening, to seat the bearings (Nm). Front axle and final drive section: 'Front hub assembly'. Rear axle and final drive section: 'Rear hub assembly - 110/130'. Check that both pages give the same figure.
- Hub adjusting nut: final setting torque (Nm). Front axle and final drive section: 'Front hub assembly'. Rear axle and final drive section: 'Rear hub assembly - 110/130'. Check that both pages give the same figure.
- Hub locknut torque (Nm). Front axle and final drive section: 'Front hub assembly'. Rear axle and final drive section: 'Rear hub assembly - 110/130'. Check that both pages give the same figure.
- Hub driving member (drive flange) bolt torque (Nm). Front axle and final drive section: 'Front hub assembly'. Rear axle and final drive section: 'Rear hub assembly - 110/130'. Check that both pages give the same figure.
- Front brake caliper bolt torque (Nm). Likely the Front axle and final drive section: 'Front hub assembly', or its torque values, or the Brakes section.
- Brake disc to hub bolt torque (Nm). Likely the Front axle and final drive section: 'Front hub' overhaul.
- Road wheel nut torque (Nm). Likely the Front axle and final drive section: 'Front hub assembly', or its torque values. Differs between steel, alloy and heavy duty wheels.
- Clutch hose and pipe union torque (Nm). Likely the Clutch section: the note at the start of 'Master cylinder' and 'Slave cylinder'.
- Slave cylinder to bell housing bolt torque (Nm). Likely the Clutch section, or the torque values in the Manual gearbox section.
- Slave cylinder bleed screw torque (Nm). Likely the Clutch section, or its torque values. May not be given.
- Clutch pressure plate (cover) bolt torque (Nm). Likely the Clutch section: 'Clutch assembly'.
- Glow plug (heater plug) tightening torque (Nm). Likely the Fuel system section: 'Heater plugs'.
- Rocker cover breather valve bolt torque (Nm). Likely the Fuel system section: 'Heater plugs' (the breather valve comes off to reach no. 3).
- Injector spill return (leak-off) banjo bolt torque (Nm). Likely the Fuel system section: 'Fuel injectors'.
- Injection pump flange nut and bracket bolt torque (Nm). Likely the Fuel system section: 'Fuel injection pump'.
- Boost signal pipe banjo bolt torque at the injection pump (Nm). Likely the Fuel system section: 'Fuel injection pump'.
- Turbocharger to exhaust manifold nut torque (Nm). Likely the Manifold and exhaust system section.
- Inlet and exhaust manifold nut torque (Nm). Likely the Manifold and exhaust system section: 'Manifolds and gasket'.
- Viscous fan coupling tightening torque (left-hand thread) (Nm). Likely the Cooling system section: 'Viscous coupling and fan'.
- Thermostat outlet elbow bolt torque (Nm). Likely the Cooling system section: 'Thermostat'.
- Water pump fixing bolt torque (Nm). Likely the Cooling system section: 'Water pump'.
- Water pump and power steering pump pulley bolt torque (Nm). Likely the Cooling system section: 'Water pump'.
- Auxiliary belt tensioner fixing nut torque (Nm). Likely the Cooling system section: 'Water pump' and 'Auxiliary mounting bracket and gasket'.
- Auxiliary mounting bracket (P-gasket) bolt and nut torque (Nm). Likely the Cooling system section: 'Auxiliary mounting bracket and gasket'.
- Fan pulley bolt torque (Nm). Likely the Cooling system section: 'Fan pulley'.
- Brake vacuum pump fixing bolt torque (Nm). Likely the Brakes section: 'Vacuum pump'.
- Oil pressure switch tightening torque (Nm). Likely the Engine section, or Engine torque values.
- Engine oil sump bolt torque (Nm). Likely the Engine section: 'Engine oil sump'.
- Rocker cover fixing torque (Nm). Likely the Engine section: 'Cylinder head gasket' or 'Valve clearances', or Engine torque values.
- Tappet (valve adjuster) locknut torque (Nm). Likely the Engine section: 'Valve clearances - check and adjust'.
- Starter motor fixing torque (Nm). Likely the Electrical section: 'Starter motor', or Engine torque values.
- Rear brake caliper bolt torque (Nm). Rear axle and final drive section: 'Rear hub assembly - 110/130', refit.
- Rear stub axle to axle casing bolt torque (Nm). Rear axle and final drive section: 'Stub axle components'.
- Propeller shaft flange nut and bolt torque (Nm). Rear axle and final drive section: 'Rear axle', refit, and Brakes section: 'Transmission brake shoes', refit. Also the Propeller shafts section.
- Rear lower link and upper link (A-frame) fixing torque (Nm). Rear suspension section: 'Suspension link - lower', 'Suspension link - upper', and its torque values.
- A-frame pivot ball joint to axle bracket nut torque (Nm). Rear axle and final drive section: 'Rear axle', refit, and the Rear suspension section torque values.
- Front radius arm fixing torques (axle end and chassis end) (Nm). Front suspension section: 'Radius arm', and its torque values.
- Panhard rod fixing torque (Nm). Front suspension section: 'Panhard rod', and its torque values.
- Handbrake drum adjuster bolt: torque used to lock the drum before backing off (Nm). Maintenance section: 'Check operation of handbrake', and Brakes section: 'Transmission brake shoes'.
- Handbrake drum retaining screw torque (Nm). Brakes section: 'Transmission brake shoes'.
- Transfer box output flange nut torque (Nm). Transfer gearbox section: torque values. The seal renewal is in the LT230 overhaul manual.
- Transfer box bottom cover and cover plate bolt torque (Nm). Transfer gearbox section: torque values.
- R380 gearbox drain and filler/level plug torque (Nm). Maintenance section: 'Renew gearbox oil'.
- Transfer box drain and filler/level plug torque (Nm). Maintenance section: 'Renew transfer gearbox oil'.
- Brake caliper bleed screw torque (Nm). Brakes section: torque values.
- Steering ball joint (track rod end and drag link end) nut torque (Nm). Steering section: 'Track rod and linkage' and 'Drag link and drag link ends', and its torque values.

### Clearances (7)

- Cylinder head face: maximum allowed warp (mm). Likely the engine overhaul manual, cylinder head section. May not be in the vehicle workshop manual.
- Cylinder head: maximum that may be machined off (mm). Likely the engine overhaul manual, cylinder head section. May not be in the vehicle workshop manual.
- Valve (tappet) clearance, inlet and exhaust (mm). Likely the Engine section: 'Valve clearances - check and adjust', or Engine tuning data.
- Clutch pedal height: lower edge of the pedal to the floor, without a mat (mm). Likely the Clutch section: 'Clutch pedal and master cylinder setting'.
- Free play between the master cylinder push rod and piston (mm). Likely the Clutch section: 'Clutch pedal and master cylinder setting'.
- Minimum free play at the clutch pedal before pressure is felt (mm). Likely the Clutch section: 'Clutch pedal and master cylinder setting'.
- Turbocharger shaft play limits, side to side and end to end (mm). Likely the engine overhaul manual, or the turbocharger maker data. May not be in the workshop manual.

### End-float (2)

- Hub bearing end float (mm). Front axle and final drive section: 'Front hub assembly'. Rear axle and final drive section: 'Rear hub assembly - 110/130'. Check that both pages give the same figure.
- Front drive shaft end play at the driving member (mm). Likely the Front axle and final drive section: 'Front hub assembly', or its torque values.

### Preload (1)

- Swivel pin bearing preload (pull to turn the housing, measured with a spring balance). Likely the Front axle and final drive section: 'Swivel pin housing' overhaul.

### Timing (1)

- Injection pump timing setting and method. Likely the Fuel system section (injection pump) and the Engine section ('Camshaft drive belt').

### Capacities (9)

- Engine oil capacity with filter (litres). Likely section 09, Lubricants, fluids and capacities.
- Cooling system capacity (litres). Likely the Lubricants, fluids and capacities section.
- Swivel pin housing: oil or one-shot grease, and quantity. Likely the Maintenance section: 'Renew swivel pin housing oil', and Lubricants, fluids and capacities.
- Extra coolant added to the expansion tank after the radiator is full (litres). Likely the Cooling system section: 'Drain and refill cooling system'.
- R380 gearbox oil capacity (litres). Lubricants, fluids and capacities section: capacities.
- LT230 transfer box oil capacity (litres). Lubricants, fluids and capacities section: capacities.
- Front axle differential oil capacity (litres). Lubricants, fluids and capacities section: capacities.
- Rear axle (Salisbury, 110) differential oil capacity (litres). Lubricants, fluids and capacities section: capacities.
- Quantity of new brake fluid to have ready for a full bleed (litres). Brakes section: 'Brake system bleed', equipment required.

### Pressures (6)

- Cylinder compression pressure and allowed difference between cylinders (bar). Likely the Engine section: 'Cylinder compression test'.
- Expansion tank cap pressure rating (bar). Likely the Cooling system section, or General specification data. Often stamped on the cap.
- Turbocharger boost pressure at the test point (bar). Likely the Fuel system section: 'Turbocharger boost pressure - check', and Engine tuning data.
- Injector opening pressure (bar). Likely Engine tuning data. Set and tested only by a diesel injection specialist.
- Engine oil pressure at idle, engine at normal running temperature (bar). Likely the Engine section: 'Engine oil pressure test'.
- Tyre pressures, front and rear, for the load carried (bar). Wheels and tyres section, and the tyre maker for a non-standard tyre size.

### Other specifications (34)

- Glow plug resistance when good (ohm). Likely section 19, Fuel system (glow plugs), or section 86, Electrical.
- Fuel filter: how far to tighten after the seal touches. Likely section 19, Fuel system (fuel filter element). Often printed on the filter itself.
- Oil filter: how far to tighten by hand after the seal touches. Likely the Maintenance section: 'Renew engine oil and filter'. Often printed on the filter as well.
- Engine oil grade and specification. Likely the Lubricants, fluids and capacities section: recommended lubricants.
- Engine oil and filter change interval. Likely the Maintenance section: service schedule and special operating conditions.
- How many times cylinder head bolts may be reused. Likely the Engine section (cylinder head gasket), or the torque values at the end of that section.
- Head gasket thickness grade (number of identification holes). Likely the Engine section (cylinder head gasket), or the torque values at the end of that section.
- Timing belt change interval (standard engine only). Likely the Maintenance section: service schedule.
- Hub adjusting nut: how far to back off after seating. Front axle and final drive section: 'Front hub assembly'. Rear axle and final drive section: 'Rear hub assembly - 110/130'. Check that both pages give the same figure.
- Clutch fluid specification. Likely the Lubricants, fluids and capacities section: recommended lubricants and fluids. Also printed on the reservoir cap.
- Clutch fluid level in the reservoir. Likely the Maintenance section: 'Check/top up clutch fluid reservoir'.
- How long the glow plugs are powered before a cold start (s). Likely the Fuel system section: 'Description' and 'Operation', or the Electrical section.
- Engine idle speed, warm (rev/min). Likely Engine tuning data, and the Fuel system section: 'Low and high idle speed adjustment'.
- Coolant mixture: proportion of anti-freeze to water. Likely the Cooling system section: 'Drain and refill cooling system', and Lubricants, fluids and capacities.
- Anti-freeze (coolant) type. Likely the Lubricants, fluids and capacities section: recommended lubricants and fluids.
- How long to idle the engine after refilling the coolant (min). Likely the Cooling system section: 'Drain and refill cooling system'.
- Coolant change interval. Likely the Maintenance section: maintenance schedule.
- Coolant level in the expansion tank, cold. Likely the Cooling system section: 'Drain and refill cooling system', and the Maintenance section.
- Temperature at which the thermostat starts to open (deg C). Likely the Cooling system section: 'Thermostat'.
- Battery voltage at rest, fully charged (V). Likely the Electrical section: 'Charging system check'. Also the battery maker data for your Optima battery.
- Charging voltage at the battery with the engine running (V). Likely the Electrical section: 'Generator' and 'Charging system check'. Also the maker data for your uprated alternator.
- Greatest allowed voltage drop in the charging circuit, positive side and earth side (V). Likely the Electrical section: 'Testing in position: charging circuit resistance test'.
- Handbrake drum adjuster bolt: how far to slacken after locking the drum (turns). Maintenance section: 'Check operation of handbrake'.
- Handbrake lever: number of ratchet notches to fully on (notches). Maintenance section: 'Check operation of handbrake'.
- R380 gearbox oil type. Lubricants, fluids and capacities section: 'Recommended lubricants and fluids'.
- LT230 transfer box oil grade. Lubricants, fluids and capacities section: 'Recommended lubricants and fluids'.
- Front and rear axle differential oil grade. Lubricants, fluids and capacities section: 'Recommended lubricants and fluids'.
- Axle drain and filler/level plug: size of the square drive (mm). Maintenance section: 'Renew front and rear axle oil'.
- Gearbox, transfer box and axle oil change intervals. The separate Service Maintenance Schedule sheets, and Maintenance section.
- Brake fluid specification. Lubricants, fluids and capacities section: 'Recommended lubricants and fluids'.
- Brake fluid renewal interval. Maintenance section: 'Special operating conditions', hydraulic brake fluid.
- Minimum brake pad friction material thickness (mm). Maintenance section: brake pad check, or Brakes section.
- Minimum brake disc thickness, front (vented) and rear (mm). Brakes section: 'Front brake discs' and 'Rear brake disc'.
- Propeller shaft universal joint and sliding joint greasing interval. The separate Service Maintenance Schedule sheets, and Maintenance section: 'Special operating conditions'.

### Part numbers (15)

- Injector leak-off pipe part number. Parts catalogue, fuel injection section. Not in the workshop manual.
- Fuel filter part number. Parts catalogue, fuel system section. Not in the workshop manual.
- Oil filter part number. Parts catalogue, engine lubrication section. Not in the workshop manual.
- Hub wheel bearing part number. Parts catalogue, front and rear axle sections. Not in the workshop manual.
- Hub grease seal part number. Parts catalogue, front and rear axle sections. Not in the workshop manual.
- Clutch master cylinder part number. Parts catalogue, clutch section. Not in the workshop manual.
- Clutch slave cylinder part number. Parts catalogue, clutch section. Not in the workshop manual.
- Clutch flexible hose part number. Parts catalogue, clutch section. Not in the workshop manual.
- Clutch release fork (release lever) part number. Parts catalogue, clutch section. Not in the workshop manual.
- Glow plug part number. Parts catalogue, fuel system or electrical section. Not in the workshop manual.
- Injector copper sealing washer part number. Parts catalogue, fuel system section. Not in the workshop manual.
- Air cleaner element part number. Parts catalogue. Not in the workshop manual.
- Auxiliary drive belt part number or length. Parts catalogue. Not in the workshop manual.
- Brake pad set part numbers, front (vented disc) and rear (110). Parts catalogue. Not in the workshop manual.
- Propeller shaft universal joint part number or size. Parts catalogue. Not in the workshop manual.

## 8. What was tested, and what was not

Tested, on 28 December 2026:

- The content check (`node tools/check.mjs`): 14 checks passed.
- The automated tests (`node tools/test.mjs`): 201 passed, 0 failed.
- Every screen in a desktop Chromium browser set to iPhone size (393 by 852), in both
  themes, at widths of 320 and 1280, online and offline, with no errors logged.
- Notes, photos, the job summary, verified values, the service log, own entries,
  backup, import by adding and by replacing, and refusal of a bad file.
- The update from version 0.9.0 to 1.0.0, with progress kept.

Not tested, because it needs your phone:

- Everything on a real iPhone. Stages 1 to 6 you confirmed yourself; stage 7 is new.
- "Save backup file" through the iPhone share sheet to Files. On the test browser
  only "Download" could be used.
- The camera and the photo picker.
- How much photo storage iOS allows before it objects. Photos are shrunk to at most
  1600 pixels on the long side to keep them small.

Not done, by design:

- The guide does not suggest service intervals. You type them in from the manual
  (likely section 10, Maintenance. CHECK AGAINST MANUAL).
- There is no sync between devices.
