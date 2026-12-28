# Content format

All the knowledge in the guide is plain JSON in the `content/` folder. The app code never
contains a fault, a symptom or a figure. You can edit these files in any text editor.

After any edit:

1. Run `node tools/check.mjs` and `node tools/test.mjs` (optional, needs Node.js 18 or newer).
2. Change `VERSION` at the top of `sw.js`.
3. Upload. The app shows "Update available".

A mistake cannot break the installed app. Every file is checked when the app opens. A file
with an error is left out and reported on More > Content check, and everything else carries
on working. A file that is not valid JSON stops the new version installing at all, so the
old version stays in use.

## Files

| File | Schema | What it holds |
| --- | --- | --- |
| `content/index.json` | | The list of content files. A file not listed here is not stored for offline use. |
| `content/symptoms.json` | `symptoms/1` | The symptom chips, their groups and the other words that mean the same thing. |
| `content/values.json` | `values/1` | Every figure the guide refers to. No figure is stored here: `value` is always `null`. |
| `content/inventory.json` | `inventory/1` | Tools, parts and consumables, and whether each is carried. |
| `content/status.json` | `status/1` | Review status of every fault and job. |
| `content/vehicle.json` | `vehicle/1` | What is fitted to this vehicle. |
| `content/faults/*.json` | `fault/1` | One fault per file. |
| `content/jobs/*.json` | `job/1` | One guided job per file. |
| `content/diagrams/*.svg` | | One line drawing per file, used by job steps. |
| `content/stuck.json` | `stuck/1` | General stuck help used on every step and test, and the "cannot help further" wording. |
| `content/glossary.json` | `glossary/1` | Plain-English meanings of workshop words. |

This document is extended at each stage.

Any key that starts with `_` (for example `_readme`) is ignored, so you can leave yourself notes.

## Rules that the checker enforces

- Ids are lower-case words joined by hyphens: `stop-solenoid-closed`.
- No figures in the text. A torque, pressure, capacity, clearance, timing figure or part number
  typed straight into a sentence is flagged. Add it to `content/values.json` with
  `"value": null` and refer to it in the text as `[[its-id]]`. The app shows it as
  "UNVERIFIED - check workshop manual" until you type the real figure into the Verified values
  screen (More, Verified values), after which it shows as "VERIFIED (my manual)".
- Every fault needs at least one safety warning.
- Every cause needs exactly one of `bush` (a bush fix with its limits) or `noSafeBush`
  (a sentence saying why there is none).
- Every symptom id, tool id, part id and figure id used in a fault must exist in the matching file.
- A question must name causes that are in the same fault file.
- Every job needs at least one safety warning, exactly one of `bush` or `noSafeBush`, at
  least one step, at least one "how do I know it worked" check, and wording for a garage.
- Every job step needs `do`, `expect` and `mistake`. Step ids must not repeat within a job.
- A tool or part named in a step's `needs` must be in the job's own `tools`, `parts` or
  `consumables` list.
- A drawing named by a step must be a loaded `.svg` file.
- If the same question id is used in two faults, the wording must be identical. It is asked once.
- Every job step and every cause needs `explain` and `stuck` (see below).
- A stuck branch of kind `bush` must state its `limits`. A branch of kind `stop` must say
  why in `unsafe`.
- A stuck branch cannot `need` the same item it stands in `for`, and two branches in one
  list cannot share a title.
- A `see` link in a stuck branch must point at a fault, cause, job or step that exists.
  A link to a fault or job that is not written yet is a note, not an error.
- Every tool, part and consumable of a job should have at least one stuck branch written
  `for` it. A missing one is a note, not an error.

## Adding a fault

1. Copy `docs/fault-template.json` to `content/faults/your-fault.json` and rewrite it.
2. Add `"content/faults/your-fault.json"` to the list in `content/index.json`.
3. Add `{ "id": "fault/your-fault", "status": "general knowledge - needs my review" }` to `content/status.json`.
4. If it needs a symptom chip that does not exist, add one to `content/symptoms.json`.
5. Run the checks, change `VERSION` in `sw.js`, upload.

## Adding a fault or a job on the phone

More, My own faults and jobs has a form for each, and a box to paste a filled-in
template. The entry is checked against the same schema as the built-in files and is
refused, with the reasons listed, if something is missing. Nothing needs uploading.

- It is stored with your records on that device, not in the `content` folder, so it is
  in your backup file and not on the website.
