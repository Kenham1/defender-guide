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

Guided jobs (`job/1`) are added in stage 3, and stuck branches and explain-simpler layers
in stage 4. This document is extended at each stage.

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
