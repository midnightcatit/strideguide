# Wave 11: a defensible long-run and weekly-volume ramp

Research-only note. No code or architecture decisions beyond the shape it backs.
It answers one question the owner raised: what is a defensible way to ramp the
long run and the weekly volume across a plan, given the weak support for the ten
percent rule, the single-session spike finding, and the wish for a smarter ramp
that accounts for the runway to the race, how far below par the runner is, how
far along the plan they are, and their own history.

## Question

Should the weekly and long-run ramp be a fixed percentage, a percentage that
decays as volume rises, an absolute increment ceiling, or the hard bound from the
recent-longest-run spike? What does the evidence actually support, and which part
is coaching convention or a chosen encoding?

## The headline

- The ten percent rule has weak support. A randomized trial of a plan built on it
  found no reduction in injury, and no cohort shows that ten percent is a special
  safe rate.
- The best prospective evidence is two signals: keep the two-week rise well under
  thirty percent (Nielsen 2014), and avoid a sustained twenty to sixty percent
  weekly jump early in a plan (Damsted 2019).
- The firmest single number in the whole question is not a weekly rate at all. It
  is the single-session spike: a run more than ten percent longer than the longest
  run in the past thirty days was associated with more overuse injury, and the rate
  rose with the size of the spike (Frandsen 2025).
- A ramp that decays as volume rises, a runway term, a below-par catch-up and a
  history term are all sensible, and all are chosen encodings rather than trial
  results. The only parts with prospective support are the two-week ceiling and,
  indirectly, the single-session bound.

## What the corpus already holds

- **Wave 1, 1a.** The ten percent rule has weak direct support. In a one-year
  cohort of 874 novice runners, injury rates did not differ across progression
  groups under ten percent, ten to thirty percent, and over thirty percent,
  though the over thirty percent group trended toward more distance-related
  injuries (Nielsen 2014). A fixed deload cadence is not directly tested.
- **Wave 1, 4b.** A single session more than thirty percent above the longest run
  in the prior thirty days was associated with more overuse injury, and the
  acute:chronic workload ratio should not be a hard threshold. (This pass corrects
  the wave-1 figure: the published threshold is a spike of more than ten percent,
  not thirty, see below.)
- **Wave 2, 6a.** In a randomized trial, progressing volume and progressing
  intensity carried a similar injury risk (Run Clever, Ramskov et al. 2018), so no
  single progression variable is the culprit.
- **Wave 6, plan-structure sections 5 and 6, and the plan-quality rubric.** The
  weekly progression ceiling is the one part with prospective evidence; the ten
  percent target is convention; the long run should be a falling share of the week
  as volume rises; and the taper (a forty-one to sixty percent volume cut over
  about two weeks, intensity kept) is the best-evidenced part of plan structure.

So the corpus holds the caps. What it does not hold is a positive shape for the
ramp itself: how much to add at low volume versus high, how the runway and the
runner's own base should change it, and where the absolute ceiling sits.

## What the evidence supports

### The ten percent rule is coaching convention

- **A plan built on it did not prevent injury.** GRONORUN randomized 532 novice
  runners to a standard eight week program or a graded thirteen week program
  built on the ten percent rule. Injury incidence was 20.8 percent in the graded
  group and 20.3 percent in the standard group, no significant difference (Buist
  et al. 2008). The graded ramp did not prevent injury.
- **No threshold at ten percent.** Across progressing under ten percent, ten to
  thirty percent, and over thirty percent over two weeks, injury rates did not
  differ significantly (Nielsen et al. 2014).
- **Ten versus twenty-four percent made no difference.** A systematic review of
  the training-load-change evidence found no difference in injury between a ten
  percent and a twenty-four percent average weekly increase (HR 0.8, 95 percent
  CI 0.6 to 1.3), and concluded that very limited evidence exists for any
  association between a sudden load change and injury (Damsted et al. 2018).

So ten percent is a convention, not a measured rate, and a plan should not be
judged on hitting it.

### What the prospective evidence does support

- **Keep the two-week rise under about thirty percent.** The only section of the
  874-runner cohort with a meaningful signal was the over thirty percent group,
  which had more distance-related injuries (hazard ratio 1.59, 95 percent CI 0.96
  to 2.66, P = 0.07) than the under ten percent group. The authors advise
  progressing by less than thirty percent per week over a two-week window
  (Nielsen et al. 2014). The two-week window matters because a deload week steps
  volume down on purpose.
