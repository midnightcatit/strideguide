# Wave 12: run cadence, rest-day distribution, and what the onboarding inputs actually change

Research-only note. It answers three questions the owner raised after looking at a
real runner's plan (the account `samuelagyen`, called Sam below). It records what the
corpus and the wider literature say, audits how the engine uses each input today, and
states plainly where the evidence is thin. No engine change is made; section 6 says
why, and what a future change would need to rest on.

## The three questions

1. **Run cadence for race training.** For a runner training for an event, what does
   the research say about run frequency per week and how rest days should be
   distributed? Sam's plan shows about four separate stretches of days with no
   running. Is that normal, or should runs be spread so there is no long gap?
2. **Do the inputs change the plan?** Onboarding collects birth year/age, height,
   weight, resting heart rate, experience, weekly volume, days available, and more.
   What does each input actually say about running? For a 6 ft 234 lb runner against
   a 5 ft 95 lb runner, does the research support different plans?
3. **What the engine does today.** Where does each input feed
   `packages/shared/src/plan/engine.ts`, and which inputs actually change the plan?

## The headline

- **Cadence (Q1).** The coaching consensus is 4 to 6 runs a week, 1 to 2 true rest
  days, hard sessions two or three easy days apart, and rest, easy running or
  cross-training the day after the long run (wave-6). The peer-reviewed evidence that
  *run frequency* or *rest-day distribution* changes injury or performance is weak
  and contradictory: several systematic reviews found conflicting results and could
  not identify which training error (volume, duration, frequency, intensity) relates
  to injury (wave-1/1a, wave-2/7b, wave-3/10a). Spreading runs to avoid a long gap is
  a coaching preference, not a proven requirement. There is no evidence for a
  specific maximum gap between runs.
- **Inputs (Q2).** Experience, current weekly volume and (mildly) age are the only
  collected inputs that research supports using to shape a plan. Height is never a
  training variable. Body weight and BMI carry a single thin signal (Bertelsen 2018:
  obese novices did better starting at 3 km a week than 6), and no guideline changes
  cadence, volume or intensity by weight or height. Resting heart rate is a
  monitoring and readiness input, not a prescription input. Research does **not**
  support materially different plans for a 6 ft 234 lb runner and a 5 ft 95 lb
  runner.
- **Engine (Q3).** The engine uses experience, weekly volume, age, build preference,
  days available, strength days, equipment, terrain, liked/disliked session types,
  recent times, cross-training and the schedule/health side inputs. It collects but
  never reads height, body weight, BMI or sex. Onboarding resting heart rate feeds
  only the activity-load estimate for logged sessions, not the plan.

## 1. Run cadence and how rest days should be distributed

### What the coaching sources settle on

Wave-6 (`plan-structure.md`, `plan-quality-rubric.md`) is the corpus's structured
answer, drawn from Daniels, Pfitzinger and Douglas, Higdon, McMillan and Magill:

- **Runs per week.** A beginner pattern is four runs plus a long run on two rest
  days; intermediate runners add one hard day and a little more volume (Higdon). At
  the highest volumes plans run most days but keep the easy days genuinely easy
  (Daniels leaves the count to the runner, three or four days is workable at low
  volume). So the practical band is roughly 4 to 6 runs a week for a race build,
  more for high-volume marathoners.
- **Rest days.** One or two true rest days a week for most runners, more for
  beginners and at higher injury risk (McMillan, Higdon). A rest day is a calendar
  day with no run, no strength and no sport; mobility does not count against it. No
  source schedules a zero-rest week.
- **Spacing of hard sessions.** Two, preferably three, easy days between quality
  sessions (Daniels: "2 or 3 E days between Q days"). The 48 to 72 hour figure is
  coaching convention, supported in spirit by the 1 to 2 day reduced-load window
  after muscle-damaging work (Cheung 2003), not by a trial.