- It shows the tag "My own entry", has no review status, and its text is not searched
  for typed-in figures. Check anything you write against the workshop manual.
- It cannot replace a built-in fault or job. Its id starts with `my-`.
- To make it part of the guide for good: open it, tap "Copy as JSON", and on a laptop
  save the text as a file in `content/faults` or `content/jobs`. Then follow the
  numbered steps for adding a fault or a job in this file. The checker will then hold it to the
  full rules, including "no figures in the text".

## Fault fields

| Field | Required | Meaning |
| --- | --- | --- |
| `schema` | yes | Always `"fault/1"`. |
| `id` | yes | Unique id, also used in `status.json` as `fault/<id>`. |
| `number` | no | Position in the list of 20 preloaded faults. |
| `title`, `summary` | yes | Plain English. |
| `system` | yes | One of: engine, fuel, cooling, electrical, clutch, transmission, axles, brakes, steering and suspension. |
| `vehicleNote` | no | Anything particular to this vehicle. |
| `keywords` | no | Other words someone might type for this fault. |
| `safety` | yes | List of warnings, at least one. |
| `causes` | yes | List of causes, see below. |
| `questions` | yes | Yes/no follow-up questions, see below. May be an empty list. |

## Cause fields

| Field | Required | Meaning |
| --- | --- | --- |
| `id`, `title` | yes | |
| `commonness` | yes | `very common`, `common`, `occasional` or `rare`, on this engine. |
| `fits` | yes | Symptom id mapped to `hallmark`, `often` or `sometimes`. |
| `keywords` | no | Words that point straight at this cause. |
| `why` | yes | Why this cause produces these symptoms. |
| `quickTest` | yes | `steps`, `pass`, `fail`, `ifPass` (`rulesOut`, `weakens` or `nothing`), `ifFail` (`confirms` or `supports`), `difficulty` (1 to 5), `minutes`, and optional `tools` (inventory ids) and `also` (free text). |
| `fieldFix` | yes | `yes`, `temporary` or `no`. |
| `bush` | one of these two | `achieves`, `steps`, `lastsFor`, `risks`, `maxSpeed`, `maxDistance`, and optional `difficulty`, `minutes`, `tools`, `parts`, `also`. |
| `noSafeBush` | one of these two | A sentence. Shown as "No safe bush option". |
| `workshop` | yes | `summary`, `garage` (what to tell a garage), and optional `steps`, `parts`, `tools`, `specialTools`, `also`, `garageOnly`, `difficulty`, `minutes`. |
| `job` | no | Id of the guided job for this repair (stage 3). |
| `seeFault` | no | Id of another fault that covers this cause in more depth. |
| `checkManual` | no | `true` shows "CHECK AGAINST MANUAL" on the cause. |
| `stop` | no | A warning shown in red when this cause is likely or confirmed. |
| `explain` | yes | The three explanation layers for the quick test. See "Explanation layers". |
| `stuck` | yes | Stuck help for the quick test. Must include `unexpected`. See "Stuck help". |

A step is either a sentence, or `{ "text": "...", "checkManual": true }` for a step you are
not confident about.

Write speeds and distances metric first with imperial in brackets. Word `maxDistance` as a
cautious checking interval, not as a guaranteed safe distance.

## Question fields

```json
{
  "id": "solenoid-clicks",
  "text": "Does the stop solenoid click when the ignition is switched on?",
  "help": "Optional. How to find the answer.",
  "yes": { "stop-solenoid-closed": "weakens" },
  "no": { "stop-solenoid-closed": "confirms" }
}
```

`skipIfSymptom` is optional: a list of symptom ids. If one of those chips is already picked,
the question is not asked, because the chip has already answered it. For example
`"skipIfSymptom": ["clutch-fluid-pedal"]` on the question "Is there fluid on the clutch pedal arm?".


Each answer maps cause ids to one of `confirms`, `supports`, `weakens` or `rulesOut`.

## How causes are ranked

The rules are at the top of `js/diagnose.js`. In short, each cause scores:

- how common it is: very common 4, common 3, occasional 2, rare 1
- plus each chosen symptom it explains: hallmark 6, often 4, sometimes 2
- plus 3 for each of its keywords found in the typed description
- plus each answer or test result: confirms +10, supports +4, weakens -4