- **Avoid a sustained twenty to sixty percent weekly jump early in a plan.** In
  261 runners preparing for a half marathon, those who increased weekly distance
  by twenty to sixty percent were more likely to be injured at twenty-one days
  than those who increased by less than twenty percent (risk difference 22.6
  percent, 95 percent CI 0.9 to 44.3, P = 0.041); the difference was gone at
  fifty-six and ninety-eight days (Damsted et al. 2019). The signal is early and
  fades, which is why a ramp should be gentlest at the start and can be steeper
  later.
- **A single-session spike is the firmest bound.** In 5,205 runners over eighteen
  months, a single run longer than the longest run in the past thirty days raised
  overuse injury: a small spike (a ten to thirty percent increase) by a hazard
  rate ratio of 1.64, a moderate spike (thirty to one hundred percent) by 1.52,
  and a large spike (over one hundred percent) by 2.28, and the risk rose with the
  size of the spike. The week-to-week ratio showed no relationship, and the
  acute:chronic workload ratio showed a negative dose-response (Frandsen et al.
  2025).

That last finding is the important one for this question, and it changes the
wave-1 wording. The published threshold for a single session is a spike of more
than **ten** percent above the longest run in the past thirty days, not thirty
percent. A long run that never exceeds the longest recent run by more than about
ten percent is the cleanest single rule in the whole ramp.

### The hard bound, stated plainly

The single-session rule turns into a hard bound on the long-run ramp: a new long
run should not exceed the longest run of the past thirty days by more than about
ten percent (Frandsen et al. 2025). Because a weekly long run sits about a month
apart, a flat ten percent week-over-week long-run ramp keeps the long run right at
that bound, which is a useful coincidence: a ten percent long-run ramp is
approximately the ceiling the spike finding implies, even though the same ten
percent has no support as a weekly-volume rate. Higher long-run jumps inside a
month, or a long run added after a break, are the exposure the study flags.

### The acute:chronic workload ratio is not the rule to use

The ACWR has been proposed as the load-management metric, but it has major
methodological problems (mathematical coupling, arbitrary windows, discretization
and schedule confounding), and a simulation showed an ACWR-to-injury association
can appear when there is none (Impellizzeri et al. 2020). In the running data it
did not behave as a predictor: the 5,205-runner cohort found a negative
dose-response for the ACWR and no relationship for the week-to-week ratio
(Frandsen et al. 2025). The ramp should not be built on the ACWR. This is the
wave-1, 4b conclusion, and this pass does not change it.

### The long-run share and the taper are the other caps

- The long run should fall as a share of the week as volume rises: roughly
  thirty-five to fifty percent at low beginner volume, about twenty-five to thirty
  percent at moderate to high volume, with a hard ceiling near fifty percent
  (wave-6, section 5). This bounds the long run from above, so the long-run ramp
  and the weekly ramp are linked.
- The taper is the best-evidenced part of any plan: a volume cut of forty-one to
  sixty percent over about two weeks, with intensity and frequency kept (Bosquet
  et al. 2007; Wang et al. 2023). It is not a ramp, but it sets the peak the ramp
  builds toward.

## What is coaching convention, not evidence

- The ten percent weekly figure, and its use as a target.
- The stepback cadence (reduce volume every third or fourth week). Higdon runs a
  stepback "every third week" to "gather strength" (Higdon, Novice 1 Marathon),
  and Pfitzinger uses planned recovery weeks, but no trial compares a stepback
  cadence with a steady ramp (wave-6, section 6).
- A specific peak long-run distance (about thirty-two to thirty-five km for the
  marathon) and a specific base each plan assumes. These are practice, not
  findings (wave-2, 5a).
- The idea of "patient progressive overload", that the musculoskeletal system
  adapts more slowly than the cardiovascular system, which is why runners get hurt
  while feeling fit (McMillan, cited in wave-6, section 6). It is a good
  rationale, and it is not a trial result.

## A principled ramp shape, and what each part rests on

The owner wants a ramp that accounts for the runway to the race, how far below par
the runner is, how far along the plan they are, and their own history. Here is a
shape that keeps the evidence on the hard edges and is explicit about the
judgement calls.

