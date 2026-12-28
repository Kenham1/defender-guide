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

Stuck branches and explain-simpler layers are added in stage 4. This document is extended
at each stage.

Any key that starts with `_` (for example `_readme`) is ignored, so you can leave yourself notes.

## Rules that the checker enforces

- Ids are lower-case words joined by hyphens: `stop-solenoid-closed`.
- No figures in the text. A torque, pressure, capacity, clearance, timing figure or part number
  typed straight into a sentence is flagged. Add it to `content/values.json` with
  `"value": null` and refer to it in the text as `[[its-id]]`. The app shows it as
  "UNVERIFIED - check workshop manual" until you type the real figure into the Verified values
  screen (stage 7), after which it shows as "VERIFIED (my manual)".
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

## Adding a fault

1. Copy `docs/fault-template.json` to `content/faults/your-fault.json` and rewrite it.
2. Add `"content/faults/your-fault.json"` to the list in `content/index.json`.
3. Add `{ "id": "fault/your-fault", "status": "general knowledge - needs my review" }` to `content/status.json`.
4. If it needs a symptom chip that does not exist, add one to `content/symptoms.json`.
5. Run the checks, change `VERSION` in `sw.js`, upload.

An in-app form for adding faults and jobs is part of stage 7.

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
any notes typed on the Stuck screen, the "how do I know it worked" ticks and the finish
date. If you edit a job later, ticks for steps that no longer exist are dropped and the
rest are kept.
