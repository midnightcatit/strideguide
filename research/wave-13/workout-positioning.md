# Wave 13: workout positioning, rest-day placement, and the 1.2-mile run

Research-only note with an engine audit. It answers a question the owner raised
after looking at a real runner's half-marathon plan: a hard effort lands one day
and a short run (the owner said about 1.2 miles) the next day, with no rest
between, and the same shape appears in other plans. It records what the corpus and
the wider literature say about where rest days belong, whether back-to-back runs
are a problem, and whether a run that short is worth prescribing; audits exactly
how the engine chooses and orders its days; and states plainly whether the
behaviour is a defect. It follows wave 12 (`run-cadence-and-inputs.md`), which
covered the opposite question (long gaps between runs) and also made no engine
change.

## The questions

1. **Rest days versus the training week.** Where should rest days fall relative to
   the long run, hard or quality sessions, and easy runs? What does the research
   say about the day after the long run, the day before a quality session, and the
   spacing of hard sessions (Daniels' "2 or 3 E days between Q days")? Which parts
   are coaching consensus and which are measured evidence?
2. **Back-to-back runs.** Is a pair of runs on consecutive days (a race-pace or
   quality run one day and an easy run the next) a problem, or fine when the
   intensity is managed? What about two easy runs back to back? What exists, and
   where is the evidence thin?
3. **Minimum run length.** Is there evidence for a minimum run length? Is a run of
   about 2 km (the owner's "about 1.2 miles") worth prescribing, or is rest better?
   How does this relate to the engine's floors (`MIN_EASY_KM`, `MIN_LOW_RUN_KM`,
   the "no token jog" rule in `packages/shared/src/plan/engine.ts`)?

## The headline

- **Rest-day placement (Q1).** The engine already produces the researched shape: a
  long run anchored to the runner's latest available day, one or two true rest days
  a week, hard sessions two or three easy days apart, and an easy or off day after
  the long run. The day-after-the-long-run "rest, easy or cross-train" choice is a
  coaching convention with mixed support, not a measured rule. No source fixes a
  rest day between every run.
- **Back-to-back runs (Q2).** A hard or quality run followed by an easy run is the
  intended pattern, not a defect: the point of easy running is to carry the days
  between hard ones. Two easy runs in a row are also not shown to be harmful. The
  trial evidence linking run frequency or consecutive-day running to injury is weak
  and conflicting. The one pairing the research warns against is a token run (under
  about fifteen minutes) the day after a long run.
- **Minimum run length (Q3).** No evidence fixes a minimum run length, but a
  sub-fifteen-minute run is not better evidenced than rest, and for a low-volume
  runner rest is often the better call. The 1.2-mile run the owner saw is the
  engine's low-volume floor (`MIN_LOW_RUN_KM = 1.2 km`), a deliberate, documented
  choice (decision log 2026-11-28, wave 10) that lets a short week open with short
  runs rather than one swelling run. It sits below the recovery-run range the
  research describes.
- **The owner's exact pattern.** For the Mon/Wed/Fri/Sun availability the brief
  names, the engine does **not** put a quality session next to a short run: the
  quality lands mid-week with rest on both sides, and the only consecutive pair is
  the Sunday long run followed by its Monday recovery run. The pattern the owner
  saw reproduces only when the runner offers consecutive days (the sweep in section
  4 shows the exact cases), and the current engine pins runs to the runner's chosen
  days, so a plan with runs on non-chosen days is stale (wave 12, section 4).
- **Engine change.** None. The shape matches the research, the one genuine tension
  (a short recovery run after the long run on a low-volume week) is a deliberate,
  documented low-volume design that the week's own arithmetic constrains, and the
  brief says to state plainly when the evidence is thin rather than force a change.
  Section 6 names the one candidate change and its tradeoff.

## 1. Where rest days should fall

The corpus's structured answer is `research/wave-6/plan-structure.md` and
`plan-quality-rubric.md`, drawn from Daniels, Pfitzinger and Douglas, Higdon,
McMillan and Magill. It separates the settled shape from the numbers that are only
convention.

**The shape (coaching consensus, evidence-adjacent).**

- **One or two true rest days a week**, more for beginners and at higher injury
  risk; no source schedules a zero-rest week. A rest day is a calendar day with no
  run, no strength work and no sport (wave-6, section 7).
- **The long run is the week's anchor** and sits at the weekend, usually Saturday
  or Sunday, with a rest or easy day around it (wave-6, section 3; Higdon).
- **The day after the long run** is rest, cross-training for 30 to 60 minutes, or a
  genuinely easy run. When it is a run it is a real recovery length of about 20 to
  40 minutes, below roughly 65 to 70 percent of maximum heart rate and fully
  conversational. A token sub-fifteen-minute jog is not better evidenced than rest,
  and for a runner doing low weekly volume rest is usually the better call (wave-6,
  section 2; Higdon; The Running Algorithm; McMillan).
- **Hard sessions two or three easy days apart.** Daniels writes that a runner
  should "make an effort to always have 2 or 3 E days between Q days," which is 72
  hours or more. Higdon describes muscle regeneration in the 24 to 72 hours after a
  hard bout (wave-6, section 1).
- **The day before a quality session** is easy or a rest day, not another hard day
  (wave-6, sections 1 and 3).
- **Keep the long run off the hardest quality day**, since the long run is already
  the highest single-session load. The safe default for a general-purpose engine is
  to avoid the pairing; Higdon's Intermediate 1 marathon plan stacks a pace run the
  day before the long run on purpose, which wave-6 records as a real but minority
  practice, not an error (wave-6, section 3).

**Consensus versus measured evidence.** The 48-to-72-hour gap is coaching
convention. The evidence behind it is a one-to-two-day reduced-load window after
muscle-damaging work (Cheung, Hume and Maxwell 2003), not a trial that fixes the
number. The recovery run's benefit is that it adds easy aerobic volume, not that it
measurably speeds recovery: a meta-analysis found light activity slightly reduces
soreness and other methods do better (Dupuy et al. 2018), and a narrative review
found cool-downs largely ineffective for next-day performance (Van Hooren and Peake
2018). Easy running between hard days is well supported in principle (Seiler 2010;
wave-1/2a: hard sessions prolong autonomic recovery while easy sessions let it
return to baseline).

**What the peer-reviewed evidence does not fix.** The exact rest-day count, the
exact gap between hard sessions, and whether the day after a long run is rest,
cross-training or an easy jog are all convention. No source fixes a maximum or a
minimum gap between runs, and none forbids two runs on consecutive days.

## 2. Back-to-back runs

**A quality run followed by an easy run is the intended pattern, not a problem.**
The training literature builds the week as hard days separated by genuinely easy
days, and the day after a hard session is exactly where an easy run belongs. The
coaching sources are consistent on this (Daniels' "E days between Q days," Higdon's
easy recovery days, Pfitzinger's general-aerobic days). The one qualification is
intensity management: the day after a hard session must actually be easy, which the
engine's easy-run pacing and RPE prescription already enforce.

**Two easy runs back to back are fine.** Nothing in the corpus or the trial
literature suggests harm from consecutive easy days. Easy running is the bulk of an
endurance week by design, and elite endurance athletes do about 80 percent of their
training at low intensity (Seiler 2010).

**Where the evidence is thin.** The link between run frequency, consecutive-day
running and injury is one of the weakest parts of the running-injury literature. A
systematic review of training characteristics could not identify which specific
training error relates to injury, with conflicting results across generally
low-quality studies (mean quality score 44.1 percent; wave-1/1a, wave-2/7b,
wave-3/10a). In novice runners, injury incidence did not differ across progression
groups (wave-2/7b, Buist 2008). The clearer modern signal is a single-session
spike, not frequency: a run more than about 10 percent longer than the longest run
in the past 30 days was associated with more overuse injury (Frandsen et al. 2025).
So a rule against consecutive run days would be an invented rule.

**The one pairing the research does caution against** is the token run the day
after a long run (section 1). That is about the run's length and effort, not about
it being adjacent to the long run.

## 3. Minimum run length and the 1.2-mile run

**No source fixes a minimum run length.** The research gives a *duration* band for
the day after a long run (about 20 to 40 minutes) and treats anything under about
fifteen minutes as a token jog that is not better evidenced than rest (wave-6,
section 2). It does not set a distance floor, because distance depends on pace.

**The engine's floors.** Three constants in `engine.ts` set the run lengths:

- `MIN_EASY_KM = 3.5`: the shortest an easy or recovery run may be at normal
  volume, so no token jog is planned.
- `MIN_RUN_KM = 3`: the shortest a delivered run may be in a short week.
- `MIN_LOW_RUN_KM = 1.2`: the low-volume floor, used only when the week's volume is
  below `LOW_VOLUME_KM = 14 km`.

`minRealRunKm(volume)` returns `1.2` below 14 km and `3` at or above it, and
`minLongRunKm` mirrors it. The easy-run floor is
`Math.min(volume < 14 ? 1.2 : 3.5, easyCap)`, so a low-volume week's easy runs may
be as short as 1.2 km.

**Where "1.2 miles" comes from.** It is the low-volume floor. In the half-marathon
beginner plan with Mon/Wed/Fri/Sun availability, the plan's opening weeks are below
14 km, so the two easy runs are sized down toward the floor: 1.2 km in week one,
1.4 in week two, 1.6 in week three, 2.1 in week four, and so on. The 1.2 km value
is displayed in the reader's units, so a metric reader sees "1.2 km" and an
imperial reader sees about "0.7 mi"; a 2.1 km run reads "1.3 mi". The owner's "about
1.2 miles" is this floor, read as the number 1.2 rather than converted.

**Is it worth prescribing?** The research says a run this short is below the
recovery-run range and not better evidenced than rest, and that rest is usually the
better call for a low-volume runner (wave-6, section 2). But the engine has an
explicit, documented reason for the floor: the decision log of 2026-11-28 records
that the old beginner floor of 12 km a week above the researched start, and that
removing it left the light weeks either collapsing into a single run or breaking
the engine's own "no token run" invariant. The fix rescaled that invariant for low
volume: "the no-token-run floor is fifteen minutes normally and the week's own
short real run (about eight minutes, 1.2 km) on a low-volume week" (decision log,
2026-11-28). The plan-quality rubric (wave-6, section 7) still states the general
rule as a hard "no running session is under fifteen minutes," and the backtest
`plan-quality.test.ts` carries the low-volume carve-out explicitly. So the 1.2 km
run is a deliberate, tested design decision in tension with the research's
preference, not an oversight.

## 4. Engine audit: how days are chosen and ordered

The audit is against `packages/shared/src/plan/engine.ts` at `987d235` (origin/main
when this pass was written).

### The day set

- `availableDays` (0 = Monday) is the runner's ceiling. Cross-training days are
  removed first (`crossDays`), then `withRestGap` (engine.ts:1103) drops days from
  the middle of the list until the week can keep `7 - minRest` days, where
  `minRest` is two for a beginner and one otherwise. So a runner who offers all
  seven days still gets at least one rest day, and a runner who offers four gets
  their four. Days the runner does not offer are rest days.
- The **long run takes the last (latest) available day**: `longDay = days[days.length - 1]`
  (engine.ts:1643). With Mon/Wed/Fri/Sun, that is Sunday. With Mon/Wed/Fri, it is
  Friday.
- The **recovery day is the day after the long run**, but only when the long run is
  the week's last calendar day and the runner also offers Monday:
  `recoveryDay = hasLongRun && longDay === 6 && days.includes(0) ? 0 : undefined`
  (engine.ts:1829). Otherwise there is no recovery day.
- **Hard days** are drawn from the non-long-run days minus the recovery day
  (`hardPool`), capped by `hardCapacity(n) = floor((n + 2) / 3)` so there are two
  training days between hard sessions. `pickHardDays` (engine.ts:1135) spreads them
  across the pool and avoids the day before the long run when the pool has room;
  when it does not, it keeps the session and stacks it (engine.ts:1132 comment).

### What the engine never does

- It **never inserts a rest day between two runs**. Rest days come only from the
  runner's non-available days and the days `withRestGap` drops. Two consecutive
  available days can become two consecutive runs with no rest between.
- It **never forces a rest day after a hard session**. The day after a quality day
  is whatever the allocation leaves, usually an easy run.
- It **does** keep a hard session off the day after the long run (the recovery day
  is excluded from `hardPool`), and it spaces the hard sessions at least three days
  apart (the plan-quality backtest enforces the three-day gap).

### Reproduced sequences

I generated plans with the same `generatePlan` the app uses (a throwaway test,
deleted after the pass), starting on a Monday so a session's stored day offset
equals its weekday, for the half profile at beginner and intermediate experience.

**Half, beginner, Mon/Wed/Fri/Sun** (the owner's stated availability). Week by week
(vol = target km):

```
wk 1 base     vol= 5.5 | Mon:easy(1.2)  Wed:machine-circuit        Fri:easy(1.2)       Sun:long(3.1)
wk 2 base     vol= 6.3 | Mon:easy(1.4)  Wed:machine-circuit        Fri:easy(1.4)       Sun:long(3.5)
wk 3 base     vol= 7.2 | Mon:easy(1.6)  Wed:machine-circuit        Fri:easy(1.6)       Sun:long(4.0)
wk 4 base     vol= 8.1 | Mon:easy(2.1)  Wed:tempo(1.6)             Fri:strength        Sun:long(4.4)
wk 5 base     vol= 9.3 | Mon:easy(2.6)  Wed:tempo(1.8)             Fri:strength        Sun:long(4.9)
wk 6 base     vol=10.7 | Mon:easy(3.2)  Wed:tempo(2.0)             Fri:strength        Sun:long(5.5)
wk 7 base     vol=12.3 | Mon:easy(3.8)  Wed:tempo(2.3)             Fri:strength        Sun:long(6.2)
wk 8 build    vol=14.1 | Mon:easy(4.8)  Wed:interval(2.7)          Fri:strength        Sun:long(6.6)
... peak ...
wk16 peak     vol=42.2 | Mon:easy(13.8) Wed:interval(7.3)          Fri:strength        Sun:long(21.1)
wk17 taper    vol=29.5 | Mon:easy(10.9) Wed:tempo(5.6)             Fri:strength        Sun:long(13.0)
wk18 taper    vol= 6.4 | Mon:race(21.1) Wed:tempo(3.2)             Fri:rest            Sun:long(3.2)
wk19 recovery vol=12.8 | Mon:easy(3.2)  Wed:easy(3.2)              Fri:easy(3.2)       Sun:easy(3.2)
wk20 recovery vol=19.2 | Mon:easy(4.8)  Wed:easy(4.8)              Fri:easy(4.8)       Sun:easy(4.8)
```

Every week: runs on Mon, Wed (or the strength day), Fri, Sun; rest Tue, Thu, Sat.
The **only** consecutive run days are Sunday's long run and Monday's easy run, and
there are **zero** quality days adjacent to another run. The owner's exact shape (a
quality run next to a short run) does **not** reproduce here.

**Half, beginner, all seven days** (to show when the quality does land next to a
run):

```
wk 4 | Mon:easy(2.1) Tue:tempo(1.6) Wed:strength Thu:rest Fri:rest Sat:strength Sun:long(4.4)
```

Here Monday's easy run and Tuesday's tempo are consecutive, and the tempo is short
(1.6 km) beside it. This is the owner's pattern, and it needs the runner to offer
consecutive days.

**A sweep of every availability with three or more days** shows the same thing:
a quality day sits next to another run whenever the runner offers consecutive days
near the chosen quality day (`[Mon,Tue,Wed]` gives Mon tempo then Tue easy;
`[Fri,Sat,Sun]` gives Fri tempo then Sat easy; `[Mon,Sat,Sun]` gives Sat tempo then
Sun long). With Mon/Wed/Fri/Sun there is no such pair.

**Half, intermediate, all seven days** shows the deliberate stack: in build and
peak the second quality day (Saturday, a race-pace session) lands the day before the
long run, because the pool of non-long days that are not the day before the long run
cannot hold two hard sessions three days apart. This is the Higdon-style stack the
engine documents and wave-6 records as a valid minority practice.

**One side finding, already covered elsewhere.** The same run shows the post-race
week placing a tempo session two days after the race (wk18 above). That is the
post-race recovery question `research/wave-11/race-recovery.md` answers, where the
evidence supports rest on the day after a half or a marathon and easy running only
in the first week back; it is out of scope here and was left as a research-only
finding in wave 11 as well.

### Is the owner's pattern a defect?

No, on three counts:

1. For the stated Mon/Wed/Fri/Sun availability the pattern does not occur at all.
   The only adjacency is the long run followed by its recovery run, which the
   research expects.
2. Where it does occur (consecutive available days), it is a quality run followed by
   an easy run, which the research supports and which is the standard hard-easy
   alternation.
3. The engine's own plan-quality backtest passes: at least one and for beginners two
   rest days, hard days at least three days apart, no hard day the day after the
   long run, and no token run by the corpus's low-volume floor.

The residual question is only the length of the low-volume runs (section 3), and that
is a sizing choice, not a positioning defect.

## 5. Claims (schema)

The claims below follow the `research/README.md` claim schema. Confidence is the
note author's, not the source's.

```json
{
  "workstream": "workout-positioning",
  "subtopic": "rest-day placement, back-to-back runs, and the low-volume 1.2 km run",
  "generated_at": "2026-12-01T00:00:00Z",
  "claims": [
    {
      "topic": "the day after the long run",
      "claim": "The day after a long run should be rest, cross-training for 30 to 60 minutes, or a genuinely easy recovery run of about 20 to 40 minutes; a token sub-15-minute jog is not better evidenced than rest, and for a runner doing low weekly volume rest is usually the better call.",
      "evidence": "Consolidated coaching guidance and the recovery-run reviews: Dupuy et al. 2018 (light activity slightly reduces soreness), Van Hooren and Peake 2018 (cool-downs largely ineffective for next-day performance), Higdon (cross-train the day after long runs), The Running Algorithm and McMillan (recovery days), in research/wave-6/plan-structure.md section 2 and research/wave-6/plan-quality-rubric.md section 7.",
      "confidence": "medium",
      "citation": { "title": "How running training plans are actually structured", "authors": "Stride Guide research (wave-6)", "year": 2026, "venue": "research/wave-6/plan-structure.md", "type": "narrative-review", "doi_or_url": "research/wave-6/plan-structure.md", "retrieved_at": "2026-12-01T00:00:00Z" }
    },
    {
      "topic": "spacing of hard sessions",
      "claim": "Hard sessions should sit two or three easy days apart (Daniels: '2 or 3 E days between Q days'); the exact 48-to-72-hour figure is coaching convention, supported in spirit by the one-to-two-day reduced-load window after muscle-damaging work rather than by a trial.",
      "evidence": "Daniels' 2Q spacing; Cheung, Hume and Maxwell 2003, sports-medicine DOMS review; consolidated in research/wave-6/plan-structure.md section 1.",
      "confidence": "medium",
      "citation": { "title": "Delayed onset muscle soreness: treatment strategies and performance factors", "authors": "Cheung K, Hume P, Maxwell L", "year": 2003, "venue": "Sports Medicine 33(2):145-164", "type": "narrative-review", "doi_or_url": "PMID 12617692", "retrieved_at": "2026-12-01T00:00:00Z" }
    },
    {
      "topic": "long run off the hardest quality day",
      "claim": "The long run should be kept off the hardest quality day as the safe default, because the long run is already the highest single-session load; a quality day on the day before the long run is a real but minority coaching practice (Higdon's Intermediate 1), not the default.",
      "evidence": "research/wave-6/plan-structure.md section 3 (Higdon Intermediate 1; Daniels and most systems keep two or three easy days between quality sessions); research/wave-6/plan-quality-rubric.md section 5.",
      "confidence": "medium",
      "citation": { "title": "How running training plans are actually structured", "authors": "Stride Guide research (wave-6)", "year": 2026, "venue": "research/wave-6/plan-structure.md", "type": "narrative-review", "doi_or_url": "research/wave-6/plan-structure.md", "retrieved_at": "2026-12-01T00:00:00Z" }
    },
    {
      "topic": "back-to-back easy runs and hard-easy alternation",
      "claim": "A hard or quality run followed by an easy run on consecutive days is the standard hard-easy alternation and is supported in principle (easy sessions let autonomic recovery return to baseline); two easy runs back to back are not shown to be harmful.",
      "evidence": "research/wave-1/2a-aerobic-long-runs.json (hard sessions prolong autonomic recovery, easy sessions allow faster return to baseline; Seiler 2010, 80 percent low intensity); research/wave-6/plan-structure.md sections 1 and 4.",
      "confidence": "medium",
      "citation": { "title": "Aerobic and long runs (wave-1, 2a)", "authors": "Stride Guide research (wave-1)", "year": 2026, "venue": "research/wave-1/2a-aerobic-long-runs.json", "type": "narrative-review", "doi_or_url": "research/wave-1/2a-aerobic-long-runs.json", "retrieved_at": "2026-12-01T00:00:00Z" }
    },
    {
      "topic": "run frequency and injury",
      "claim": "The evidence linking run frequency or consecutive-day running to running-related injury is conflicting and of low methodological quality; a rule against consecutive run days would rest on no trial evidence.",
      "evidence": "Systematic reviews of training characteristics and running injury, conflicting results, mean quality score 44.1 percent, recorded in research/wave-1/1a-periodization.json, research/wave-2/7b-beginner-progression.json and research/wave-3/10a-injury-risk-load-redflags.json; GRONORUN (Buist et al. 2008) found no injury difference across progression groups; the clearest signal is a single-session spike (Frandsen et al. 2025), not frequency.",
      "confidence": "high",
      "citation": { "title": "Training characteristics and running-related injury (systematic review)", "authors": "as recorded in wave-1/1a, wave-2/7b, wave-3/10a", "year": 2024, "venue": "systematic reviews", "type": "systematic-review", "doi_or_url": "research/wave-3/10a-injury-risk-load-redflags.json", "retrieved_at": "2026-12-01T00:00:00Z" }
    },
    {
      "topic": "minimum run length",
      "claim": "No source fixes a minimum run length; the research gives a duration band of about 20 to 40 minutes for the day after a long run and treats a sub-fifteen-minute run as a token jog that is not better evidenced than rest.",
      "evidence": "research/wave-6/plan-structure.md section 2; research/wave-6/plan-quality-rubric.md section 7.",
      "confidence": "medium",
      "citation": { "title": "How running training plans are actually structured", "authors": "Stride Guide research (wave-6)", "year": 2026, "venue": "research/wave-6/plan-structure.md", "type": "narrative-review", "doi_or_url": "research/wave-6/plan-structure.md", "retrieved_at": "2026-12-01T00:00:00Z" }
    },
    {
      "topic": "the low-volume 1.2 km run",
      "claim": "The engine's 1.2 km run is a deliberate low-volume floor (MIN_LOW_RUN_KM, volume below 14 km), introduced so a short week opens with short runs instead of one swelling run, rather than satisfying the wave-6 no-token-run guidance; it is a documented design decision in tension with the research's preference for rest or a real recovery run after the long run.",
      "evidence": "Decision log 2026-11-28 ('A low-volume week is shaped for its volume...'), research/wave-10/novice-starting-volume.md addendum (the low-volume floor is about 1.2 km), the MIN_LOW_RUN_KM and minRealRunKm constants in packages/shared/src/plan/engine.ts, and the low-volume carve-out in packages/shared/src/plan/plan-quality.test.ts.",
      "confidence": "high",
      "citation": { "title": "A low-volume week is shaped for its volume (decision log)", "authors": "Stride Guide", "year": 2026, "venue": "docs/decisions.md", "type": "coaching", "doi_or_url": "docs/decisions.md", "retrieved_at": "2026-12-01T00:00:00Z" }
    },
    {
      "topic": "engine day placement",
      "claim": "For a Mon/Wed/Fri/Sun half-marathon beginner plan the engine places the long run on Sunday, hard sessions mid-week three days apart, and the only consecutive run days are the Sunday long run and its Monday recovery run; a quality day lands next to another run only when the runner offers consecutive days, and the plan never places a run on a day the runner did not offer.",
      "evidence": "Reproduced with generatePlan at 987d235 (throwaway test, half-marathon profile, beginner and intermediate, every availability of three or more days); the day set, longDay and recoveryDay logic in packages/shared/src/plan/engine.ts lines 1521 to 1935.",
      "confidence": "high",
      "citation": { "title": "Plan engine audit (this note, section 4)", "authors": "Stride Guide research (wave-13)", "year": 2026, "venue": "research/wave-13/workout-positioning.md", "type": "observational", "doi_or_url": "research/wave-13/workout-positioning.md", "retrieved_at": "2026-12-01T00:00:00Z" }
    }
  ],
  "summary_tier_a": "Rest-day placement is coaching convention more than measured evidence: one or two true rest days a week, the long run as the week's anchor, hard sessions two or three easy days apart, and rest, easy running or a real recovery run the day after the long run. A hard run followed by an easy run on consecutive days is the intended pattern, and two easy runs back to back are not shown to be harmful; the trial evidence linking frequency or consecutive days to injury is weak and conflicting. No source fixes a minimum run length, but a run under about fifteen minutes is not better evidenced than rest, and low-volume runners usually do better with rest. The engine's 1.2 km run is its deliberate low-volume floor, a documented choice in tension with that guidance. The engine's positioning matches the researched shape and needs no change.",
  "unverified": [
    "That two easy runs back to back (or a hard run followed by an easy run) raise injury risk: not found; the frequency-injury evidence is conflicting and low quality.",
    "That a 1.2 to 2 km run on a low-volume week is better or worse than rest for a beginner: not tested; the corpus gives the duration band only.",
    "A specific maximum or minimum gap between runs: no source states one (also recorded in wave 12)."
  ],
  "notes": "Follows research/wave-12/run-cadence-and-inputs.md (the long-gap question). Cross-references research/wave-6/plan-structure.md sections 1 to 3 and 7, research/wave-6/plan-quality-rubric.md sections 5 to 7, research/wave-10/novice-starting-volume.md (addendum), research/wave-11/race-recovery.md (day after a race), and docs/decisions.md (2026-11-28). Engine audit against packages/shared/src/plan/engine.ts at 987d235."
}
```

## 6. Why no engine change is made

The brief asks for a small engine change only where the evidence supports it and to
say plainly when it does not. It does not here.

- **Positioning matches the research.** The engine anchors the long run, keeps one
  to two rest days (more for beginners), spaces hard sessions at least two easy days
  apart off the recovery day, and keeps the day after the long run off hard work.
  The plan-quality backtest enforces all of it and passes.
- **Back-to-back runs are not a defect.** A quality run followed by an easy run is
  the intended hard-easy alternation, and no evidence supports forcing a rest day
  between runs. Adding such a rule would be an invented rule of the kind wave-6
  exists to retire.
- **The one real tension is a settled, constrained design choice.** The research
  would rather see rest or a real recovery run the day after the long run at low
  volume, and the engine instead prescribes a short run (the 1.2 km floor). That is
  the decision log of 2026-11-28, and the low-volume week's arithmetic constrains it:
  at that volume, making the recovery run real (about 3.5 km) would require shrinking
  the long run or the quality session, which is the tradeoff the decision deliberately
  avoided. Reopening it is a design call, not a bug fix.

**The one candidate change, left as a design call.** Drop the recovery run to rest
when a low-volume week can only afford a token there, letting the other easy runs
carry the volume. It would align the day after the long run with the research. It
also changes the beginner's opening shape (from two short runs to one, or a shorter
long run), which the wave-10 decision and its tests currently pin. Because the
evidence is a preference (rest over a token) rather than a trial result, and the
existing behaviour is deliberate and documented, this pass does not force it.