1. **The long run obeys the single-session bound (evidence).** No long run exceeds
   the longest run in the prior thirty days by more than about ten percent
   (Frandsen et al. 2025). This is the one number to hold hard. It also sets a
   natural weekly long-run step of about ten percent when the long run is the
   month's longest.
2. **The weekly volume keeps the two-week rise well under thirty percent
   (evidence).** This is the hard weekly ceiling (Nielsen et al. 2014). Aim near
   ten percent as a soft target, but judge the plan on the ceiling, not on the ten.
3. **A percentage that decays as volume rises (chosen encoding).** A fixed ten
   percent is a bigger absolute step at high volume than at low volume, and the
   single-session bound bites harder there. So the allowed weekly rise can start
   larger at low volume (there is more headroom and the absolute step is small)
   and fall as volume rises. At low beginner volume a ramp can lean on a high
   share of a small number; at ninety km a week a ten percent rise is nine km, so
   the ramp should slow. No trial tests a decaying curve, so the exact shape is
   chosen, but the direction follows from the absolute size of the step and the
   spike bound.
4. **An absolute increment ceiling (closely related to the spike bound, chosen
   for the weekly total).** Cap the weekly rise in absolute distance as well as in
   percent, so a high-volume week cannot jump by a large number even if ten
   percent of it looks modest. The absolute long-run cap is the ten percent
   single-session bound; the absolute weekly cap is a chosen companion so the two
   ramps agree.
5. **Runway to the race (chosen encoding).** A longer runway ramps more gently and
   a shorter one faster, always inside the ceilings. This is a planning choice: it
   keeps the same endpoints (the runner's base and the goal's peak long run) and
   spends the available weeks on the gentlest path that still reaches them. No
   trial varies the runway, so the term is chosen.
6. **How far below par the runner is (chosen encoding, partly bounded by
   evidence).** If the runner's honest recent volume is below what the goal's
   long run needs, a catch-up ramp is reasonable, but it is still bounded by the
   ten percent single-session rule and the thirty percent two-week ceiling. This
   is the one place where the evidence has a say: the catch-up cannot be a spike.
7. **How far along the plan they are (evidence plus encoding).** The gentlest
   stretch belongs early, where the half-marathon cohort showed the injury signal
   at twenty-one days (Damsted et al. 2019), and the ramp can be firmer later, into
   the build and peak, while the taper then cuts.
8. **Their own history (evidence at the cohort level, encoding for the individual).**
   The runner's recent longest run and recent weekly volume are the honest
   starting points, and the cohort data show that a higher weekly volume and
   longer endurance runs associate with a faster finish without a higher injury
   risk (Fokkema et al. 2020). That is a cohort association, not a personal
   prescription, so it sets the anchor, not the step.

## What part of this is a chosen encoding, not a trial result

- The decay of the percentage with volume, and its exact curve.
- The absolute weekly increment ceiling.
- The runway term, the below-par catch-up and the "further along, firmer ramp"
  term.
- The soft ten percent target. The hard edges are the thirty percent two-week
  ceiling (Nielsen 2014) and the ten percent single-session bound (Frandsen 2025);
  everything between them is chosen.

One honest caution on the whole exercise: the trial evidence is thin and
observational. No randomized trial shows that a particular ramp improves
outcomes. GRONORUN tested a ten percent graded plan and found no benefit (Buist
et al. 2008). Run Clever found that a plan progressing volume and a plan
progressing intensity injured a similar proportion of runners (Ramskov et al.
2018). So the ramp is a risk-avoidance shape built on two cohort findings, not a
performance intervention.

## Unverified, or left out

- The exact origin of the ten percent rule and any primary source establishing ten
  percent as a safe rate: not found. It is coaching lore.
- Any trial showing that a decaying percentage ramp or an absolute step ceiling
  reduces injury: not found; these are reasoned encodings.
- Whether a fixed stepback cadence beats a steady ramp: not tested. Treat the
  cadence as convention (wave-1, 1a; wave-6, section 6).
- A causal link between a specific ramp and a specific finish time: not found; the
  Fokkema 2020 associations are observational and cannot rule out reverse
  causation.

## Sources

Retrieved 2026-11-29; each was read before citing.