`rulesOut` moves a cause to the Ruled out list, unless something else confirms it. Causes
within 60% of the best score are Likely, within 30% Possible, the rest Unlikely. Inside each
group the easiest, quickest check comes first. The next question asked is the one that would
move the Likely and Possible causes the most.

## Adding a job

1. Copy `docs/job-template.json` to `content/jobs/your-job.json` and rewrite it.
2. Add `"content/jobs/your-job.json"` to the list in `content/index.json`.
3. Add `{ "id": "job/your-job", "status": "general knowledge - needs my review" }` to `content/status.json`.
4. To link a cause in a fault to the job, give the cause `"job": "your-job"`.
5. Run the checks, change `VERSION` in `sw.js`, upload.

## Job fields

| Field | Required | Meaning |
| --- | --- | --- |
| `schema` | yes | Always `"job/1"`. |
| `id` | yes | Used in the address and in `"job"` links from causes. |
| `number` | no | Position in the job menu. |
| `title`, `summary` | yes | Shown at the top of the job. |
| `system` | yes | One of the fixed list, for example `fuel`, `clutch`, `axles`. |
| `vehicleNote` | no | Anything particular to this vehicle. |
| `manual` | no | The likely section of the workshop manual. |
| `minutes`, `difficulty` | yes | Time in minutes, and difficulty from 1 (very easy) to 5 (specialist). |
| `safety` | yes | List of warnings. They must be ticked as read before Start works. |
| `tools`, `parts`, `consumables` | yes | Lists of ids from `content/inventory.json`. May be empty lists. |
| `also` | no | Things needed that are not on the carried list, in plain words. |
| `specialTools` | no | Special tools, in plain words. |
| `before` | no | Things to do or know before step 1. |
| `steps` | yes | The steps, in order. See below. |
| `worked` | yes | `checks`: the list shown under "How do I know it worked?". `ifNot`: what to do if a check fails. |
| `bush` or `noSafeBush` | exactly one | The same `bush` block as a cause uses, or a sentence saying why there is none. |
| `garage` | yes | What to tell a garage if you are not doing the job yourself. |
| `stuck` | no | Stuck branches that apply to every step of the job, mostly stand-ins for its tools and parts. |

## Step fields

Each step is shown on a screen of its own.

| Field | Required | Meaning |
| --- | --- | --- |
| `id` | yes | Ticks are saved against this id. If you rename it, the tick for that step is lost. |
| `title` | yes | Short name of the step. |
| `do` | yes | List of short instructions, one action each. |
| `expect` | yes | What you should see or feel. |
| `mistake` | yes | What a mistake looks like. |
| `warning` | no | Shown in red above the step. |
| `checkManual` | no | `true` shows CHECK AGAINST MANUAL. Use it on any step you are not sure of. |
| `needs` | no | Ids of the tools and parts this step uses. The step warns if you said you do not have one. |
| `diagram` | no | `id` of a drawing, a `caption`, and `labels`: one line of text for each numbered pin. |
| `bushNote` | no | An extra line shown only in Bush mode. |
| `skipIf` | no | The end of the sentence "Skip it if ...". Adds a Skip button to the step. |
| `explain` | yes | The three explanation layers. See below. |
| `stuck` | yes | Stuck help for this step. Must include `ifStop` and `unexpected`. See below. |

## Explanation layers

Every job step and every cause has an `explain` block. Nothing is written at run time:
the buttons only reveal what is in the file.

| Field | Required | Meaning |
| --- | --- | --- |
| `simpler` | yes | A list with one or more versions of the step, each simpler than the one before. Each tap of "Explain simpler" shows the next. Two is usual. |
| `breakdown` | yes | A list of two or more small actions, shown by "Break this down". |
| `why` | yes | One or two sentences: why the step matters and what goes wrong without it. |

The app also looks for glossary words in the step and lists them under "Words used here".

## Stuck help

A `stuck` block holds a list of branches for each of five problems:

| Key | The button the user taps |
| --- | --- |
| `missing-tool` | I don't have the tool |
| `seized` | A fastener is seized or rounded |
| `no-part` | I don't have the part |
| `unexpected` | The result is not as expected |
| `damage` | I found a leak or damage |

"I don't understand" is the sixth button. It has no branches: it shows the `explain` layers.

A step's `stuck` block must also have `ifStop`: how to leave the vehicle safe if the job
stops at this step. On a cause, `ifStop` is optional.

Each branch:

| Field | Required | Meaning |
| --- | --- | --- |
| `kind` | yes | `substitute` (another tool or part), `method` (another way to do it), `bush` (a temporary fix), `check` (look at something else first) or `stop` (do not continue). |
| `title` | yes | Short and specific. Shown as the heading of the card. |
| `steps` | yes, except for `stop` | What to do, one action per line. |
| `for` | no | The inventory id this branch stands in for. Shown first when the user said they do not have that item. |
| `needs` | no | Inventory ids this branch uses. If the user said they do not have one, the branch is hidden. |
| `also` | no | Things needed that are not on the carried list, in plain words. |
| `risk` | no | What can go wrong. |
| `limits` | `bush` only, required | How long it lasts and how far or fast to go. |
| `unsafe` | `stop` only, required | Why continuing is unsafe or could cause damage. Shown in red. |
| `see` | no | A link: `{ "fault": "...", "cause": "..." }` or `{ "job": "...", "step": "..." }`. Used by `check` branches to point at the next-best cause. |
| `checkManual` | no | `true` shows CHECK AGAINST MANUAL on the branch. |
| `notFor` | general file only | Systems the branch must not be offered on. Heat is `notFor` fuel, brakes and clutch. |

### Where branches come from, and the order shown

1. The step's or cause's own `stuck` block.
2. The job's `stuck` block (jobs only).
3. `content/stuck.json`, the general file.

If two have the same title, the more specific one is kept. Within the list, a stand-in for
something the user said they do not have comes first, `stop` branches come last, and
anything the user marked "No good" drops below the rest.

### What is hidden, and what is set aside

- Hidden: a branch that `needs` an item answered "Don't have" on the job's "What do you
  actually have with you?" list. If no answer was given, the carried list in
  `content/inventory.json` is used. The screen says how many are hidden and why, with a
  button to show them anyway.
- Set aside: a job-wide or general stand-in `for` an item the user does have. These are
  behind a "Show them" button, so the list stays short.

### When nothing fits

When every usable branch is marked "No good", or the user taps "None of these fit", the
app shows `cannotHelp` from `content/stuck.json`, then the step's `ifStop`, then the job's
or cause's wording for a garage. The step is marked as stopped until it is ticked, skipped
or cleared.

## Glossary

`content/glossary.json` holds a list of `terms`. Each has an `id`, the `term`, what it
`means` in one or two sentences, and optionally `also` (other names for the same thing)
and `see` (ids of related terms). Keep meanings free of figures.

## Drawings

A drawing is a small `.svg` file in `content/diagrams/`, listed in `content/index.json`.
Its file name without `.svg` is its id. Draw your own: do not copy pictures from a
copyrighted manual.

Rules the checker enforces:

- The file starts with `<svg`, has a `viewBox`, and ends with `</svg>`.
- No `<script>`, `<style>`, `<image>`, `<foreignObject>`, `on...=` attributes or links to
  other websites. A drawing is lines and shapes only.
- If a step lists a different number of `labels` than the drawing has pins, a note is shown.

So that a drawing follows the dark and sunlight themes, do not set colours in the file.
Give each shape one of these classes instead:

| Class | Use |
| --- | --- |
| `d-line` | A main outline or a pipe. |
| `d-body` | A filled solid part. |
| `d-hi` | The part the step is about. Drawn in the highlight colour. |
| `d-thin` | Light detail: hatching, a second position, a container. |
| `d-flow`, `d-flow-head` | An arrow showing movement or flow, and its arrowhead. |
| `d-lead` | A thin leader line from a pin to the part. |
| `d-text`, `d-note` | Text inside the drawing. Prefer numbered pins and `labels`. |

A numbered pin is written like this. The number in `data-pin` matches the position of its
text in the step's `labels` list:

```
<g class="d-pin" data-pin="1"><circle cx="222" cy="24" r="11"/><text x="222" y="24">1</text></g>
```

`content/diagrams/fuel-filter.svg` is a short example to copy.

## How job progress is saved

Progress is stored on the device, one record per job: whether the safety warnings were
ticked, your Have / Don't have answers, the step you were on, the steps ticked and skipped,
any notes typed on the Stuck screen, the stuck options marked "No good", the step you
stopped at if the guide could not help, the "how do I know it worked" ticks and the finish
date. If you edit a job later, ticks for steps that no longer exist are dropped and the
rest are kept.
