# Wave 8 media backfill: sources, licences and gaps

Date: 2026-12-02

This note records how the missing exercise stills for the move catalog were
filled, which source each new still came from, and what was deliberately left
without media. It also records the open licensing question about the stills that
were already in the repo. No em dashes.

## What changed

`packages/shared/src/plan/exercise-images.ts` gained eight stills for catalog
moves that previously had no `MOVE_MEDIA` frames and no still, so the session
drilldown no longer opens blank on them:

| our slug | our move | still file | group |
| --- | --- | --- | --- |
| `split-jump` | Split jump | `/exercises/legs/split-jump.webp` | legs |
| `dumbbell-step-up` | Dumbbell step-up | `/exercises/glutes/dumbbell-step-up.webp` | glutes |
| `loaded-step-up` | Loaded step-up | `/exercises/glutes/loaded-step-up.webp` | glutes |
| `isometric-split-squat-hold` | Isometric split squat hold | `/exercises/glutes/isometric-split-squat-hold.webp` | glutes |
| `rowing-machine` | Rowing machine | `/exercises/other/rowing-machine.webp` | other |
| `trx-row` | TRX row | `/exercises/back/trx-row.webp` | back |
| `banded-leg-curl` | Banded leg curl | `/exercises/legs/banded-leg-curl.webp` | legs |
| `assisted-pull-up-dip` | Assisted pull-up / dip | `/exercises/back/assisted-pull-up-dip.webp` | back |

## Source and licence of the new stills

All eight come from **yuhonas/free-exercise-db** (https://github.com/yuhonas/free-exercise-db),
whose `LICENSE.md` is **the Unlicense** (public domain, no attribution required).
The source exercise and image for each still:

| our slug | free-exercise-db exercise | image path |
| --- | --- | --- |
| `split-jump` | Split Jump | `Split_Jump/0.jpg` |
| `dumbbell-step-up` | Dumbbell Step Ups | `Dumbbell_Step_Ups/0.jpg` |
| `loaded-step-up` | Barbell Step Ups | `Barbell_Step_Ups/0.jpg` |
| `isometric-split-squat-hold` | Split Squats | `Split_Squats/0.jpg` |
| `rowing-machine` | Rowing, Stationary | `Rowing_Stationary/0.jpg` |
| `trx-row` | Inverted Row with Straps | `Inverted_Row_with_Straps/0.jpg` |
| `banded-leg-curl` | Seated Band Hamstring Curl | `Seated_Band_Hamstring_Curl/0.jpg` |
| `assisted-pull-up-dip` | Band Assisted Pull-Up | `Band_Assisted_Pull-Up/0.jpg` |

Each photo was scaled to fit a 320x320 canvas on a white background and encoded
as WebP, matching the existing stills (320x320 WebP, group folder, slug as the
filename). The Unlicense permits commercial use and redistribution, so these are
safe to ship. The one caveat the survey already notes: free-exercise-db does not
document the provenance of its photos, so they are usable but their ultimate
origin is unverified.

## The licensing question on the stills that were already here

The bulk of `EXERCISE_IMAGES` and all of `MOVE_MEDIA` were harvested from
**calistree.app** datasheets (research/wave-8, PR #311). Flagging this plainly,
as asked:

- Calistree's own site says its exercise library is "freely available for
  everyone to enjoy and use in their training". That is a statement about
  personal use, not a redistribution licence. Calistree publishes no open
  licence (no CC mark, no LICENSE file) for its images, and the media is served
  from its own app.
- On that reading, the existing Calistree stills and demo frames are **not
  clearly licensed for redistribution inside a commercial product**, even though
  they are already committed. This is a pre-existing issue, not something this
  change introduced, and it is not safe to assume they can be shipped.
- Recommendation: commission a review, then migrate the Calistree-sourced assets
  to a licence-safe set. free-exercise-db (Unlicense) is the first choice and is
  already the source of the eight stills above. RepDB (free tier, in-app with
  the attribution link) is the fallback where free-exercise-db has no match. The
  Gym Visual GIF set is copyright and must not be shipped at all.

This change does not remove the existing Calistree assets (that is a larger
migration than this task), but it names the risk here so it can be tracked. None
of the eight new stills in this change come from Calistree.

## Catalog moves left without media, and why

The rule is a wrong demo is worse than none, so a move keeps no media when no
trustworthy equivalent exists. These catalog moves still have neither a
`MOVE_MEDIA` frame nor a still:

| our move | why it stays without media |
| --- | --- |
| Assisted pistol squat | The only free-exercise-db pistol photos are kettlebell and Smith-machine versions; the assisted bodyweight form differs. Calistree has an exact match, but its media is the flagged source. |
| Broad jump | No free-exercise-db equivalent; the catalog jumps we ship (jump squat, box jump) are different movements. |
| Depth drop | A plyometric landing drill; no equivalent in a licence-safe set. |
| Eccentric heel drop | No equivalent; the closest still, single-leg calf raise off a step, is a different intent. |
| Pendulum squat | Machine-specific; no licence-safe equivalent. |
| Pike press | No free-exercise-db match; the pike push-up stills we ship are a different movement. |
| Pogo hops | A running plyometric; no equivalent. |
| Prone Y-T-W | No equivalent in a licence-safe set. |
| Rotary torso machine | Machine-specific; the only nearby photo is an exercise-ball torso rotation, a different tool. |
| Single-leg balance, eyes closed | A balance test, not a lift; no equivalent. |

Running drills and non-visual items stay without media by design, because a
picture adds nothing and a wrong one misleads:

- Running drills: A-skips, B-skips, straight-leg runs, high-knee dribbles,
  ankling.
- Non-visual recovery: massage gun on calves and quads, compression socks, easy
  walk and easy spin recovery, diaphragmatic and box breathing, nasal breathing,
  slow-paced breathing.
- Stretches with no still yet: sleeper shoulder internal rotation, side-lying
  vastus lateralis, seated hamstring with leg rotation, standing gracilis, soleus
  wall, couch stretch, corner chest, walking hip openers, hip flexor and TFL
  roll, adductor roll, single-leg balance (standing), the hundred (Pilates), leg
  circles (Pilates).

## Name map

`research/wave-8/raw/matched-names.tsv` was extended with rows prefixed `ext-`
for the eight backfilled moves, so the external-source mapping covers them. The
row format is unchanged (`id`, `name`, `alt_name`, `have`), and the `have` value
is the catalog slug the row now resolves.

## Later addition (Planet Fitness machine gap-fill)

One more still was added later, for the change that fills the gap between the
catalog and a real Planet Fitness floor:

| our slug | our move | still file | group | free-exercise-db exercise |
| --- | --- | --- | --- | --- |
| `cable-crossover-station` | Cable crossover station | `/exercises/chest/cable-crossover-station.webp` | chest | Cable Crossover |

Its source and licence are the same as the eight above: yuhonas/free-exercise-db,
Unlicense (public domain). A matching `ext-cable-crossover-station` row was added
to `matched-names.tsv`.

The "Seated back extension" machine from the same change is left without media on
purpose. The only free-exercise-db back-extension photos are the 45-degree
hyperextension bench, already used for our "Back extension", which is a different
movement from the seated selectorized machine. A wrong demo is worse than none, so
the ExerciseThumb placeholder covers it.