- **The day after the long run.** Rest, cross-training for 30 to 60 minutes, or a
  real recovery run of about 20 to 40 minutes below roughly 65 to 70 percent HRmax.
  A token sub-15-minute jog is not better evidenced than rest (Higdon, Dupuy 2018,
  Van Hooren and Peake 2018).
- **The long run is the week's anchor,** placed at the weekend, with the rest of the
  week arranged around it; keep it off the heaviest quality day unless deliberately
  stacking (Higdon does this on purpose in Intermediate 1).

None of this fixes a **maximum consecutive run gap**. The sources describe the week
as a long run, one or two hard days, and easy running around them, with one or two
rest days. Days the runner cannot run are simply not run.

### What the peer-reviewed evidence actually supports

The frequency question is one of the weakest parts of the running-injury
literature:

- A systematic review of training characteristics and running-related injury could
  not identify which specific training errors relate to injury, with conflicting
  results across studies of generally low quality (mean quality score 44.1 percent)
  (wave-1/1a, wave-2/7b, wave-3/10a).
- In novice runners, injury incidence did not differ across progression groups, and
  the authors advise caution before recommending optimal parameters or progressions
  (wave-2/7b).
- The clearer modern signal is not weekly frequency or the classic 10 percent rule
  but a single-session spike: a run more than 10 percent longer than the longest run
  in the past 30 days was associated with more overuse injury (Frandsen 2025).

The taper literature is the one firm piece: cut volume 41 to 60 percent over about
two weeks while keeping intensity and frequency (Bosquet 2007; Wang 2023). That is
about frequency being *maintained*, not about how many days a week to run.

### Thin spots, named plainly

- **The exact spacing number.** 48 versus 72 hours is convention; the evidence is a
  one to two day impairment window (Cheung 2003), not a fixed 48-hour rule.
- **The run count itself.** 4 to 6 runs a week is coaching consensus; the trial
  evidence linking frequency to injury is conflicting and low quality.
- **A maximum gap between runs.** No source states one. A three or four day gap is
  not shown to be harmful in the evidence, so a rule against it would be an
  invented rule of the kind wave-6 exists to retire.
- **Rest versus recovery run versus cross-training** the day after the long run: all
  three are defensible; the choice is individual.
- **Zero-rest weeks:** no evidence either way; convention says do not schedule one.
- **Stepback cadence and depth:** every third versus fourth week is convention.
- **The 10 percent progression figure:** the evidence supports staying under about 30
  percent per two weeks and does not confirm 10 percent as special.

**So for Sam's observation:** runs clustered on some days and a multi-day stretch
without running is not, by itself, contrary to the evidence. What the research
supports is the *shape* of the week (a long run, one or two hard days spaced apart,
one or two rest days, an easy or off day after the long run), which the engine
already produces. Whether runs should be spread more evenly to remove a three or
four day gap is a coaching judgement call, and the corpus explicitly rejects even
distribution as what real plans do (wave-6, section 4). Section 4 shows that Sam's
current engine output already respects his chosen days and keeps the gap at three
days; the four-day gap he saw is in a plan built by an older engine version.

## 2. What each collected input actually changes

The corpus and the wider literature separate inputs that research supports from
inputs that are recorded for other reasons (display, health tracking) or are
cosmetic.