## 7. Unverified, or left out

- That two easy runs back to back raise injury risk: not found, left out.
- That a low-volume 1.2 to 2 km run is worse than rest for a beginner: not tested in
  the corpus, left out.
- A specific minimum run length in distance: left out; the research is duration-based.
- Whether a maximum gap between runs should be enforced: no source states one (wave
  12 reached the same conclusion).

## Sources

Corpus notes read in full for this pass:

- research/wave-6/plan-structure.md (sections 1, 2, 3, 4, 7: weekly structure, the
  day after a long run, long-run placement, the 1.2-mile example, rest days)
- research/wave-6/plan-quality-rubric.md (sections 5, 6, 7: hard-session spacing,
  rest days, no token runs)
- research/wave-10/novice-starting-volume.md (the novice start and its addendum, the
  low-volume floor)
- research/wave-11/race-recovery.md (the day after a race, rest versus an easy jog)
- research/wave-12/run-cadence-and-inputs.md (the long-gap question, the stale-plan
  caveat)
- research/wave-1/2a-aerobic-long-runs.json (hard versus easy recovery)
- research/wave-1/1a-periodization.json, research/wave-2/7b-beginner-progression.json,
  research/wave-3/10a-injury-risk-load-redflags.json (frequency and injury)
- docs/decisions.md (2026-11-28, the low-volume week shape)

Primary sources cited above and in those notes: Cheung, Hume and Maxwell 2003
(Sports Medicine, PMID 12617692); Dupuy et al. 2018 (Frontiers in Physiology);
Van Hooren and Peake 2018 (Sports Medicine); Seiler 2010 (IJSPP, PMID 20861519);
Frandsen et al. 2025 (Br J Sports Med, 10.1136/bjsports-2024-109380); Buist et al.
2008 (Am J Sports Med, 10.1177/0363546507307505); Bertelsen et al. 2018
(Int J Sports Phys Ther, 10.26603/ijspt20180943). Daniels, Pfitzinger and Douglas,
Higdon and McMillan as coaching sources recorded in wave-6.
