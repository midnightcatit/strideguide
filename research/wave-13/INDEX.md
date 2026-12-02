# Wave 13: runner strength dose, injury cushioning and body composition (2026-12-02)

Research pass answering the owner's two questions about the strength programming and
backing the engine change that followed it. Written in the same claim schema as the
earlier waves. Source files that carry the same citations and remain authoritative for
the catalog entries: wave-1/3a and 3b (strength programming), wave-5/13a to 13e (strength
catalogs), wave-7/17a (session structure), wave-9 (within-phase rep progression).

## Claim files (JSON, same schema as waves 1 to 12)

| File | Area | Claims | Headline |
| --- | --- | --- | --- |
| 18a-runner-strength-dose.json | Strength: dose for runners | 12 | Two to three sessions a week at two to three sets; economy responds to heavy loads at or above about 80 percent of one rep max and does not respond to light submaximal work, so the old base band of 10 to 12 reps was too light |
| 18b-muscle-injury-composition.json | Strength: interference, injury, body composition | 19 | Runner strength adds no mass and does not change body composition; injury cushioning rests on eccentric hamstring, hip and core, hip abduction and calf and Achilles work; ripped and running are separate goals |

## The four answers

1. **Sets and reps.** Two to three sessions a week, two to three sets per exercise, and
   loads at or above about 80 percent of one rep max. Two sets beat one and gains plateau
   past about two to three sets (ACSM 2026). Heavy loads improve running economy while
   light submaximal and isometric work does not (Llanos-Lagos 2024), and near-maximal
   loads at four to six reps gave the clearest gains (Eihara 2022; Storen 2008). So yes,
   6 to 8 reps at a higher load is better supported for running economy than 8 to 12 at a
   lighter load, and 2 sets is not too few for a beginner but is the floor, not the target.
2. **Hypertrophy versus strength.** Concurrent running largely preserves maximal strength
   and muscle size but blunts explosive strength, mainly when the two share a session
   (Schumann 2022). Running blunts hypertrophy more than cycling and the effect grows with
   running volume (Wilson 2012). For a runner, strength stops paying past about three sets
   and two to three sessions a week; a muscle-building dose of ten or more weekly sets per
   muscle competes with running for recovery. The strength change does not add mass
   (Blagrove 2018), which is the point for a runner.
3. **Injury cushioning.** The evidence sits on specific moves: eccentric hamstring work
   (Nordic curls) roughly halves hamstring strains (van Dyk 2019), a hip and core program
   cut overuse injuries in novice runners while an ankle and foot program did not (Run RCT,
   Leppanen 2024), hip abductor strength tracks with lower knee and ITB injury (Mucha 2017),
   and calf and Achilles loading builds the tendon that takes every step (Bohm 2021). Balance
   training cuts ankle sprains by about a third (de Vasconcelos 2018). The whole-program runner
   claim stays measured: pooled prevention programs did not reduce injury overall, only
   supervised multicomponent ones did (Wu 2024).
4. **Body composition.** Getting ripped or lean is driven by energy balance and protein,
   not by lifting. Runner strength adds no mass and does not change body composition
   (Blagrove 2018); fat loss needs an energy deficit (Longland 2016) and muscle needs about
   1.6 g/kg/day protein (Morton 2018). A muscle goal needs a hypertrophy dose and often an
   energy deficit, both of which trade against running economy and recovery, so ripped and
   running are separate goals.

## What this changed in the engine

- `REP_BANDS` moved heavier: base 8 to 10, build 6 to 8, peak 4 to 6. The old base 10 to 12
  and build 8 to 10 sat in the light to moderate range where the economy evidence is null.
- `strengthSetCount` caps at two to three sets (the ACSM plateau) instead of up to five.
- The posterior-chain pattern (hip abduction and adduction, plus the band and bodyweight
  hip abductor moves) now fills each sequence's long-session lower slot, so a full session
  carries hip abductor work that was in the catalog but unreachable before.

The separate ripped or muscular goal is not folded into the runner strength plan. It is
recommended as its own goal (see `docs/decisions.md`), because the runner plan does not
model the nutrition and volume that body composition actually turns on.

## Provenance

All citations claim a resolvable DOI or URL and reuse the verified sources already in the
corpus, principally wave-5/13a to 13e, wave-1/3a and 3b, and wave-3/9a. Points that could
not be substantiated sit in each file's `unverified` array and are not published as fact.