| Input | What research says | Should it shape the plan? |
|---|---|---|
| Experience (self-rated) | Sets the starting volume and the build rate; the corpus ties level to base and ramp (wave-1/1a, wave-6) | Yes. Firmest of the collected inputs. |
| Current weekly volume | The start the plan ramps from, not a ceiling (wave-6, section 6; Pfitzinger) | Yes. Well supported. |
| Age / birth year | Masters runners sustain slightly less volume and need gentler ramps (masters literature, wave-10) | Mildly. A small, monotonic trim, not a driver. |
| Build preference | A chosen encoding of how boldly to ramp | A presentation choice, not evidence. |
| Days available | A ceiling on when sessions can land; the research assumes a rest day even when all seven are offered | Yes, as a constraint. |
| **Height** | Nothing. Height is not a training variable in any guideline, study or coaching source reviewed | **No.** Cosmetic. |
| **Body weight / BMI** | One small randomized trial in obese novices (BMI 30 to 35) found a 3 km a week start had lower injury risk than 6 (Bertelsen 2018), per-protocol only. No guideline or review changes cadence, volume or intensity by weight or BMI for the general case | **Weakly, if at all.** At most a high-BMI novice starting-volume nudge, and even that is one thin trial. |
| **Resting heart rate** | A monitoring and readiness signal (wave-6, load-model-design). Used to estimate the load of a *logged* session from its average HR. Not a prescription input | **No, not for the plan.** Feeds load/readiness only. |
| Sex | Not collected. The corpus notes its absence limits some HR-load maths | Not collected. |
| Terrain, liked/disliked types | Small preferences that lean session kind | Yes, as soft preferences. |
| Strength days, equipment, session minutes | Shape the strength work, not the running | Yes, for strength/mobility. |
| Flexibility, stretch parts | Shape the mobility work | Yes, for mobility. |
| Cross-training, schedule | Remove days from running and place sessions | Yes, as constraints. |

### The 6 ft 234 lb against 5 ft 95 lb question

Research does **not** support different plans. There is no guideline, meta-analysis
or position stand that says a heavier or taller runner should run fewer times a
week, spread runs differently, run different volumes, or train at different
intensities. The only lever the literature even gestures at is the novice *starting
distance*, and only for high-BMI novices, from a single small trial in a specific
BMI band (Bertelsen 2018). Height has no training role at all. Where the research is
silent, this note says so rather than inventing a rationale: the collected height and
weight are cosmetic for plan generation, and resting heart rate is a readiness
signal, not a plan input.

This matches what the commercial systems do: the plan-relevant questions are
distance, goal, weeks and **days per week trained**, plus recovery and health
metrics (wave-6, `plan-systems-landscape.md`). None of them asks for height, and
weight is used for calorie and load estimates rather than for cadence.

## 3. How the engine uses the inputs today (audit)

The engine input is `PlanInput` (`packages/shared/src/plan/types.ts`), which carries
`profile`, `baseline` (`Baseline` in `packages/shared/src/types.ts`), `availableDays`,
`schedule`, dates, equipment, favorites, cross-load and week shapes. Height, weight
and resting heart rate are **not** on `Baseline`; they live on `Prefs`
(`packages/shared/src/units.ts`).

### Inputs that change the plan

- **Experience** (`baseline.experience`):
  `suggestedWeeklyKm` base and next-tier guard (`plan/recommend.ts:76`, `:112`),
  used in `baseWeeklyKm` (`plan/engine.ts:262`); the build rate `LEVEL_STEP`
  (`plan/engine.ts:294`); the week floor (`plan/engine.ts:323`); the minimum rest
  days, two for a beginner (`plan/engine.ts:1642`); the quality cap, one for a
  beginner and two otherwise (`plan/engine.ts:1806`); and the strength level
  (`plan/engine.ts:2775`).
- **Current weekly volume** (`baseline.weeklyKm`): the start of the curve, with an
  experience-consistent ceiling that falls back to the suggestion when a report is
  implausible (`plan/engine.ts:262`).
- **Age** (`baseline.age`, from birth year): `ageVolumeFactor` trims the suggested
  volume by age band (`plan/recommend.ts:24`); `ageBuildFactor` eases the ramp
  (`plan/recommend.ts:37`, used at `plan/engine.ts:301` and `:385`).
- **Build preference** (`baseline.buildPreference`): the start factor and growth
  multiplier (`plan/engine.ts:283`), and whether week one holds the long run
  (`plan/engine.ts:1827`).
- **Days available** (`availableDays`) and **schedule**: the day set and windows
  (`plan/engine.ts:1521`, `:1638`).
- **Cross-training schedule**: removes days from running and names cross sessions
  (`plan/engine.ts:1632`).
- **Strength days** (`baseline.strengthDays`): the strength count
  (`plan/engine.ts:1647`).
