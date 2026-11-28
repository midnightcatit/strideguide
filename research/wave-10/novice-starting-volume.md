# Wave 10: a defensible starting weekly volume for a novice

Research-only note. No code or architecture decisions beyond the numbers it
backs. Written for the change that lowers a beginner's starting volume in
`suggestedWeeklyKm` so a novice 5k opens its first easy runs near 3.5 km instead
of 4.5 km. It answers six questions: what national guidance says about a novice's
first weeks, what a run/walk programme actually prescribes, whether any evidence
fixes a starting distance, what the progression and injury evidence shows,
how the long run's share behaves at low volume, and whether a 5k beginner should
start below a marathon beginner.

## Question

What is a defensible starting weekly volume and early progression for a novice
runner, and how should it scale by experience tier and goal distance? The engine
currently hands a beginner a base of 20 km a week (15 for a 5k), so even with the
goal cap (`baseWeeklyKm`) and the ease-in start (70 percent in week one) a
beginner 5k opens with two easy runs of about 4.5 km each. The owner wants a
lower, defensible start, and asked for the research pass first.

## What the corpus already holds

- **Wave 1, 1a (periodization and volume progression)** already carries the
  "10 percent rule" finding and does not need repeating: the rule has weak direct
  support, and in novice runners injury rates did not differ across progression
  groups under 10 percent, 10 to 30 percent and over 30 percent, though the over
  30 percent group trended toward more distance-related injuries
  (research/wave-1/1a-periodization.json; Nielsen 2014, below). It also records
  that the ACSM target for most adults is at least 150 minutes a week of
  moderate activity, with gradual progression.
- **Wave 1, 2a (aerobic and long runs)** holds that long-run progression is
  safer advanced by duration first and distance second, and flags that specific
  claim as coaching guidance without randomized evidence
  (research/wave-1/2a-aerobic-long-runs.json).
- **Wave 6 (plan structure, sections 4 to 6)** holds the long-run share and the
  progression evidence: the long run is a bigger share of a light week than a
  heavy one, roughly 35 to 50 percent at low beginner volume against about 25 to
  30 percent at moderate to high volume, with a hard ceiling near 50 percent; and
  the entered weekly volume should be read as the starting point the plan ramps
  up from, not a ceiling (research/wave-6/plan-structure.md).
- **Wave 2, 7b (beginner progression)** holds the public-health baseline for a
  beginner (150 to 300 min a week moderate, or an equivalent mix, building
  gradually) and the Couch-to-5K completion and injury data.

So the corpus covers progression rates and the long-run share. It does not fix a
starting distance, which is the gap this note fills.

## National guidance is duration-first and gives no starting distance

Every national source sets a weekly **duration** target and tells a beginner to
start below it and build:

- The WHO 2020 guidelines recommend all adults undertake 150 to 300 minutes of
  moderate-intensity, or 75 to 150 minutes of vigorous-intensity, activity a week
  (or an equivalent mix), and reaffirm that some activity is better than none and
  that more is better for health (Bull et al., 2020, doi:10.1136/bjsports-2020-102955,
  retrieved 2026-11-28).
- The ACSM position stand sets moderate-intensity cardiorespiratory exercise for
  at least 30 minutes a day on at least 5 days a week (at least 150 minutes a
  week), or vigorous exercise for at least 20 minutes a day on at least 3 days a
  week, and states that "adults who are unable or unwilling to meet the exercise
  targets outlined here still can benefit from engaging in amounts of exercise
  less than recommended", with gradual progression of intensity and volume
  (Garber et al., 2011, doi:10.1249/MSS.0b013e318213fefb, retrieved 2026-11-28).
  The same stand defines moderate intensity as 40 to 59 percent heart-rate
  reserve, a walk or an easy jog for a novice.
