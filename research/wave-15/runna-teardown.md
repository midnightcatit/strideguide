# Wave 15: how Runna structures and names its training, and the open-source tools that solve the same problem

Research-only note. No app code is touched. Its job is to answer a question the
owner raised when looking at how our own plan engine names and varies sessions:
how does Runna structure and name its running and strength work, how does the
runner pick their days, what open-source projects solve the same problem, and
does the variety Runna uses hold up against the running literature and against
our own corpus. It closes with a short "what to adopt" that proposes a run
variety set, a naming scheme that reads a session from its real content, and an
exhaustive strength-focus split.

It is the third note in the plan-structure family. Wave 6 mapped how the serious
products and the coaching literature build a plan (`research/wave-6/`) and is the
yardstick. Wave 13 (`research/wave-13/workout-positioning.md`) audited how our
engine places and orders days. This pass adds the two things neither covered in
depth: Runna's own session vocabulary, naming and strength model, and the
open-source field. It does not re-derive the weekly-structure constants, the
taper evidence, the long-run share or the hard-session spacing; those are settled
in wave 6 and only cross-referenced here.

## How to read this

Each claim is marked **documented** (a source was fetched and is quoted or
closely paraphrased), **inference** (reasoned from documented material),
**marketing** (a vendor claim with no published method or study behind it), or
**not found** (no public source could be verified). Runna's public support site
documents its methods in unusually plain language, so most of this note rests on
fetched Runna pages. Where Runna publishes no method, that absence is recorded
rather than papered over. Every source is linked in Section 10.

Two limits are worth stating up front, because they shape what can be claimed:

- Runna does not publish a phase-by-distance session matrix. The number of runs
  a week is chosen by the runner, and the public pages describe the *shape* of a
  week and a phase, not a fixed table of "5k = four sessions, marathon = six."
- Runna's in-app session names (for example "400m repeats", "hilly progressive
  long run", "taper fartlek") live inside the product. The public web shows the
  naming *scheme* and a handful of worked examples, not the full catalogue, so
  the scheme is verified and the exact strings are recorded as the brief gives
  them, flagged in Section 2.

## The questions

1. **Runna plan structure.** For a 5k, 10k, half and marathon, how many sessions
   a week, and how does the mix vary across base, build, peak and taper? Which
   session types does it use, and how often does each appear?
2. **Runna naming.** What are the real session names, and what is the naming
   scheme, so we can name a session from what it actually is?
3. **Runna strength.** How does it split strength work, how many days a week,
   what exercises, and how does it progress?
4. **Runna day selection.** How does the runner choose run days, the long-run day
   and the strength days, and how does Runna fill the rest?
5. **Open-source and adjacent tools.** What open-source running-plan generators
   and Runna-like projects exist, what do they do for variety, naming and
   strength, and what exercise taxonomy do running-strength programmes use?
6. **Cross-check.** Does the literature and coaching practice support the variety
   Runna uses through a base-to-peak plan, and where is the evidence thin?

## The headline

- **Runna is a rules engine with a fixed session vocabulary inside a flexible
  week (documented).** The runner picks how many days a week they run (about
  three to seven) in onboarding. Runna then fills the week with one weekly long
  run, one to two quality sessions drawn from a small named set (intervals and
  tempo, plus hills, strides and, on the 5k, a time trial), easy and recovery
  runs, and optional strength and mobility. The count of runs is the runner's
  choice; the *types* are Runna's.
- **The session names are descriptive, not branded (documented for the scheme,
  inference for the detail).** Runna names a session by what it is: a family
  (interval, tempo, long run, hills, strides, time trial), a rep distance or
  count ("1km repeats", "1200s"), and a modifier for terrain, character or phase
  ("hilly", "progressive", "taper"). It deliberately avoids "threshold" as a
  session name because that is a physiological term, not a session structure.
- **Runna's strength is a three-way split inside a two-goal choice (documented).**
  The runner picks "Running focus" (legs and core, minimal upper body) or
  "All-round strength", and gets one of three workout types (Legs and Core, Full
  Body, Upper Body) in a fixed ratio by number of weekly sessions. Strength is
  placed before running, ideally six hours apart, and paired with easy runs.
- **The open-source field is thin but real (documented).** A handful of projects
  generate or carry plans (zoned, Apollo, vtrain, training_plan_kit,
  proper-distance, and a set of small generators). They split cleanly into
  "encode a named coach's plan" (Higdon, Pfitzinger, Daniels, FIRST) and "encode
  the science" (zoned). None publishes an outcome study.
- **The adjacent open-source platforms are real but narrow (documented, follow-up).**
  A follow-up pass covered the self-hosted tools the owner surfaced: OpenAthlete,
  Coach Watts, RunTrack and UltraCoach. They are platforms (data sync, dashboards,
  adaptive daily prescriptions), not plan-content sources, so the plan picture
  stays zoned, Apollo and vtrain. The reusable ideas are OpenAthlete's disruption
  periods that shift the sessions they cover, and UltraCoach's weekly
  volume-and-quality budgets with a hard 48-hour quality-spacing interlock. See
  Section 5.3.
- **The variety Runna uses is supported in principle, thinner in detail.** Hills,
  strides, fartlek, progression long runs and race-pace work all have a
  defensible basis in our corpus (wave-5/15a), strongest for hills, strides and
  race-pace specificity, weakest for fartlek and the simulated-race long run.
  Wave 6 already fixes how often the pieces should appear; this note does not
  change those constants.

## 1. Runna plan structure

### 1.1 How many sessions, and who decides

**Documented.** Runna's own onboarding sets the number of runs. The plan pages
and the web sign-up flow show the runner choosing a "runs per week" value (the
marketing screenshot shows a slider at four days), and the app then "automatically
adjusts your mileage to your goals". The half-marathon page says a half-marathon
week is "two, three, or more times a week". So the *frequency* is a runner input;
Runna does not fix a session count by distance.