1. Nielsen RØ, Parner ET, Nohr EA, Sørensen H, Lind M, Rasmussen S. Excessive
   progression in weekly running distance and risk of running-related injuries:
   an association which varies according to type of injury. J Orthop Sports Phys
   Ther. 2014;44(10):739-747. doi:10.2519/jospt.2014.5164 (Europe PMC PMID
   25155475).
2. Damsted C, Glad S, Nielsen RO, Sørensen H, Malisoux L. Is There Evidence for
   an Association Between Changes in Training Load and Running-Related Injuries?
   A Systematic Review. Int J Sports Phys Ther. 2018;13(6):931-942.
   doi:10.26603/ijspt20180931 (Europe PMC PMID 30534459).
3. Damsted C, Parner ET, Sørensen H, Malisoux L, Hulme A, Nielsen RØ. The
   Association Between Changes in Weekly Running Distance and Running-Related
   Injury: Preparing for a Half Marathon. J Orthop Sports Phys Ther.
   2019;49(4):230-238. doi:10.2519/jospt.2019.8541 (Europe PMC PMID 30526231).
4. Frandsen JSB, Hulme A, Parner ET, Møller M, Lindman I, Abrahamson J, Sjørup
   Simonsen N, Sandell Jacobsen J, Ramskov D, Skejø S, Malisoux L, Bertelsen ML,
   Nielsen RO. How much running is too much? Identifying high-risk running
   sessions in a 5200-person cohort study. Br J Sports Med. 2025;59(17):1203-1210.
   doi:10.1136/bjsports-2024-109380 (Europe PMC PMID 40623829).
5. Buist I, Bredeweg SW, van Mechelen W, Lemmink KAPM, Pepping GJ, Diercks RL. No
   effect of a graded training program on the number of running-related injuries
   in novice runners: a randomized controlled trial. Am J Sports Med.
   2008;36(1):33-39. doi:10.1177/0363546507307505 (Europe PMC PMID 17940147).
6. Fokkema T, van Damme AADN, Fornerod MWJ, de Vos RJ, Bierma-Zeinstra SMA, van
   Middelkoop M. Training for a (half-)marathon: Training volume and longest
   endurance run related to performance and running injuries. Scand J Med Sci
   Sports. 2020;30(9):1692-1704. doi:10.1111/sms.13725 (Europe PMC PMID 32421886).
7. Impellizzeri FM, McCall A, Ward P, Bornn L, Coutts AJ. Training Load and Its
   Role in Injury Prevention, Part 2: Conceptual and Methodologic Pitfalls. J Athl
   Train. 2020;55(9):893-901. doi:10.4085/1062-6050-501-19 (Europe PMC PMID
   32991699).
8. Bosquet L, Montpetit J, Arvisais D, Mujika I. Effects of tapering on
   performance: a meta-analysis. Med Sci Sports Exerc. 2007;39(8):1358-1365.
   doi:10.1249/mss.0b013e31806010e0 (Europe PMC PMID 17762369).
9. Wang Z, Wang YT, Gao W, Zhong Y. Effects of tapering on performance in
   endurance athletes: a systematic review and meta-analysis. PLoS One.
   2023;18(5):e0282838. doi:10.1371/journal.pone.0282838 (Europe PMC PMID
   37163550).
10. Ramskov D, Rasmussen S, Sørensen H, Parner ET, Lind M, Nielsen RO. Run Clever
    - No difference in risk of injury when comparing progression in running volume
    and running intensity in recreational runners: A randomised trial. BMJ Open
    Sport Exerc Med. 2018;4(1):e000333. doi:10.1136/bmjsem-2017-000333 (Europe
    PMC PMID 29527322).
11. Higdon H. Marathon Training Novice 1. halhigdon.com,
    https://www.halhigdon.com/training-programs/marathon-training/novice-1-marathon/
    (coaching convention; the "every third week is a stepback week" rule and the
    roughly half the week in the long run share).
12. Corpus: research/wave-1/1a-periodization.json, research/wave-1/4b-load-management.json,
    research/wave-2/6a-10k-half-specifics.json, research/wave-2/5a-marathon-pacing-taper.json,
    research/wave-6/plan-structure.md (sections 5 and 6), research/wave-6/plan-quality-rubric.md
    (items 1 and 2), research/wave-9/within-phase-progression.md,
    research/wave-10/novice-starting-volume.md.