- The US Physical Activity Guidelines for Americans (2nd edition) set the same
  150-minutes-a-week target; the American Heart Association page that restates
  them advises a person who is "just starting to get active" not to worry about
  reaching 150 minutes yet, to work toward it "by increasing your time as you get
  stronger", and to break activity into short bouts (American Heart Association,
  heart.org, retrieved 2026-11-28). The UK NHS adult guideline gives the same
  150 minutes and says to spread exercise over 4 to 5 days (NHS, "Physical
  activity guidelines for adults aged 19 to 64", retrieved 2026-11-28).

None of these fixes an initial session length or a distance. They set a weekly
target of activity and the instruction to start lower and progress gradually.
The smallest starting unit they imply is one short session of activity, about 20
to 30 minutes: 30 minutes is the ACSM daily dose, and a novice "just starting to
get active" is told to build up. That is time on feet, and for a novice it is
mostly walking at first, which matters for the derivation below: this engine's
volume is running distance, so walking is not counted.

## What a Couch-to-5K-style programme actually prescribes

The best-known novice on-ramp is duration-first and walk-heavy:

- The NHS Couch to 5K plan has the runner run 3 times a week for 9 weeks. Week
  one is one minute of running followed by one and a half minutes of walking,
  repeated, and by the end of the plan the runner runs for 30 minutes without
  stopping (NHS, "Get running with Couch to 5K", retrieved 2026-11-28). Each
  session is about 30 minutes including the walking and the warm-up and
  cool-down, so a week is roughly 90 minutes of activity, of which only a small
  part is running in the first weeks.
- In a modified 9-week Couch-to-5K cohort of 110 runners, 19 percent reported a
  musculoskeletal injury and only 27.3 percent finished the programme, with a
  previous injury strongly raising the risk of a new one (odds ratio 7.56, 95
  percent CI 2.06 to 27.75) (Relph et al., 2023,
  doi:10.3390/ijerph20176682, retrieved 2026-11-28). The programme starts
  gentle, and even then a fifth of its runners are injured.

So a real novice programme opens at three sessions of about 30 minutes a week
and takes nine weeks to reach 30 minutes of continuous running. The running
inside those sessions is small. Week one is eight running minutes a session, 24
a week, and at a beginner easy pace of about 6.5 minutes per kilometre that is
only about 3.7 km of running a week. The rest of the session time is walking,
which this engine does not model, so it is not part of the running volume.

## Does any evidence fix a starting distance?

One randomized trial does set a starting running distance. Bertelsen and
colleagues randomized 56 obese novice runners (BMI 30 to 35) to a 4-week program
starting at 3 km a week (three sessions of 1 km) or 6 km a week (three sessions
of 2 km), both increasing 10 percent a week. The per-protocol analysis found the
3 km start had a lower cumulative injury risk (risk difference -31.2 percent, 95
percent CI -57.0 to -5.2, p = 0.02) and fewer overuse symptoms (-47.8 percent,
p = 0.01); the intention-to-treat difference was not significant (-16.3 percent,
95 percent CI -43.8 to 11.3, p = 0.25) (Bertelsen et al., 2018,
doi:10.26603/ijspt20180943, retrieved 2026-11-28). It is small (56 runners), 15
of the 56 never uploaded any training, and its population is a specific BMI band,
so it does not settle one best starting distance for all novices. What it does
establish is that a starting distance of a few km a week is defensible, and that
3 km a week was safer than 6 in this group.

Beyond that trial, no national guideline names a starting running distance, and
the guidance is duration-based (wave 1, 2a, on the long run). So the running
figure has to be derived. The derivation this note backs:

1. The base counts running only, because the engine prescribes running and its
   volume field is running distance. The national 150-minute target is time on
   feet and includes walking, so it is not converted at a running pace.
2. The running-only novice figures are small. Couch to 5K week one is eight
   running minutes a session, 24 a week, about 3.7 km at an easy pace. The one
   randomized trial started novices at 3 or 6 km a week and favoured the lower
   one (Bertelsen 2018).
3. So the evidence supports a novice start of a few km a week, far below the old
   20 km base.

The engine cannot yet deliver a start that low, and this limit sets the number.
Its hard invariants (the two-week progression ceiling, the long-run share ceiling
and the no-token-run rule) reject a beginner 5k suggestion below about 10 km a
week: below that the plan's light weeks collapse and the backtest's invariants
fail. The beginner 5k therefore sits at that 10 km floor, which with the 5k
factor of 0.8 is a 12 km beginner base, and the plan eases in to 70 percent of it
(about two 3.5 km easy runs in week one). 12 km is higher than the running-only
evidence supports; it is the engine's floor, not the evidence's figure, and a
lower start needs an engine fix first.

## The progression and injury evidence for novices

The progression evidence is weak and does not raise the starting number:

- The only randomized trial in novice runners, GRONORUN, compared a graded
  13-week programme built on the 10 percent rule with a standard 8-week
  programme. Injury incidence was 20.8 percent against 20.3 percent, not
  significantly different (Buist et al., 2008, doi:10.1177/0363546507307505,
  retrieved 2026-11-28). The graded ramp did not prevent injury.
- A one-year cohort of 874 novice runners found no significant difference in
  injury across groups progressing under 10 percent, 10 to 30 percent, or over
  30 percent over two weeks, though the over 30 percent group had a higher rate
  of distance-related injuries (hazard ratio 1.59, 95 percent CI 0.96 to 2.66,
  p = 0.07); the authors advise progressing by less than 30 percent over two
  weeks (Nielsen et al., 2014, doi:10.2519/jospt.2014.5164, retrieved
  2026-11-28).
- The clearest modern signal is not the weekly rate but a single-session spike:
  in a cohort of 5,205 runners, a run longer than 10 percent above the longest
  run in the past 30 days was associated with more overuse injury (hazard rate
  ratios 1.64 for small spikes up to 2.28 for large ones), while the week-to-week
  ratio showed no relationship (Frandsen et al., 2025,
  doi:10.1136/bjsports-2024-109380, retrieved 2026-11-28).

This extends wave 1, 1a rather than repeating it: the 10 percent ceiling is a
safety convention, not a proven rate, and the newer evidence points at the
single-session jump. A lower, uniform starting week does not raise either risk;
if anything it gives the single-session rule more headroom, because the first
long run is smaller.

## The long run's share at low volume

At low volume the long run takes a large share of the week, which is the reason a
light week is not simply a scaled-down heavy week. Wave 6, sections 4 and 5 hold
the band: roughly 35 to 50 percent at low beginner volume, about 25 to 30 percent
at moderate to high volume, with a hard ceiling near 50 percent, and Higdon's
novice marathon week quoted at about 50 percent (research/wave-6/plan-structure.md).
The engine already encodes this with `longRunShare`, a smoothstep from 0.45 at
20 km a week to 0.28 at 90 km. Lowering a beginner's base does not break the
share: it just means the first weeks sit in the low-volume part of that smoothstep,
where the long run is a large share of a small week, which is what the sources
show.

## Does a 5k beginner start below a marathon beginner?

Yes, but only a little at the very start, which is the whole basis of the goal
factor and the reason to keep it a mild adjustment:

- A 5k novice starts from walking or run/walk; Couch to 5K assumes no running
  base at all (NHS, retrieved 2026-11-28).
- A half-marathon and marathon novice plan assumes a base. Higdon's half plans
  assume the ability to run about 3 miles three or four times a week before the
  plan starts, and his novice marathon plans assume a similar base and build from
  it (research/wave-6/plan-structure.md, section 6, citing Higdon's programmes).

So a longer goal should start a little higher than a 5k, because the plan has to
build to a much longer long run and the runner is assumed to have some base. But
the starting week for a true novice is set by the person and the duration
guidance, not the race, so the spread between goals should stay small. The
factors are ordered so a marathon beginner sits above a 5k beginner, and the order
is what the evidence supports; the exact ratio is a chosen encoding.

## The numbers this supports

Superseded in part by the addendum at the end of this note: the engine's
low-volume floor is gone, so the beginner base is now 5 km, not the 12 km floor
recorded below.

Three levers in `suggestedWeeklyKm`, with the source or derivation behind each:

- **Beginner base: 12 km, down from 20.** The running-only evidence supports a
  much lower start, a few km a week (Couch to 5K week one's 24 running minutes,
  and the Bertelsen trial's 3 and 6 km arms), but the engine's hard invariants
  set a floor at a beginner 5k suggestion of about 10 km a week, which is a 12 km
  base with the 5k factor. 12 km is the engine's floor, not the evidence's
  figure. Age trims it further for masters runners (`ageVolumeFactor`, unchanged).
- **Goal factors: marathon 1.25, half-marathon 1.1, 10k 0.9, 5k 0.8,
  whole-fitness 0.9.** The direction (a longer goal starts higher) follows the
  base each goal's plans assume (wave 6, section 6, Higdon). The magnitudes are a
  chosen encoding; they keep the ordering and keep the beginner start a
  duration-driven number rather than a goal-driven one. The 5k factor rose from
  0.75 to 0.8 and the marathon factor fell from 1.3 to 1.25 so the spread is a
  touch tighter, which matches "the start is the person's, the goal is a nudge".
- **Age factor: unchanged.** The evidence in this pass is about novices, not
  masters. The masters volume trim (`ageVolumeFactor`) rests on the separate
  masters-athlete literature and is left as it is.

The result for a beginner 5k: a suggested 10 km a week, and an ease-in week one
of two easy runs of 3.5 km each (about 20 to 25 minutes), instead of the old
15 km suggestion and the 4.5 km opening run. The intermediate and advanced bases
(35 and 55) are untouched.

## What is a chosen encoding, not a trial result

- The 12 km beginner base is not the evidence's figure. The running-only evidence
  points lower (a few km a week), and 12 km is the engine's floor. Bertelsen 2018
  does test a starting distance (3 vs 6 km a week), but in one small sample in a
  specific BMI band, so it does not settle a single best start.
- The goal-factor magnitudes are a chosen encoding of the ordering the corpus
  supports; no study compares beginner starts by race distance.
- The easy pace used to turn running minutes into kilometres (about 6.5 minutes
  per kilometre) is the engine's own default easy pace for a runner with no VDOT
  baseline, not a measured novice pace.

## Unverified, or left out

- The specific claim that national guidance fixes a starting distance for a
  novice: not found, and left out. One trial does fix a starting distance
  (Bertelsen 2018, below); guidance does not.
- That Couch to 5K improves VO2max or measured fitness: no randomized trial was
  located; the available data are observational and self-reported, so it is not
  claimed here.
- Couch-to-5K participants are not a diverse inactive sample (they were mostly
  active women of higher socioeconomic status in the one UK cohort), so the
  completion and injury figures are a weak generalisation to a sedentary
  beginner; the note uses them as a shape and a caution, not as a population
  estimate.
- Whether a fixed deload cadence or a specific weekly percentage is optimal:
  still unproven, as wave 1, 1a records.

## Sources

Retrieved 2026-11-28 unless noted; each was read before citing.

1. Bull FC, Al-Ansari SS, Biddle S, et al. World Health Organization 2020
   guidelines on physical activity and sedentary behaviour. Br J Sports Med.
   2020;54(24):1451-1462. doi:10.1136/bjsports-2020-102955 (Europe PMC
   PMID 33239350).
2. Garber CE, Blissmer B, Deschenes MR, et al. American College of Sports
   Medicine position stand. Quantity and quality of exercise for developing and
   maintaining cardiorespiratory, musculoskeletal, and neuromotor fitness in
   apparently healthy adults: guidance for prescribing exercise. Med Sci Sports
   Exerc. 2011;43(7):1334-1359. doi:10.1249/MSS.0b013e318213fefb (Europe PMC
   PMID 21694556).
3. American Heart Association. American Heart Association Recommendations for
   Physical Activity in Adults and Kids. heart.org,
   https://www.heart.org/en/healthy-living/fitness/fitness-basics/aha-recs-for-physical-activity-in-adults
   (restates the Physical Activity Guidelines for Americans, 2nd edition).
4. NHS. Physical activity guidelines for adults aged 19 to 64. nhs.uk,
   https://www.nhs.uk/live-well/exercise/exercise-guidelines/physical-activity-guidelines-for-adults-aged-19-to-64/
5. NHS. Get running with Couch to 5K. nhs.uk,
   https://www.nhs.uk/live-well/exercise/running-and-aerobic-exercises/get-running-with-couch-to-5k/
6. Relph N, Taylor SL, Christian DL, Dey P, Owen MB. "Couch-to-5k or Couch to
   Ouch to Couch!?" Who takes part in beginner runner programmes in the UK and is
   non-completion linked to musculoskeletal injury? Int J Environ Res Public
   Health. 2023;20(17):6682. doi:10.3390/ijerph20176682 (Europe PMC PMID 37681822).
7. Buist I, Bredeweg SW, van Mechelen W, et al. No effect of a graded training
   program on the number of running-related injuries in novice runners: a
   randomized controlled trial. Am J Sports Med. 2008;36(1):33-39.
   doi:10.1177/0363546507307505 (Europe PMC PMID 17940147).
8. Nielsen RØ, Parner ET, Nohr EA, Sørensen H, Lind M, Rasmussen S. Excessive
   progression in weekly running distance and risk of running-related injuries:
   an association which varies according to type of injury. J Orthop Sports Phys
   Ther. 2014;44(10):739-747. doi:10.2519/jospt.2014.5164 (Europe PMC
   PMID 25155475).
9. Frandsen JSB, Hulme A, Parner ET, et al. How much running is too much?
   Identifying high-risk running sessions in a 5200-person cohort study. Br J
   Sports Med. 2025;59(17):1203-1210. doi:10.1136/bjsports-2024-109380 (Europe
   PMC PMID 40623829).
10. Bertelsen ML, Hansen M, Rasmussen S, Nielsen RO. The start-to-run distance
    and running-related injury among obese novice runners: a randomized trial.
    Int J Sports Phys Ther. 2018;13(6):943-955. doi:10.26603/ijspt20180943
    (Europe PMC PMID 30534460).
11. Corpus: research/wave-1/1a-periodization.json, research/wave-1/2a-aerobic-long-runs.json,
    research/wave-2/7b-beginner-progression.json, research/wave-6/plan-structure.md
    (sections 4 to 6).

## Addendum (2026-11-28): the engine floor is gone

The engine fix this note asked for has landed, so the 12 km floor no longer
applies. A low-volume week (below 14 km) now opens with two short easy runs
instead of one run that swells to carry the week, gives a short week's long run a
bigger share (up to 0.62 of the week at the very lowest volumes, easing back to
half above 14 km), drops a quality session from a week too light to carry one,
and holds a delivered run to a lower real-run floor (about 1.2 km) on a short
week. The hard invariants that set the old floor are rescaled for low volume
rather than broken.

With that, the beginner base is now 5 km, so a beginner 5k suggestion is 4 km a
week. That sits with the running-only derivation above (Couch to 5K week one,
about 3.7 km) and just above the safer arm of Bertelsen 2018, and the ease-in
week one is two easy runs of about 1.5 km each (70 percent of 4 km is 2.8, which
the beginner 5k week floor rounds up to 3). The old figure, 12 km, was the
engine's limit, not the evidence's figure; the running-only number now sets the
base. See the decision log entry for 2026-11-28 and the comments in
`packages/shared/src/plan/recommend.ts` and `packages/shared/src/plan/engine.ts`.