**Documented, plan length by distance** (from "How to Create a Training Plan in
Runna"): recommended minimums are 5k improvement 8 weeks, 10k 10 weeks, half
marathon 12 weeks, marathon 16 weeks, ultramarathon 16 weeks; all plans are
capped at 26 weeks. These are plan durations, not sessions per week.

**Documented, the weekly shape** (from the distance plan pages and the support
articles). Whatever the number of runs, the week is built from:

- **One long run a week.** The long run is "a weekly occurrence" and the week's
  anchor. It has its own progression, managed "separately" from weekly mileage,
  "applying its own build limit independent of your overall weekly mileage".
- **One to two quality sessions a week.** The named quality types are intervals
  and tempo (see 1.3 and Section 2). The half page and the marathon guide treat
  these as the two speed-work buckets.
- **Easy and recovery runs** filling the remaining days. The marathon guide
  states the 80/20 rule directly: "you should be looking to spend 80% of your
  time doing easy running and only 20% of your time training at or above
  threshold pace."
- **Optional strength and mobility.** Strength is added separately (Section 3).
  Mobility, Pilates, yoga and Stretch & Stability sessions can be added to any
  plan.

### 1.2 How the mix varies across the phases

**Documented.** Runna's build article names the macro shape: the plan "is
structured in training blocks, typically alternating between build weeks and
deload weeks", pattern "build, build, deload. Then build again from a slightly
higher base." The deload is scheduled "every 3-5 weeks" on race and distance
plans (the marathon guide says "every 3-5 weeks"). This is the same
base/build/peak/taper plus stepback shape wave 6 already fixes.

**Documented, what changes in a deload.** "During your deload weeks, your harder
sessions (intervals, tempo runs, and hill sessions) are reduced more significantly
than your easy runs." Hard work is cut harder than easy volume, which matches the
taper principle wave 6 records (cut volume, keep intensity) applied week to week.

**Documented, taper by distance** (from wave 6's fetch of the Runna taper
article, restated here for completeness): "For half marathon distances and above,
or plans of 10 weeks or longer, Runna applies a 3-week taper. For 10km and below
on a shorter plan, a 2-week taper applies."

**Inference.** There is no published table of "5k base = X sessions, marathon peak
= Y sessions." What the pages support is a *shape*: frequency is the runner's
input; the long run is weekly and grows to a distance cap; one to two quality
sessions appear a week and shift in type across phases (more threshold and race
pace as the race nears); easy running is the bulk; deloads recur every three to
five weeks; the taper is two to three weeks. For a note about our own engine the
shape is the useful part, and the shape matches wave 6.

### 1.3 The session vocabulary and how often each appears

**Documented** (from the distance plan "Workouts explained" tables). The half
marathon page lists Easy Run, Long run, Hills, Interval Sessions, Recovery Run,
Strides, Tempo Sessions and Threshold Runs. The 5k page lists the same set except
Threshold is replaced by a Time Trial. The definitions are Runna's own:

- **Easy run** and **recovery run**: conversational pace, the aerobic bulk; a
  recovery run is the same effort as easy but placed after a hard session.
- **Long run**: endurance, one a week, distance scaled to the goal.
- **Hills**: hard uphill efforts with a jog or walk back down.
- **Interval sessions**: short faster reps with recovery, "typically run at, or
  just below, your lactate threshold, with a walking or static recovery between
  reps"; for a 5k, shorter 200 to 400 m reps push above threshold pace.
- **Tempo sessions**: "longer, sustained efforts performed below your lactate
  threshold, usually as one continuous block, or with short, steady jog recoveries
  after longer efforts"; effort 7 to 8 out of 10.
- **Threshold runs**: the half page's name for the interval-at-threshold family;
  the support articles clarify that "threshold is a physiological term, not a
  session structure", so it is used as a description, not a session name.
- **Strides**: "short bursts of faster running (usually 10 to 20 seconds)... at
  about 85 to 90% of max effort", tacked onto easy runs or warm-ups.
- **Time trial** (5k): "a solo effort to test your fitness over a specific
  distance", used as a benchmark, not a race.

**Documented, frequency by session (inference where stated).** Every week carries
a long run and mostly easy running. Quality work is one to two sessions a week.
Hills, intervals, tempo, and (on shorter races) time trials rotate through the
quality slots as the phase advances; strides are frequent and cheap, "once or
twice a week" or before hard sessions rather than a standalone session. The
support pages do not name a fixed weekly count per type, so treat any specific
cadence as a shape, not a published rule.

## 2. Runna's naming

### 2.1 The scheme

**Documented.** Runna's session names are descriptive. The vocabulary above is
the family set (easy, recovery, long, hills, interval, tempo, threshold, strides,
time trial). On top of the family, the app composes a name from:

- a **rep distance or count** ("1km repeats", "6 x 1km repeats", "Floating
  1200s", "Floating 1ks", "1200m"), and
- a **modifier** for terrain, character or phase ("hilly", "progressive",
  "taper", "floating", "hill").

The support pages give worked examples of the composite: "1km repeats: 6x1km
repeats at your target 5k pace, with a 90 second walking rest between each
effort"; "Hill repeats: 60 seconds of running hard uphill, followed by an easy
jog back down"; "Floating 1200s: 1200m at marathon effort, with a 400m float at
a steady run effort."

The long run has its own named sub-types (from "Understanding the Long Runs in
Your Runna Plan"), and this is the clearest naming example in the public docs:

- **Unstructured**: easy, by feel, "purely focusing on time on feet".
- **Progression run**: "start off relaxed and easy... and build the pace as you
  progress", often in blocks ("every 3k the pace will increase").
- **Blocks**: "periods of easy-paced running followed by a steadier effort
  (Zone 3)."
- **Race pace practice**: "dip into race pace for intervals followed by a period
  of easy running."

Recovery is also named by type (from "How to Recover Between Running Intervals"):
**static (passive) recovery**, **walking recovery**, **jog recovery**, and
**float recovery** ("you keep running at a moderate pace", "sometimes also known
as a 'rolling' or 'roll on' recovery").

### 2.2 Reading a session from its real content

**Inference.** Pulling the documented pieces together, a Runna name reads as:

```
[phase or terrain modifier] + [character] + [family] + [rep distance or count]
```

Examples, with the parts:

| Name | Phase/terrain | Character | Family | Rep |
| --- | --- | --- | --- | --- |
| Hilly progressive long run | hilly | progressive | long run | (distance) |
| Taper fartlek | taper | | fartlek | |
| Tempo 1200 | | | tempo | 1200 |
| 400m repeats | | | repeats (interval) | 400 m |
| Progressive repeats | | progressive | repeats (interval) | |
| Race pace long run | | race pace | long run | |

The brief's own examples ("400m repeats", "progressive repeats", "hilly
progressive long run", "taper fartlek", "tempo 1200") fit this scheme exactly and
are recorded here as the owner's observed in-app names. **The public docs verify
the scheme and a few worked examples, not the full in-app catalogue**, so the
exact strings are noted as observed-in-app rather than independently re-sourced.

The design lesson is the point: the name is composed from the session's own
content (its family, its rep, and one modifier), so a reader knows what the
session is before they open it. There is no invented brand word, and no name that
cannot be decoded from the structure.

## 3. Runna strength (the exhaustive part)

### 3.1 The goal choice and the split

**Documented** (from "Choosing Your Strength Goal and Training Frequency" and
"Everything You Need to Know About Strength Training for Runners"). The runner
first picks one of two goals:

- **Running focus**: "Prioritise strength work that directly supports your
  running, with an emphasis on legs and core and minimal upper-body movements."
  Recommended for runners training for a race or short on time.
- **All-round strength**: "Build strength and muscle across your whole body with
  a balanced mix of upper- and lower-body movements." Recommended off-season or
  for general fitness.

**Documented, the three workout types.** Every strength session is one of:
**Legs and Core**, **Full Body**, and **Upper Body**. The distribution is fixed
by the goal and the number of weekly sessions:

- **Running focus**
  - 1 session: 1x Legs and Core
  - 2 sessions: 1x Legs and Core, 1x Full Body
  - 3 sessions: 2x Legs and Core, 1x Full Body
  - 4 sessions: 2x Legs and Core, 1x Full Body, 1x Upper Body
- **All-round strength**
  - 1 session: 1x Full Body
  - 2 sessions: 1x Legs and Core, 1x Upper Body (one page lists this order as
    "Upper Body, Legs and Core"; the set is the same)
  - 3 sessions: 1x Full Body, 1x Legs and Core, 1x Upper Body
  - 4 sessions: 2x Full Body, 1x Upper Body, 1x Legs and Core

**Inference.** The shape mirrors our own engine's "full-body with a lean" more
than it first appears. Runna's "Legs and Core" is close to our legs-lean day and
Runna's "Upper Body" is close to our upper-and-core lean; Runna's "Full Body" is
our unleaned full-body session. The difference is presentation: Runna names and
schedules three *session types*, while our engine keeps a full-body spine in every
session and only leans the emphasis. Runna's "Running focus" 2-session week
(legs-and-core plus full-body) is effectively two lower-body-weighted sessions,
which is where wave-7/17a lands from the frequency evidence.

### 3.2 How many days a week

**Documented** (from "Choosing Your Strength Goal and Training Frequency"). One
to four sessions a week, with guidance:

- 1 session: "the minimum effective dose for injury prevention", for a heavy
  running or race-focused phase.
- 2 sessions: "a balanced option for performance and progression", the common
  choice.
- 3 sessions: "ideal for building strength and muscle", for the off-season.
- 4 sessions: the upper end (the Running focus table gives four session types).

This matches wave-7/17a's finding that two to three sessions a week is the runner
sweet spot and that one to two is the in-season maintenance dose.

### 3.3 The exercises (the taxonomy)

**Documented** (from the Strength & Mobility support collection, which lists the
exercise tutorial library). Runna's strength exercises fall into recognisable
movement patterns. Grouping the catalog by pattern:

- **Squat**: barbell squat, front squat, goblet squat, overhead squat, lopsided
  and front-racked kettlebell squat, bodyweight squat, squat to calf raise,
  single-leg squat.
- **Hinge**: straight-leg deadlift, barbell deadlift, sumo deadlift, kettlebell
  deadlift, single-leg straight-leg deadlift (and with knee drive), staggered
  stance RDL, good morning, hip thrust (barbell, raised-leg, B-stance, single-leg
  raised-leg), glute bridge, single-leg glute bridge, glute bridge hamstring
  walkout, back extension, Swiss-ball back extension.
- **Lunge / split**: bodyweight lunge, walking lunge, reverse lunge, side lunge
  (and banded), rear-leg-raised lunge, front-leg-raised lunge, weighted static
  lunge, barbell reverse lunge, overhead lunge, lunge and press, lunge with calf
  raise, walking lunge with a twist.
- **Push**: press-up and its variants (shoulder-focused, military, tricep dip),
  bench press (barbell, incline barbell, dumbbell, incline dumbbell, floor
  dumbbell), dumbbell chest fly, shoulder press (standing single and double arm,
  seated barbell, behind-the-head barbell, floor seated), push press, thruster,
  front raise, standing side raise, reverse fly, Y-W-T raise, single-arm snatch,
  double-arm snatch, farmer's carry (grip and posture).
- **Pull**: single-arm row, bent-over row, pull-up, banded face pulls, banded
  hamstring curl.
- **Core / anti-rotation**: plank (and Swiss-ball high plank), side plank (and
  with leg raise or hip-flexor resistance), plank twist, plank pull-through,
  deadbug (and banded), Russian twist, hanging knee raise, hanging straight-leg
  raise, crunch and press, roll down, standing side bend, stir-the-pot,
  press-up-position shoulder tap / walk-out / diagonal toe tap, standing march,
  Copenhagen plank (short and long lever).
- **Hips and glutes (abduction and adduction)**: glute bridge family (above),
  clam shell, fire hydrant, lateral leg raise, abductor side leg raise, hip drop,
  lateral walk, banded side lunges.
- **Calves and feet**: double-leg and single-leg calf raise (and barbell),
  bent-knee calf raise, seated calf raise, loaded walking calf raise, banded toe
  raise, weighted toe taps, floating heel drop, toe scrunches.
- **Power / plyometrics**: box jump (and seated-start, single-leg, down to tuck),
  pogo jumps, hurdle hops, full star jumps, knee drive, burpee, mountain climber,
  double-leg skipping, hopping.
- **Running drills** (warm-up and mechanics): A-skip, B-skip, walking A-skip,
  high knee drill, heel kick drill, fast feet, ankling, heel walk, toe walks,
  high knee hugs, leg swings, walking lunge.
- **Mobility and recovery** (separate track): dynamic drills, static and PNF
  stretches (hamstring, quad, calf, pigeon, 90/90, thoracic rotation), foam
  rolling, yoga, Pilates, and breathwork.

**Inference.** This is a movement-pattern taxonomy, not a muscle-split taxonomy:
the leg work is organised by squat, hinge, lunge, calf-and-foot and hip
(abduction), the upper work by push and pull, and the core by anti-extension and
anti-rotation. It is the same pattern spine our catalog encodes (`squat, hinge,
knee-flexion, calf, posterior-chain, push, pull, core`, in
`packages/shared/src/plan/catalog.ts`). The two named body parts in the strength
UI (Legs and Core, Upper Body) map cleanly onto the patterns.

### 3.4 Progression and placement

**Documented.** Placement: "complete strength training before your run with
ideally 6 hours between them if possible", because endurance work before strength
blunts the strength adaptation; on a double day, pair strength with an easy run,
saving fresher days for speed and the long run; if strength must follow a run,
"think about doing more core / upper body work to give your legs a rest". This is
the interference effect, and it matches wave-7/17a's scheduling rule (strength at
least three hours from a hard run and at least 24 hours before a key run).

**Documented, load progression.** "Lifting at 85-95% of what you could maximally
lift for the given reps is the sweet spot"; the last two to three reps should feel
tough but doable; increase resistance "only once your form remains solid under
load"; progress the weight "once an exercise feels too easy". Runna also states a
phase behaviour: strength is reduced ahead of a race ("someone must taper their
strength training before a race").

**Marketing / vendor data.** Runna claims "runners who incorporate strength
training into their plan are 6% more likely to hit a personal best", and (on the
half and 5k pages) that strength "improves running economy by 8-12%". The 8 to 12
percent figure is a real range from the economy literature, but the "6% more
likely to hit a PB" is a vendor statistic with no published method, and should be
treated as marketing, not evidence.

## 4. Runna day selection

**Documented.** The runner selects the days in "Training Preferences" during
onboarding (the plan pages describe telling Runna "when you can run"). The
support article "When Should I Start My Runna Plan" and "How to Create a Training
Plan" describe choosing runs per week and the goal; the day choice is a runner
input, not fixed by Runna.

**Documented, the long-run day** (from "Understanding the Long Runs"). The long
run day "will be dictated by our weekly schedule", and Runna "would highly
recommend trying to stick with the same day each week" so the other runs can be
balanced around it and recovery is protected; "if you have flexibility... we would
recommend doing your long run on the same day as race day, particularly if you are
doing a half or full marathon." So the long run is a chosen day, with a strong
nudge to make it the race-weekday.

**Documented, strength days.** Strength sessions are added after the plan is
created ("Plan then Strength tab then Add Strength"), and Runna recommends
placing strength before an easy run on a double day (Section 3.4). There is no
fixed "strength on Tuesday and Friday" rule; the runner places them, with the
guidance above about spacing and interference.

**Inference, how Runna fills the rest.** Once the run days, the long-run day and
the quality days are set, the remaining chosen days become easy and recovery runs,
and hard sessions land on the fresher days away from the long run. This is the
same logic wave 13 audited in our own engine (long run anchored, quality days
spaced, easy runs filling the gaps). Runna's missed-session handling is Plan
Realignment (Skip, Rearrange, Extend, Rebuild, Continue), which wave-6 already
documents.

## 5. Open-source and adjacent tools

**Documented**, from a GitHub API repository search (the two queries and the
repositories are linked in Section 10). The field is small. It splits into
projects that *encode a named coach's plan* and projects that *encode the
science*. None publishes a controlled outcome study, matching the wave-6 finding
that almost no product does.

### 5.1 Projects that generate or carry plans

- **zoned** ([alarboulletmarin/zoned](https://github.com/alarboulletmarin/zoned),
  TypeScript, MIT, [zoned.run](https://zoned.run)). The most complete
  open generator found. "274 sessions, each explained. 237 running sessions in 12
  families, plus cycling, swimming and strength", a generator that builds a plan
  from date, level and days per week, and every session "shows its structure block
  by block, the time spent in each zone, its method and the published reference
  behind it (Seiler, Billat, Daniels, Coggan, Bangsbo)". Five-zone model, race-day
  pacing, FIT export. This is the closest open parallel to Runna's variety and
  the closest to our own "why" per session.
- **Apollo-Running**
  ([LetsLearntocodeforfun/Apollo-Running](https://github.com/LetsLearntocodeforfun/Apollo-Running),
  TypeScript, MIT). "33 training plans (Higdon, Pfitzinger, Daniels, Hansons,
  FIRST, Galloway and more)", VDOT-paced structured workouts, a phase ribbon
  (Base, Build, Peak, Taper, Race), CTL/ATL/TSB fitness and form, Garmin and
  intervals.icu sync. Its session vocabulary is "easy, tempo, interval,
  repetition, marathon-pace, and long runs".
- **vtrain** ([jandroav/vtrain](https://github.com/jandroav/vtrain), JavaScript,
  Apache-2.0). Generates a 12-week plan on Jack Daniels' VDOT method: Phase I
  Foundation (easy plus strides), Phase II Early Quality (repetition work), Phase
  III Transition Quality (intervals plus threshold), Phase IV Final Quality, then
  a taper. It respects Daniels' volume caps (T at most 10 percent, I at most 8
  percent, R at most 5 percent of weekly distance).
- **training_plan_kit** ([swarog46/training_plan_kit](https://github.com/swarog46/training_plan_kit),
  Swift, MIT). "Deterministic running training-plan engine... 5K to ultra,
  Daniels/Pfitzinger/Higdon methodology."
- **proper-distance-running-training-guidance**
  ([PatrickWiloak/...](https://github.com/PatrickWiloak/proper-distance-running-training-guidance),
  Python, CC-BY-4.0, [achilles.fit/guides](https://achilles.fit/guides)). "Evidence-based
  distance running guide... workout types, heart-rate and VDOT zones, and twelve
  complete 5K to marathon plans."
- **sbailliez/training-plan** ([link](https://github.com/sbailliez/training-plan),
  Ruby, 23 stars, the most-starred found). "Displays training plan for 5K, 10K,
  Half-Marathon and Marathon using the FIRST training plan."
- **TrainingPeaks-style periodisation** is mostly a product, not open source
  (wave 6 covers the Banister impulse-response model). The open templates are the
  coach-encoded ones above.
- **Smaller generators** found in the same search, useful only as evidence the
  pattern recurs: `markconroy/running-plan-generator`,
  `supermitch/runblueprint.com`, `raulh82vlc/running-plan-generator` (half
  marathon), `AustinOrphan/training-plan-generator` ("advanced scientific").
  None is large or well documented.

**Documented, adjacent commercial tools** (from wave-6, not re-fetched): Strava's
running plans are now "powered by Runna"; Garmin Coach plans are authored by
Gallen Rovelli, Jeff Galloway, Greg McMillan and Amy Parkerson-Mitchell and adapt
to performance; Garmin Run Coach and Daily Suggested Workouts map sessions onto
"seven workout structures" from recovery and base through tempo, threshold and
VO2 max. These use named session families rather than branded names, like Runna.

### 5.2 The exercise taxonomy of running-strength programmes

**Documented.** Three reference taxonomies were checked:

- **Runna** (Section 3.3): three workout types (Legs and Core, Full Body, Upper
  Body) over a movement-pattern library (squat, hinge, lunge, push, pull, core,
  hips and glutes, calves and feet, power, drills, mobility).
- **Strength Running** (Jason Fitzgerald, [weight training
  guide](https://strengthrunning.com/weight-training-for-runners/)):
  it organises strength by *goal*, not body part: "injury prevention, muscular
  power, neuromuscular coordination", and it is explicit that runners should
  "focus on compound, 'larger' standing movements" and "don't lift distinct body
  parts on certain days". Its practitioner framing is "absolute strength",
  "power" and "durability", with the same compound-first rule we already hold.
- **James Dunne** (Kinetic Revolution): his strength work is well known to be
  organised around running-specific patterns (glute and hip strength, calf and
  foot strength, core and anti-rotation, plyometrics, and mobility). His specific
  taxonomy pages were not retrievable in this pass (the site returned a 404 on the
  two guessed URLs), so this is recorded as **not found / not verified** rather
  than asserted; do not treat the categories above as his published wording.

**Inference.** The two substantiated sources, Runna and our corpus, agree on the substance: a pattern taxonomy (squat, hinge,
lunge, push, pull, core, calves, hips, power), compound before isolation, lower
body first, and strength framed by its running purpose. Our engine's pattern
spine (catalog.ts `LOWER_SPINE` plus push, pull, core) is already this taxonomy in
code.

### 5.3 Adjacent open-source platforms (follow-up pass)

**Documented**, from a follow-up search on 2026-12-09 after the owner produced a
list of self-hosted tools. These are platforms (data sync and dashboards), not
plan engines, so their value is patterns, not plan content.

- **OpenAthlete** ([openathleteorg/openathlete](https://github.com/openathleteorg/openathlete),
  TypeScript, AGPL-3.0 per its README, 168 stars, active December 2026). The open
  alternative to TrainingPeaks: a season, week and session calendar with training
  blocks, A, B and C races, and **illness and travel periods that move the
  sessions they cover**, week copy and shift with undo, structured workouts sent
  to a watch, and the training-load formulas in the repository. The reusable idea
  is the disruption period that shifts the sessions it covers, and the A, B, C
  race model, neither of which we have. AGPL-3.0, so patterns are safe to learn
  from but not to copy.
- **Coach Watts** ([watt-mind/coach](https://github.com/watt-mind/coach),
  TypeScript, 113 stars, active). A self-hosted AI endurance coach that unifies
  Strava, Garmin, Whoop, Intervals.icu, Oura, Withings and more, and uses Gemini
  for workout analysis, daily push-or-rest recommendations from HRV and sleep, and
  a data-grounded chat. It is the same shape as our coach and readiness work, so
  its value is confirmation of the pattern, not new session content. Its licence
  is not published on the repository, so treat it as read-only.
- **RunTrack** ([Bakar404/RunTrack](https://github.com/Bakar404/RunTrack),
  JavaScript, MIT per its README, live at bakar404.github.io/RunTrack). A browser
  planner with no build step and no sign-up: choose 5K, 10K, half or marathon,
  **pick the days you can run**, and it lays out a week-by-week plan of easy runs,
  long runs and a taper, with a run log, charts and optional bring-your-own-key
  AI. It is the closest small project to our own model, and the useful signal is
  negative: its vocabulary is easy, long and taper only, so it confirms that
  picking your days is common and that Runna's session variety is the
  differentiator. MIT, so patterns are safe to borrow.
- **UltraCoach** ([humanchaos/ultracoach](https://github.com/humanchaos/ultracoach),
  TypeScript, no licence, 0 stars, last pushed April 2026). A Strava AI coach for
  mountain ultras whose architecture is the interesting part: **weekly volume and
  quality budgets rather than day-specific plans**, daily prescriptions from
  readiness and sleep, and **hard safety interlocks** (a fixed 48 hour quality
  spacing, sleep gates). Its spacing interlock is the hard-constraint version of
  the soft nudge we are adding, and its budget model is the alternative to our
  day-declared template. No licence, so read-only.

**What this changes.** Nothing in Sections 6 or 7: these are platforms, and the
plan-content picture is still zoned, Apollo and vtrain. It adds one design idea
worth carrying into our own work (OpenAthlete's disruption periods that shift the
sessions they cover) and one comparison worth holding (UltraCoach's hard quality
spacing against our soft nudge, and its budget model against our day-declared
template).

## 6. Cross-check against the literature and our corpus

This section reconciles Runna's variety with the running literature and with what
we already hold. The evidence detail lives in `research/wave-5/15a-running-workout-variations.json`
and `research/wave-6/plan-structure.md`; this is the reconciliation, not a
re-derivation.

**Well supported.**

- **Hills.** A randomized trial in trained runners found six weeks of uphill
  intervals improved 5 km time by about 2 percent and running economy by about 2.4
  percent (Barnes et al. 2013, in wave-5/15a). Runna uses hills as a named family,
  and the evidence backs hills as an economy tool. Caveat from the same corpus:
  a 2026 meta-analysis of uphill running found no significant pooled effect on
  knee strength or aerobic capacity, so hills are an economy tool, not a strength
  shortcut (Tham et al. 2026).
- **Strides and short fast work.** Economy is governed by neuromuscular and
  biomechanical factors and responds to short fast running (Barnes and Kilding
  2015, wave-5/15a). Strides are a cheap, low-fatigue way to touch that, which is
  exactly how Runna uses them (frequent, on easy runs and warm-ups).
- **Race-pace specificity.** Build "prolonged sessions that include bouts at goal
  race pace or above, and a progressive rise in intensity as fatigue develops" to
  build fatigue resistance (Jones and Kirby 2025, wave-5/15a). Runna's "race pace
  practice" long run and "progressive" long run are this idea.

**Supported in principle, thin in detail.**

- **Fartlek.** The mixed-pace continuous format is "standard coaching practice
  for adding speed into base and long running" (wave-5/15a), but there is no
  randomized trial isolating fartlek, so its specific benefit over a structured
  session is convention. Runna names it; our corpus calls it moderate confidence
  coaching practice.
- **Progression and marathon-simulation long runs.** Progression has a
  specificity rationale (negative-split rehearsal, finishing strong on tired
  legs) but the dress-rehearsal itself was not tested against race outcome in the
  corpus (low confidence). Runna's "blocks" long run (easy plus steady Zone 3) is
  a sound sub-threshold tool but is named by feel, not by a trial.
- **Threshold as a session name.** Runna intentionally avoids the word as a
  session name and uses "intervals" and "tempo" instead, because "threshold is a
  physiological term, not a session structure." This is a naming choice, not an
  evidence claim, and it is a good one: it keeps the name describing what the
  session *is*.

**Where the evidence is thin, stated plainly.**

- **The exact cadence of each session type by phase.** Neither Runna nor the
  literature fixes "two tempo sessions in build, one in peak". Wave 6 fixes the
  *number of quality days* and their *spacing*; the choice of which quality type
  on which day is coaching preference.
- **The "6% more likely to hit a PB" and "8 to 12 percent economy" strength
  claims.** The economy range is from the literature; the PB statistic is vendor
  marketing with no method. Use the literature, not the statistic.
- **Any Runna outcome study.** None published (wave-6 recorded the same "not
  found" for the whole field).

**Reconciliation with our own corpus.** Runna's session set is almost a superset
of ours. Our engine's archetypes are easy, long, tempo, interval, hills,
race-pace, threshold, strides and fartlek (`engine.ts`, the `TITLE` map and the
hard-session test lists). Runna adds: (a) the *time trial* as a 5k benchmark
session, and (b) *sub-types of the long run* (unstructured, progression, blocks,
race pace), where our long run is currently plain easy. Its recovery run is not
an addition: our engine already names a recovery archetype. The strength model is
the bigger difference: Runna names
three session types and distributes them by goal and count, while our engine
keeps one full-body session with a lean. Wave-7/17a already argues our shape is
the better-supported one at two to three sessions a week; the two are not in
conflict, they are two encodings of the same lower-body-led week.

## 7. What to adopt

Grounded proposals only, each tied to what is above. Where the source is Runna's
marketing rather than evidence, the proposal says so.

### 7.1 The run-session variety set and phase usage

Keep our archetypes and add two things: name the long run by its content, and let
the quality type rotate by phase rather than being fixed. A defensible set:

| Family | What it is | Base | Build | Peak | Taper |
| --- | --- | --- | --- | --- | --- |
| Easy | conversational aerobic running | weekly, most runs | weekly, most runs | weekly, most runs | weekly |
| Long run (unstructured) | easy, time on feet | most weeks | some weeks | some weeks | one short |
| Long run (progressive) | build the pace in the back half | occasional | regular | regular | no |
| Long run (race pace) | race-pace blocks inside an easy run | no | occasional | regular | one short rehearsal |
| Strides | 4 to 6 x 15 to 20 s, on an easy run or warm-up | 1 to 2x/week | 1 to 2x/week | 1 to 2x/week | a few pre-race |
| Hills | hard uphill reps, jog/walk down | 1x/week or on the long run | occasional | occasional | no |
| Fartlek | surges by feel inside a run | occasional | occasional | no | taper fartlek, short |
| Tempo (continuous) | sustained sub-threshold block | introduce late base | regular | regular | short |
| Tempo (cruise / broken) | sub-threshold in reps with short recoveries | no | regular | regular | short |
| Intervals (threshold) | reps at threshold | no | regular | regular | short, sharp |
| Intervals (VO2) | shorter, faster reps (5k specific) | no | occasional | regular for 5k/10k | short |
| Race pace | goal-pace repeats or a race-pace long run | no | occasional | regular | one short |
| Time trial (5k) | a solo benchmark effort | once | once | once | no |

This is Runna's variety, ordered by phase, and it is consistent with wave 6: one
to two quality sessions a week, a weekly long run, easy running as the bulk,
lighter quality in deload and taper weeks. The specific "regular" calls are
convention; the structure (weekly long run, two quality days at most, easy fill)
is the part wave 6 fixes and this note does not change.

### 7.2 A naming scheme that reads a session from its real content

Adopt Runna's descriptive scheme, with our own plain wording:

```
[phase or terrain] + [character] + [family] + [rep distance or count]
```

Examples:

- `Hilly progressive long run`
- `Progression long run`
- `Race pace long run`
- `Tempo 1200`
- `400 m repeats`
- `Cruise intervals 4 x 6 min`
- `Taper fartlek`
- `Short reps 10 x 200 m`

Two rules make it work: the family word is always present (so a name is never a
bare number), and the name never invents a brand word or a euphemism. Avoid
"threshold" as the *name* of a session (Runna's own reason: it is a physiological
term); use it only as a description, and name the session "intervals" or "tempo"
by its structure. This reads a session from what it is, which is the owner's ask.

### 7.3 An exhaustive strength-focus split

Keep our engine's full-body-with-lean shape (wave-7/17a supports it at two to
three sessions a week, and Runna's own "Running focus" 2-session week is
effectively the same lower-body-led week). Expose the *focus* as these
categories, and keep one lower-body spine in every session:

1. **Legs (squat and press)**: back and front squat, goblet squat, leg press,
   single-leg squat, step-up and step-down. The primary force producer.
2. **Posterior chain / hinge**: deadlift, Romanian deadlift, single-leg RDL, good
   morning, hip thrust, glute bridge. Hip extension and the hamstring and glute
   work running leans on.
3. **Hips and glutes (abduction and adduction)**: clam, fire hydrant, lateral
   leg raise, hip drop, lateral walk, banded side lunge, Copenhagen plank. Wave
   14/18b rates hip and posterior-chain work among the highest value for runners.
4. **Knee flexion / hamstring**: banded hamstring curl, Nordic curl, hamstring
   walkout. The eccentric hamstring work with the strongest injury evidence,
   which our bodyweight ladder already carries.
5. **Calves and feet (plantar flexion and intrinsic)**: calf raise (double and
   single leg), bent-knee calf raise, seated calf raise, banded toe raise, toe
   scrunches. The calf absorbs the most force per stride; foot strength supports
   the push-off.
6. **Core and anti-rotation**: plank, side plank, deadbug, Russian twist, hanging
   knee and leg raise, anti-rotation holds, stir-the-pot. Trunk stiffness for the
   running posture.
7. **Upper body (push and pull)**: press and press-up family, row and pull-up,
   face pull, carry. A small accessory dose for balance and adherence; no
   runner-specific performance claim, and the first thing to cut in a short
   session (wave-7/17a).
8. **Power and plyometrics**: box jump, pogo, hops, skipping, burpee, knee drive.
   Early in the session, mostly base and build, because explosive strength is the
   quality most at risk from concurrent training (wave-7/17a) and the one with
   the clearest economy transfer (Paavolainen 1999; Eihara 2022).
9. **Mobility and drills (a separate track)**: dynamic warm-up drills (A-skip,
   B-skip, high knees, ankling), static and PNF stretches, foam rolling, yoga,
   Pilates, breathwork. Runna and our corpus both keep these separate from
   strength work.

The emphasis split, matching Runna's "Running focus" and wave-7/17a: with two
sessions a week, both lean legs and hips; with three, two lean legs and hips and
one leans upper body and core; every training session keeps the lower-body spine. This is
Runna's "Legs and Core" and "Upper Body" and "Full Body" expressed as a lean
rather than three separate session types, which is the shape our engine already
uses and the shape the frequency evidence supports.

## 8. Unverified, or left out

- Runna's full in-app session catalogue: not public, so the exact strings from
  the brief are recorded as observed-in-app, not independently re-sourced.
- James Dunne's specific strength taxonomy: his site is `kinetic-revolution.com`,
  and the two guessed URLs returned 404 in this pass, so his categories are
  recorded as not verified.
- Runna's "6% more likely to hit a PB": vendor claim, no method or study.
- Any phase-by-distance session matrix for Runna: not published; recorded as a
  shape, not a table.
- A controlled study of fartlek, progression long runs or race-rehearsal long
  runs: not found in the corpus or this pass.

## 9. Sources

Runna pages fetched for this pass (support.runna.com and runna.com):

- "How Does Runna Build Your Training Plan Around Your Current Fitness?"
  (support.runna.com/en/articles/15231838)
- "How Does Runna Reduce the Risk of Injury and Overtraining?" (15279082)
- "How to Create a Training Plan in Runna" (15443877)
- "How to Recover Between Running Intervals" (12353274)
- "What Are Interval Runs? A Guide to Interval Training for Runners" (9027121)
- "What's the Difference Between a Tempo and Interval Running Session?" (13848642)
- "Is My Workout a Threshold, Interval Session, or Tempo Run?" (8608203)
- "Understanding the Long Runs in Your Runna Plan" (9357249)
- "What Is a Build Week? Understanding Progressive Overload..." (15013260)
- "The Ultimate Marathon Training Guide" (6186980)
- "Coaching Terms Every Runner Should Know" (9459885)
- "Everything You Need to Know About Strength Training for Runners" (6262149)
- "Choosing Your Strength Goal and Training Frequency" (8216254)
- "When to Complete Your Strength Sessions" (6830469)
- "What Are Strides? And Why They're Good For Your Running" (15842006)
- Runna plan pages: 5k (runna.com/training/5k-improvement-plan), half
  (runna.com/training/half-marathon-plan), plans index (runna.com/plans).
- Runna Strength & Mobility support collection (186 articles; the exercise
  tutorial library and its four sub-collections): support.runna.com/en/collections/3518513

Open-source and adjacent:

- alarboulletmarin/zoned (zoned.run) - github.com/alarboulletmarin/zoned
- LetsLearntocodeforfun/Apollo-Running - github.com/LetsLearntocodeforfun/Apollo-Running
- jandroav/vtrain - github.com/jandroav/vtrain
- swarog46/training_plan_kit - github.com/swarog46/training_plan_kit
- PatrickWiloak/proper-distance-running-training-guidance - github.com/PatrickWiloak/proper-distance-running-training-guidance
- sbailliez/training-plan - github.com/sbailliez/training-plan
- markconroy/running-plan-generator, supermitch/runblueprint.com,
  raulh82vlc/running-plan-generator, AustinOrphan/training-plan-generator
- GitHub repository search API:
  api.github.com/search/repositories?q=running+plan+generator and
  ?q=marathon+training+plan (2026-12-09)
- Strength Running, "Weight Training for Runners: The Complete Guide" -
  strengthrunning.com/weight-training-for-runners/

Corpus cross-references:

- research/wave-6/plan-structure.md, plan-quality-rubric.md,
  plan-systems-landscape.md
- research/wave-5/15a-running-workout-variations.json,
  research/wave-5/15b-running-drills-mechanics.json, research/wave-5/INDEX.md
- research/wave-7/17a-strength-session-structure.json
- research/wave-14/18a-runner-strength-dose.json, 18b-muscle-injury-composition.json
- research/wave-13/workout-positioning.md
- packages/shared/src/plan/engine.ts, catalog.ts, strength-focus.ts

## 10. Claims (schema)

The claims below follow the `research/README.md` claim schema. Confidence is the
note author's, not the source's. "documented" means a page was fetched that says
this; "inference" is reasoned from fetched material; "marketing" is a vendor
claim without a method.

```json
{
  "workstream": "runna-teardown",
  "subtopic": "Runna plan structure, session naming, strength split and day selection, and the open-source field",
  "generated_at": "2026-12-09T00:00:00Z",
  "claims": [
    {
      "topic": "Runna session frequency is a runner choice",
      "claim": "Runna does not fix a session count by distance. The runner chooses how many days a week they run during onboarding (about three to seven), and Runna fills the chosen days with a weekly long run, one to two quality sessions, easy and recovery runs, and optional strength and mobility.",
      "evidence": "Runna's plan pages describe a runs-per-week input and the app adjusting mileage to the goal (runna.com/training/half-marathon-plan; runna.com/plans; support.runna.com/en/articles/15231838); the recommended plan lengths are 5k 8 weeks, 10k 10 weeks, half 12 weeks, marathon 16 weeks, capped at 26 (support.runna.com/en/articles/15443877).",
      "confidence": "high",
      "citation": { "title": "How to Create a Training Plan in Runna", "authors": "Runna", "year": 2026, "venue": "support.runna.com", "type": "coaching", "doi_or_url": "https://support.runna.com/en/articles/15443877-how-to-create-a-training-plan-in-runna", "retrieved_at": "2026-12-09T00:00:00Z" }
    },
    {
      "topic": "Runna session vocabulary",
      "claim": "Runna's running sessions are drawn from a fixed family set: easy run, long run, hills, intervals, recovery run, strides, tempo, threshold (as a description) and, on the 5k, a time trial. The exact set is listed per distance on the plan pages.",
      "evidence": "The half marathon page lists Easy Run, Long run, Hills, Interval Sessions, Recovery Run, Strides, Tempo Sessions and Threshold Runs; the 5k page swaps Threshold for a Time Trial (runna.com/training/half-marathon-plan; runna.com/training/5k-improvement-plan).",
      "confidence": "high",
      "citation": { "title": "Workouts explained (half marathon plan)", "authors": "Runna", "year": 2026, "venue": "runna.com", "type": "coaching", "doi_or_url": "https://www.runna.com/training/half-marathon-plan", "retrieved_at": "2026-12-09T00:00:00Z" }
    },
    {
      "topic": "Runna long-run sub-types",
      "claim": "Runna names four long-run sub-types: unstructured (easy, by feel), progression (pace builds in blocks toward the end), blocks (easy running with steadier Zone 3 efforts) and race pace practice (race-pace intervals inside an easy run).",
      "evidence": "support.runna.com/en/articles/9357249-understanding-the-long-runs-in-your-runna-plan.",
      "confidence": "high",
      "citation": { "title": "Understanding the Long Runs in Your Runna Plan", "authors": "Runna", "year": 2026, "venue": "support.runna.com", "type": "coaching", "doi_or_url": "https://support.runna.com/en/articles/9357249-understanding-the-long-runs-in-your-runna-plan", "retrieved_at": "2026-12-09T00:00:00Z" }
    },
    {
      "topic": "Runna naming scheme",
      "claim": "Runna session names are descriptive, composed from a phase or terrain modifier, an optional character word, a family, and a rep distance or count (for example 'hilly progressive long run', 'tempo 1200', '1km repeats'). It deliberately avoids 'threshold' as a session name because that is a physiological term, not a session structure.",
      "evidence": "Worked examples on the interval and recovery pages ('1km repeats... 6x1km repeats', 'Hill repeats', 'Floating 1200s') and the explanation that 'Runna uses intervals and tempo runs rather than the word threshold... threshold is a physiological term, not a session structure' (support.runna.com/en/articles/12353274; support.runna.com/en/articles/8608203). The full in-app catalogue is not public, so exact strings are observed-in-app.",
      "confidence": "medium",
      "citation": { "title": "How to Recover Between Running Intervals", "authors": "Runna", "year": 2026, "venue": "support.runna.com", "type": "coaching", "doi_or_url": "https://support.runna.com/en/articles/12353274-how-to-recover-between-running-intervals", "retrieved_at": "2026-12-09T00:00:00Z" }
    },
    {
      "topic": "Runna strength split",
      "claim": "Runna strength has two goals (Running focus: legs and core, minimal upper; All-round strength: balanced) and three workout types (Legs and Core, Full Body, Upper Body). The mix is fixed by the goal and the weekly session count, from 1 to 4 sessions.",
      "evidence": "support.runna.com/en/articles/8216254-choosing-your-strength-goal-and-training-frequency and support.runna.com/en/articles/6262149-everything-you-need-to-know-about-strength-training-for-runners (the distribution tables).",
      "confidence": "high",
      "citation": { "title": "Choosing Your Strength Goal and Training Frequency", "authors": "Runna", "year": 2026, "venue": "support.runna.com", "type": "coaching", "doi_or_url": "https://support.runna.com/en/articles/8216254-choosing-your-strength-goal-and-training-frequency", "retrieved_at": "2026-12-09T00:00:00Z" }
    },
    {
      "topic": "Runna strength exercise taxonomy",
      "claim": "Runna's strength exercises form a movement-pattern taxonomy (squat, hinge, lunge, push, pull, core and anti-rotation, hips and glutes, calves and feet, power and plyometrics, running drills, mobility), not a muscle-split taxonomy.",
      "evidence": "The Strength & Mobility support collection and its strength, mobility, dynamic-drill and plyometric tutorial sub-collections list the exercises (support.runna.com/en/collections/3518513-strength-mobility).",
      "confidence": "high",
      "citation": { "title": "Strength & Mobility collection", "authors": "Runna", "year": 2026, "venue": "support.runna.com", "type": "coaching", "doi_or_url": "https://support.runna.com/en/collections/3518513-strength-mobility", "retrieved_at": "2026-12-09T00:00:00Z" }
    },
    {
      "topic": "Runna strength placement and progression",
      "claim": "Runna places strength before running, ideally six hours apart, pairs it with an easy run on a double day, lifts at about 85 to 95 percent of the maximum for the reps, and progresses the load only once form holds.",
      "evidence": "support.runna.com/en/articles/6830469-when-to-complete-your-strength-sessions and support.runna.com/en/articles/6262149-everything-you-need-to-know-about-strength-training-for-runners.",
      "confidence": "high",
      "citation": { "title": "When to Complete Your Strength Sessions", "authors": "Runna", "year": 2026, "venue": "support.runna.com", "type": "coaching", "doi_or_url": "https://support.runna.com/en/articles/6830469-when-to-complete-your-strength-sessions", "retrieved_at": "2026-12-09T00:00:00Z" }
    },
    {
      "topic": "Runna long-run day selection",
      "claim": "The runner chooses the days, and the long run is placed on a chosen day with a strong recommendation to keep it the same day each week and, for a half or marathon, the race weekday.",
      "evidence": "support.runna.com/en/articles/9357249-understanding-the-long-runs-in-your-runna-plan ('your long run day will be dictated by our weekly schedule... we would highly recommend trying to stick with the same day each week').",
      "confidence": "high",
      "citation": { "title": "Understanding the Long Runs in Your Runna Plan (long-run day)", "authors": "Runna", "year": 2026, "venue": "support.runna.com", "type": "coaching", "doi_or_url": "https://support.runna.com/en/articles/9357249-understanding-the-long-runs-in-your-runna-plan", "retrieved_at": "2026-12-09T00:00:00Z" }
    },
    {
      "topic": "Runna deload and taper",
      "claim": "Runna uses a build, build, deload cadence (deload every three to five weeks) in which hard sessions are cut harder than easy runs, and a taper of three weeks for half marathon and above or 10-week-plus plans and two weeks for 10k and below on shorter plans.",
      "evidence": "support.runna.com/en/articles/15013260 (build and deload cadence); support.runna.com/en/articles/15279082 (hard sessions cut more in deload); wave-6's fetch of the Runna taper article (three-week versus two-week taper).",
      "confidence": "high",
      "citation": { "title": "What Is a Build Week?", "authors": "Runna", "year": 2026, "venue": "support.runna.com", "type": "coaching", "doi_or_url": "https://support.runna.com/en/articles/15013260-what-is-a-build-week-understanding-progressive-overload-in-your-running-plan", "retrieved_at": "2026-12-09T00:00:00Z" }
    },
    {
      "topic": "open-source running-plan generators",
      "claim": "The open-source field is small and splits into coach-encoded plans and science-encoded plans; the most complete are zoned (274 sessions in 12 families, science-referenced), Apollo (33 coach plans), vtrain (Daniels VDOT), training_plan_kit (Swift, deterministic) and proper-distance (evidence-based, 12 plans). None publishes an outcome study.",
      "evidence": "GitHub repository search (api.github.com/search/repositories?q=running+plan+generator and ?q=marathon+training+plan, 2026-12-09) and each project's README.",
      "confidence": "high",
      "citation": { "title": "zoned README", "authors": "alarboulletmarin", "year": 2026, "venue": "github.com", "type": "coaching", "doi_or_url": "https://github.com/alarboulletmarin/zoned", "retrieved_at": "2026-12-09T00:00:00Z" }
    },
    {
      "topic": "running-strength exercise taxonomy",
      "claim": "Running-strength programmes organise strength by movement pattern and running purpose, not by body-part split: compound, whole-body movements first, framed as injury prevention, power and neuromuscular coordination (Strength Running; Runna's three types over a pattern library).",
      "evidence": "strengthrunning.com/weight-training-for-runners/ ('focus on compound, larger standing movements'; 'don't lift distinct body parts on certain days'; goals of injury prevention, muscular power, neuromuscular coordination) and the Runna strength pages in this note.",
      "confidence": "medium",
      "citation": { "title": "Weight Training for Runners: The Complete Guide", "authors": "Jason Fitzgerald (Strength Running)", "year": 2024, "venue": "strengthrunning.com", "type": "coaching", "doi_or_url": "https://strengthrunning.com/weight-training-for-runners/", "retrieved_at": "2026-12-09T00:00:00Z" }
    },
    {
      "topic": "Runna variety is literature-consistent, thin on fartlek and rehearsal",
      "claim": "Runna's variety (hills, strides, fartlek, progression long runs, race pace) is supported in principle by the running literature and our corpus, strongest for hills, strides and race-pace specificity, weakest for fartlek and the simulated-race long run, which rest on coaching convention rather than trials.",
      "evidence": "research/wave-5/15a-running-workout-variations.json (Barnes 2013 hills RCT; Barnes and Kilding 2015 economy; Jones and Kirby 2025 resilience; fartlek flagged coaching practice) and research/wave-6/plan-structure.md.",
      "confidence": "medium",
      "citation": { "title": "Running workout variations and session types (wave-5, 15a)", "authors": "Stride Guide research", "year": 2026, "venue": "research/wave-5/15a-running-workout-variations.json", "type": "narrative-review", "doi_or_url": "research/wave-5/15a-running-workout-variations.json", "retrieved_at": "2026-12-09T00:00:00Z" }
    },
    {
      "topic": "adjacent open-source training platforms",
      "claim": "The self-hosted running tools are platforms, not plan-content sources. OpenAthlete (AGPL-3.0, active) is a season and block calendar with A, B and C races and illness or travel periods that move the sessions they cover, plus structured workouts sent to a watch. Coach Watts (licence not published) unifies Strava, Garmin, Whoop and others with an AI coach, daily push-or-rest from HRV and sleep, and a data-grounded chat. RunTrack (MIT) is a no-build browser planner that takes the days you can run for a 5K to marathon and lays out easy runs, long runs and a taper, with an easy, long and taper vocabulary only. UltraCoach (no licence) runs weekly volume and quality budgets rather than day-specific plans, with hard safety interlocks (48 hour quality spacing, sleep gates).",
      "evidence": "Repository READMEs and the GitHub API metadata for openathleteorg/openathlete, watt-mind/coach, Bakar404/RunTrack and humanchaos/ultracoach, retrieved 2026-12-09.",
      "confidence": "high",
      "citation": { "title": "OpenAthlete", "authors": "OpenAthlete", "year": 2026, "venue": "github.com", "type": "coaching", "doi_or_url": "https://github.com/openathleteorg/openathlete", "retrieved_at": "2026-12-09T00:00:00Z" }
    }
  ],
  "summary_tier_a": "Runna is a rules engine with a fixed session vocabulary inside a flexible week: the runner chooses how many days to run, and Runna fills them with a weekly long run, one to two quality sessions (intervals, tempo, hills, strides; a time trial on the 5k), easy and recovery runs, and optional strength and mobility. It names sessions by what they are (family plus rep plus a terrain, character or phase modifier, for example 'hilly progressive long run', 'tempo 1200', '1km repeats'), and avoids 'threshold' as a name because that is a physiological term. Strength has two goals (Running focus, All-round), three workout types (Legs and Core, Full Body, Upper Body) in a fixed ratio by weekly count, a movement-pattern exercise library, strength before running six hours apart, and a load of about 85 to 95 percent held until form is solid. The open-source field is thin but real (zoned, Apollo, vtrain, training_plan_kit, proper-distance and small generators), and the running-strength taxonomies agree on a compound, pattern-based, lower-body-first structure. The variety Runna uses is literature-consistent (strongest for hills, strides and race pace; thinnest for fartlek and race rehearsal). The note proposes keeping our archetypes, naming the long run by its content, adopting Runna's descriptive naming scheme, and exposing strength as the nine pattern categories under one lower-body-led spine.",
  "unverified": [
    "Runna's full in-app session catalogue: not public, so exact strings are observed-in-app, not independently re-sourced.",
    "James Dunne's specific strength taxonomy: his site returned 404 on the guessed URLs, so his categories are not verified.",
    "Runna's '6% more likely to hit a PB' with strength: a vendor statistic with no published method.",
    "A phase-by-distance session matrix for Runna: not published."
  ],
  "notes": "Research only, no app code touched. Runna's public support site documents its methods; most of this note rests on fetched Runna pages (linked in Section 9) plus a GitHub API repository search and one Strength Running page. Firecrawl was not needed. Cross-references: research/wave-6/plan-structure.md, plan-quality-rubric.md, plan-systems-landscape.md; research/wave-5/15a and 15b; research/wave-7/17a; research/wave-14/18a and 18b; research/wave-13/workout-positioning.md; packages/shared/src/plan/engine.ts, catalog.ts, strength-focus.ts. Formatting follows the human-writing rules: no em dashes, plain language, en dashes only in numeric ranges."
}
```