- **Terrain** (`baseline.terrain === 'hilly'`): can pick a hills quality session
  (`plan/engine.ts:2063`).
- **Liked/disliked types**: leans the quality kind (`plan/engine.ts:2081`).
- **Recent times / effective VDOT**: set the paces and VDOT (`plan/engine.ts:1619`).
- **Equipment, session minutes, flexibility, stretch parts**: shape strength and
  mobility sessions (`plan/engine.ts:2774`, `:2796`, `:2345`, `:3070`).
- **Week shapes** (bounded, validated model intents): may ease or hold a week's
  volume, strength or mobility and choose a quality kind, never a distance
  (`plan/engine.ts:1709`, `:2045`).

### Collected but unused by the plan

- **Height** (`prefs.heightCm`): read only for display and unit conversion. Never
  read by the plan engine.
- **Body weight** (`prefs.weightKg`): read only for display, and by the Google
  Health weight metric. Never read by the plan engine. (The `weightKg: 0` at
  `plan/engine.ts:2827` is a strength set payload field, not the runner's weight.)
- **BMI**: not computed anywhere.
- **Sex**: not collected.
- **Resting heart rate** (`prefs.restingHr`): not a plan input. It is passed to the
  load model as `restHr` (`apps/api/src/routes/plans.ts:307`) where, together with
  age, it only estimates the load of a logged session from its average HR
  (`plan/load.ts:189`), and it appears as a readiness line when a logged resting HR
  is elevated (`plan/recovery.ts`, `plan/adapt.ts:256`).

### Why the plan is effectively the same for very different runners

Two runners with the same goal, experience, weekly volume, age and available days
get the same plan regardless of height, weight and resting heart rate, because none
of those three is an engine input. Differences from weight and height are cosmetic
in the current design. The inputs that genuinely move the plan are experience,
weekly volume and age (and the constraints: days, schedule, cross-training,
equipment, strength days), which is exactly the set the research supports.

## 4. What Sam's plan actually shows (evidence)

Sam is the only account in the production database. Inputs from
`user_goals.baseline` and `settings.prefs`: goal 10k, target 2027-04-04, experience
beginner, build preference ease-in, weekly volume 6.4 km, age 28, days available
Monday, Wednesday, Friday, Sunday, two strength days, terrain mixed, mile time 12:00,
height 182.9 cm (6 ft 0), weight 106.1 kg (234 lb), resting heart rate 57.

**The stored plan (version 1, active).** Over the base, build and peak weeks it
places three runs a week clustered on consecutive days and leaves a four-day stretch
with no running (for example, runs on Sunday, Monday, Saturday, then no run Tuesday
to Friday; later, runs on Sunday, Monday, Tuesday, then no run Wednesday to
Saturday). This is the pattern the owner saw. The runs also land on a day Sam did
not say he was available (Saturday, and later Tuesday), which the engine's own test
asserts can never happen.

**Regenerating with the current engine.** Running today's `generatePlan` with Sam's
exact inputs places runs only on his chosen days (Monday, Friday, Sunday early, then
Monday, Wednesday, Sunday) and keeps the longest gap between runs at three days,
filling the surplus days with strength or rest. There is no four-day running gap.

**Conclusion.** The four-day gap is an artefact of a plan built by an older engine
version, before the day-offset remap that pins sessions to the runner's chosen
weekdays. The current engine already respects availability and holds the gap to
three days. Rebuilding Sam's plan through the admin "rebuild plan" action would
clear the stale shape. This is an operational step (not a deploy), and it is the
only concrete fix the evidence supports here.

## 5. Claims (schema)

The claims below follow the `research/README.md` claim schema. Confidence is the
note author's, not the source's.

```json
{
  "workstream": "run-cadence-and-inputs",
  "subtopic": "run frequency, rest-day distribution, and the plan effect of onboarding inputs",
  "generated_at": "2026-11-30T00:00:00Z",
  "claims": [
    {
      "topic": "run frequency per week",
      "claim": "The coaching consensus for a race build is roughly 4 to 6 runs a week, 1 to 2 true rest days, hard sessions two or three easy days apart, and rest, easy running or cross-training the day after the long run.",
      "evidence": "Daniels (2Q, '2 or 3 E days between Q days'), Pfitzinger and Douglas, Higdon novice/intermediate programmes, McMillan, consolidated in research/wave-6/plan-structure.md sections 1 to 7.",
      "confidence": "medium",
      "citation": { "title": "How running training plans are actually structured", "authors": "Stride Guide research (wave-6)", "year": 2026, "venue": "research/wave-6/plan-structure.md", "type": "narrative-review", "doi_or_url": "research/wave-6/plan-structure.md", "retrieved_at": "2026-11-30T00:00:00Z" }
    },
    {
      "topic": "run frequency and injury",
      "claim": "The evidence linking training frequency (and volume, duration and intensity) to running-related injury is conflicting and of low methodological quality; reviews could not identify which specific training error relates to injury.",
      "evidence": "Systematic reviews of training characteristics and running injury, mean quality score 44.1 percent, conflicting results; recorded in research/wave-1/1a-periodization.json, research/wave-2/7b-beginner-progression.json and research/wave-3/10a-injury-risk-load-redflags.json.",
      "confidence": "high",
      "citation": { "title": "Training characteristics and running-related injury (systematic review)", "authors": "as recorded in wave-1/1a, wave-2/7b, wave-3/10a", "year": 2024, "venue": "systematic reviews", "type": "systematic-review", "doi_or_url": "research/wave-3/10a-injury-risk-load-redflags.json", "retrieved_at": "2026-11-30T00:00:00Z" }
    },
    {
      "topic": "spacing of hard sessions",
      "claim": "Hard sessions want two or three easy days between them; the exact 48 to 72 hour figure is coaching convention, not a measured rule, but the one to two day reduced-load window after muscle-damaging work is evidence-adjacent.",
      "evidence": "Daniels' 2Q spacing; Cheung, Hume and Maxwell 2003 on delayed onset muscle soreness.",
      "confidence": "medium",
      "citation": { "title": "Delayed onset muscle soreness: treatment strategies and performance factors", "authors": "Cheung K, Hume P, Maxwell L", "year": 2003, "venue": "Sports Medicine 33(2):145-164", "type": "narrative-review", "doi_or_url": "PMID 12617692", "retrieved_at": "2026-11-30T00:00:00Z" }
    },
    {
      "topic": "rest-day distribution and maximum run gap",
      "claim": "No source reviewed fixes a maximum gap between runs, and even distribution of a week's running is explicitly not what real plans do; a multi-day gap is not shown to be harmful in the evidence.",
      "evidence": "research/wave-6/plan-structure.md sections 4 and 7 (long run dominates the week at low volume; one to two rest days; no zero-rest week), with no ring-fenced maximum gap.",
      "confidence": "high",
      "citation": { "title": "How running training plans are actually structured", "authors": "Stride Guide research (wave-6)", "year": 2026, "venue": "research/wave-6/plan-structure.md", "type": "narrative-review", "doi_or_url": "research/wave-6/plan-structure.md", "retrieved_at": "2026-11-30T00:00:00Z" }
    },
    {
      "topic": "body weight and BMI as plan inputs",
      "claim": "No guideline or review changes running cadence, volume or intensity by body weight or BMI for the general case. The only relevant trial, in obese novices (BMI 30 to 35), found a 3 km a week start had lower injury risk than 6, per-protocol only, and does not settle a general rule.",
      "evidence": "Bertelsen et al. 2018, randomized trial in 56 obese novice runners; recorded in research/wave-10/novice-starting-volume.md.",
      "confidence": "high",
      "citation": { "title": "The start-to-run distance and running-related injury among obese novice runners: a randomized trial", "authors": "Bertelsen ML, Hansen M, Rasmussen S, Nielsen RO", "year": 2018, "venue": "Int J Sports Phys Ther 13(6):943-955", "type": "rct", "doi_or_url": "10.26603/ijspt20180943", "retrieved_at": "2026-11-30T00:00:00Z" }
    },
    {
      "topic": "height as a plan input",
      "claim": "Height is not a training variable in any guideline, study or coaching source reviewed, and no source changes running prescription by height.",
      "evidence": "Absence of any height-based prescription in research/wave-1, wave-2, wave-3, wave-6 and wave-10; national guidance is duration-based and silent on height.",
      "confidence": "high",
      "citation": { "title": "WHO 2020 guidelines on physical activity and sedentary behaviour", "authors": "Bull FC et al.", "year": 2020, "venue": "Br J Sports Med 54(24):1451-1462", "type": "position-stand", "doi_or_url": "10.1136/bjsports-2020-102955", "retrieved_at": "2026-11-30T00:00:00Z" }
    },
    {
      "topic": "resting heart rate as a plan input",
      "claim": "Resting heart rate is a monitoring and readiness signal, used to estimate the load of a logged session from its average HR, not to prescribe running cadence, volume or intensity.",
      "evidence": "research/wave-6/load-model-design.md section 1 (TRIMP/hrTSS inputs and honest limits); the engine reads prefs.restingHr only in the load model (plan/load.ts) and the recovery signal (plan/recovery.ts).",
      "confidence": "high",
      "citation": { "title": "Load model design", "authors": "Stride Guide research (wave-6)", "year": 2026, "venue": "research/wave-6/load-model-design.md", "type": "narrative-review", "doi_or_url": "research/wave-6/load-model-design.md", "retrieved_at": "2026-11-30T00:00:00Z" }
    },
    {
      "topic": "inputs that drive a plan in commercial systems",
      "claim": "Commercial plan products ask for distance, goal, weeks and days per week trained, plus recovery and health metrics; none asks for height, and weight is used for calorie and load estimates rather than cadence.",
      "evidence": "research/wave-6/plan-systems-landscape.md (Garmin, COROS, Polar, Strava, Suunto; no published generation algorithm, weight not a plan lever).",
      "confidence": "medium",
      "citation": { "title": "Plan systems landscape", "authors": "Stride Guide research (wave-6)", "year": 2026, "venue": "research/wave-6/plan-systems-landscape.md", "type": "narrative-review", "doi_or_url": "research/wave-6/plan-systems-landscape.md", "retrieved_at": "2026-11-30T00:00:00Z" }
    },
    {
      "topic": "taper keeps frequency",
      "claim": "The best-evidenced structural rule is the taper: cut volume 41 to 60 percent over about two weeks while keeping intensity and frequency.",
      "evidence": "Bosquet et al. 2007 and Wang et al. 2023 meta-analyses, cited in research/wave-6/plan-structure.md and research/wave-1/1a-periodization.json.",
      "confidence": "high",
      "citation": { "title": "Effects of tapering on performance: a meta-analysis", "authors": "Bosquet L, Montpetit J, Arvisais D, Mujika I", "year": 2007, "venue": "Med Sci Sports Exerc 39(8):1358-1365", "type": "meta-analysis", "doi_or_url": "PMID 17762369", "retrieved_at": "2026-11-30T00:00:00Z" }
    }
  ],
  "summary_tier_a": "Run frequency and rest-day distribution are coaching convention rather than proven levers: the trial evidence linking training frequency to injury is conflicting and weak, and no source fixes a maximum gap between runs. The only collected inputs research supports using to shape a plan are experience, current weekly volume and (mildly) age. Height is never a training variable, body weight and BMI carry only a thin high-BMI novice starting-volume signal, and resting heart rate is a readiness input, not a prescription input. Research does not support different plans for a 6 ft 234 lb runner and a 5 ft 95 lb runner.",
  "unverified": [
    "That spreading runs to remove a three or four day gap improves outcomes: not found; no source tests a maximum run gap.",
    "That body weight or BMI should tune cadence, volume or intensity for non-novice runners: not found.",
    "A specific optimal number of runs a week for a given runner: not found; the trial evidence is conflicting."
  ],
  "notes": "Cross-references research/wave-6/plan-structure.md and plan-quality-rubric.md (cadence and rest), research/wave-6/load-model-design.md (resting HR as load input), research/wave-6/plan-systems-landscape.md (what commercial systems ask), and research/wave-10/novice-starting-volume.md (Bertelsen 2018). The engine audit is against packages/shared/src/plan/engine.ts and recommend.ts at the time of writing."
}
```

## 6. Why no engine change is made

The brief allows a small engine change only where the evidence supports it, and asks
for a plain statement when it is thin. It is thin here, in both directions:

- **Cadence and rest distribution.** The engine already implements the researched
  shape (long run anchored, one to two rest days, hard days two easy days apart, easy
  or off after the long run). The peer-reviewed evidence does not fix a maximum gap,
  so a rule that forces runs closer together would be an invented rule, exactly what
  wave-6 exists to retire. The one real defect the audit found (Sam's stale plan with
  runs on non-chosen days and a four-day gap) is already fixed in the current engine;
  it needs a plan rebuild, not a code change.
- **Body metrics.** Height, weight and BMI change nothing in the plan, and no
  evidence says they should for the general case. Adding a weight-based modifier
  would rest on a single small trial in one BMI band, against the corpus's own
  caution. Resting heart rate belongs to the load and readiness path, where it
  already lives.

Two candidate changes are therefore left as design calls rather than forced fixes,
recorded so a future pass can weigh them:

1. On weeks where the runner offers more days than the run plan uses, the engine
   gives the surplus days to strength before easy running, so a runner who offers
   five or more days can still see a three-day gap between runs. Whether to prefer an
   extra easy run over a second strength day is a design choice, and the research
   does not settle it.
2. Relaxing the beginner minimum from two rest days to one at higher volume is not
   supported: no source schedules a zero-rest or one-rest novice week, so the current
   two-rest beginner rule is the better reading of the evidence.

## 7. Unverified, or left out

- That a specific maximum run gap improves outcomes: not found, left out.
- That body weight or BMI should tune running prescription for non-novice runners:
  not found, left out.
- That a fixed optimal run frequency exists: not found; the trial evidence conflicts.
- Whether a fixed deload cadence or a specific weekly percentage is optimal: still
  unproven, as wave-1/1a records.

## Sources

Corpus notes read in full for this pass:

- research/wave-6/plan-structure.md (cadence, rest days, long run, constants list)
- research/wave-6/plan-quality-rubric.md (rest days, no token runs, taper)
- research/wave-6/load-model-design.md (resting HR, age, load inputs)
- research/wave-6/plan-systems-landscape.md (what commercial systems ask)
- research/wave-10/novice-starting-volume.md (novice start, Bertelsen 2018)
- research/wave-11/volume-ramp.md (ramp evidence, Frandsen 2025)
- research/wave-1/1a-periodization.json, 2a-aerobic-long-runs.json
- research/wave-2/7b-beginner-progression.json
- research/wave-3/10a-injury-risk-load-redflags.json

Primary sources cited above and in those notes: Cheung, Hume and Maxwell 2003
(Sports Medicine, PMID 12617692); Bosquet et al. 2007 (Med Sci Sports Exerc, PMID
17762369); Wang et al. 2023 (PLoS One, PMID 37163550); Seiler 2010 (IJSPP, PMID
20861519); Nielsen et al. 2014 (JOSPT, PMID 25155475); Bertelsen et al. 2018
(Int J Sports Phys Ther, 10.26603/ijspt20180943); Frandsen et al. 2025 (Br J Sports
Med, 10.1136/bjsports-2024-109380); Bull et al. 2020 (Br J Sports Med,
10.1136/bjsports-2020-102955). Daniels, Pfitzinger and Douglas, Higdon and McMillan
as coaching sources recorded in wave-6.
