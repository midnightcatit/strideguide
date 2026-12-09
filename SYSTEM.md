# SYSTEM.md

This is the system as it is now. Read it before changing the engine, the schema, the AI or the
writing rules. It describes what exists today, not what we intend; intentions and the full build
history live in [PLAN.md](./PLAN.md), the settled decisions and their why in
[docs/decisions.md](./docs/decisions.md), and how to work (commands, workflow, review, delegation)
in [AGENTS.md](./AGENTS.md).

## Packages and the pipeline

Three packages in one pnpm workspace:

- `packages/shared` is the pure domain: types, goal profiles, the Drizzle schema, design tokens,
  VDOT and pace maths, and the plan engine. It is I/O-free and imports nothing at runtime beyond
  `drizzle-orm`, so decision logic is cheap to test. Browser code reaches it through subpaths such
  as `@strideguide/shared/plan` and `@strideguide/shared/units`; `apps/web` never imports `drizzle`.
- `apps/api` is a Hono Worker on Cloudflare, with D1 through Drizzle. Routes stay thin; logic lives
  in `src/lib`.
- `apps/web` is a SvelteKit PWA. Presentation only.

A plan flows through these stages:

1. **Onboarding** (web to API) collects the goal profile, target date, baseline (recent race time,
   weekly volume, experience, age), the weekly template (a role per weekday, with a strength focus),
   equipment and sport. `POST /api/plans/generate` stores a goal, a plan, its weeks and
   sessions.
2. **Generation** (`packages/shared/src/plan/engine.ts`) is deterministic. It picks the phase arc
   (base, build, peak, taper, post-race recovery), builds the weekly volume and long-run curve,
   derives training paces from VDOT, and lays out running, strength and mobility sessions. The
   runner can declare the week's shape: a role per weekday (long, run, strength, rest, cross-train)
   in `baseline.weekTemplate`, with `baseline.strengthFocus` choosing running-focused or full-body
   strength. When a template is present the engine honours it: the long run lands on the chosen day
   and holds there (it walks across the run days only when `baseline.moveLongRun` is set), quality is
   chosen among the declared run days, strength lands on the declared strength days and keeps the
   marked count through base, build and peak, and rest stays rest. The minimum-rest and spacing rules
   become validation: the engine keeps the runner's shape and adds one plain note when it puts hard
   work where the research flags (a hard day next to the long run, two hard days back to back, runs
   on consecutive days, or no rest day). Without a template the older behaviour holds: the long run
   is the week's anchor and walks one calendar day at a time across the runner's offered days,
   seeded so the plan replays, so the anchor does not land on the same weekday every week and the
   quality, easy and strength days move with it. Consecutive long runs stay six, seven or eight days
   apart, and where the runner offers no calendar-adjacent day the anchor holds. The walking anchor
   is a deliberate exception to the corpus, which anchors the long run to the weekend
   (docs/decisions.md, 2026-12-02). It computes every distance, pace, duration and count. A strength
   session is full-body with a lean over a fixed lower-body spine (a squat pattern, a hip hinge, knee
   flexion, calf work), with the posterior-chain pattern (hip abduction and adduction) filling the
   long-session lower slot. A declared week can pin or assign each strength day's focus (legs, upper
   body, back, push, pull, core), so the card reads "Leg day" or "Upper body lift"; the
   running-focused aim stays on the parts that carry the running and the full-body aim rotates a
   spread of body-part days. It runs two to three sets of heavy reps, the band the running-economy
   evidence supports (base 8 to 10, build 6 to 8, peak 4 to 6, research/wave-14/18a). Each set takes
   its rest from a band by
   phase and level, written into the sequence as an explicit rest card after every set. A
   plyometric set always takes at least 90 seconds, above the band. The
   card after a move's final set is the pause before the next move, and the final set of the final
   move runs into the cool-down, which takes no rest card. The only session that does not carry the
   lower-body spine is the recovery strength in the run-free window after a race: it leads on the
   upper body and core, keeps the effort easy, and drops the spine on purpose because those days are
   recovery, not training (research/wave-11/race-recovery.md). The session length
   is the sum of its parts, work plus rest. Mobility picks the focus from the runner's answers (a
   named niggle counts most, then terrain, then the sports they do), anchors it on a fixed first
   hold and a second hold that rotates within the focus, and adds one roaming stretch that cycles
   the whole mobility library. When the runner has selected stretch parts, the anchor instead
    rotates across those parts so each anchors its own session across the week, and a session grows
    with the set ramp and the parts it covers, so the rest day carries the longer form while a
    post-run day stays short and a week with few sessions spreads the selection across longer
    sessions; the focus path above is the fallback when nothing is selected. Each
   hold runs a set count that ramps with the plan phase (one set in base, two in build, three at
   the peak), capped so no target passes the weekly plateau and no session passes fifteen minutes.
   Each hold is one step in the workout, with its length in `durationSec` and its rounds in `sets`,
   so the dose calculation and the player's playback both multiply the length by the sets. The run
   warm-up and cool-down drills rotate from the same plan seed, so the same plan inputs rebuild the
   same plan. The run sessions carry variety by phase rather than repeating one shape
   (research/wave-15, section 7.1). The quality slot keeps the frequency the plan already used and
   only changes which family fills it: the base introduces hills (on hilly ground) and tempo, the
   build runs tempo in reps and threshold intervals with an occasional fartlek, the peak sharpens
   with race pace and short reps, and the taper keeps one short, sharp session. A race goal holds a
   single 5K time trial, on its first peak week. Terrain is respected: a hilly plan leans to hills
   and a flat one never invents them. The long run takes a character rather than always being plain
   easy: unstructured, a progression through the back half, or goal-pace blocks inside an easy run.
   One or two easy runs a week carry a strides set, four to six reps of fifteen to twenty seconds.
   Each of these is a real structural change, not a label. A run session's name is derived from its
   own recorded structure at render, not stored (research/wave-15, section 7.2): `runSessionTitle`
   in `packages/shared/src/plan/variety.ts` reads the facts the engine recorded on the prescription's
   `variety` (family, character, terrain, phase, rep count or distance), and the family word is
   always present, so a name is never a bare number ("Hilly progressive long run", "Tempo 1200",
   "Cruise intervals 4 x 6 min"). The interface prefers this derived name and falls back to the
   stored title, so a name cannot go stale.
3. **The AI shaping pass** never generates the plan. It reads the engine's plan and chooses within a
   closed set of typed intents: a quality kind and a volume, strength and mobility intent of `ease`,
   `hold` or `build`, plus a short emphasis line. An answer outside the set is dropped. The engine
   applies what survives inside its own bounds (`apps/api/src/lib/plan-shape.ts`,
   `apps/api/src/lib/plan-change.ts`).
4. **The load model** (`packages/shared/src/plan/load.ts`) reads a plan and the runner's logs, builds
   fitness, fatigue and form curves, and can only ease or hold a future week. It runs in `shadow` by
   default (records, changes nothing); `advisory` and `apply` are opt-in per user. It never builds
   and never writes a number.
5. **Adapt** (`adaptPlan`, `POST /api/plans/adapt`) rebuilds only the weeks that have not started,
   seeded with real recent volume and feedback, folding together the AI shapes and the load read.
   Adding a goal or a machine is data, not new code.
6. **The UI** (SvelteKit) renders Today, Week, Coach and Progress from the stored plan, converting
   units at the edge.

Admin (`apps/api/src/routes/admin.ts`) reads metadata only, and can show the load model's shadow
records.

## Boundaries everyone must hold

- **Units are presentation and the engine is unit-free.** The engine computes in km and seconds per
  km; km/mi conversion and pace display happen at the edge from user settings. A stored prescription
  is metric.
- **The engine computes every number.** A model never writes a distance, a pace or a count. The AI
  chooses typed intents only, and an out-of-set answer is dropped.
- **The load model may ease or hold and never build.** No path may raise a week above the engine's
  own curve.
- **The roughly ten percent weekly ceiling holds, unless a catch-up is owed.** On the gentle ramp no
  positive step exceeds it and the two-week progression ceiling is about thirty percent. A runner well
  below what a race goal needs, on a runway too short to reach it gently, gets the evidence-bounded
  catch-up ceiling instead (about twenty percent a week, squared over two weeks).
- **A week's prescribed total must not exceed the week's own target.**
- **No ACWR threshold.** Load is read as a trend; there is no ratio to cross.
- **No medical diagnosis.** A health risk is redirected, never diagnosed (`coach-safety`).
- **The coach is scoped and grounded.** A coach answer must be a running or training question
  answered from the runner's own plan and data. The scope is stated in the API. A hard, keyless
  pattern guard (`isDangerous`, `apps/api/src/lib/coach-safety.ts`) runs before any model call and
  refuses a request for something dangerous or illegal (weapons and explosives, violence, self-harm,
  clear illegal acts) outright, so that class is turned away by rule, not by the model's choice. For
  softer cases, a typed read (`classifyScope`, Jev, `apps/api/src/lib/coach.ts`) turns an off-topic
  question away with a plain decline before the model is called, and only a confident read declines,
  so an unsure read answers as usual. The decline leads with the boundary in plain words: the coach
  answers questions about the runner's training, their plan and sessions, their logs and how they are
  responding to training, and this app. Every answer is grounded in facts the app already holds: the
  plan and its phases, the runner's logs and imported activities, a short trend read, and the
  knowledge-base summaries. The sources it used are returned with the answer and shown to the runner,
  the prompt forbids any figure the facts did not carry, and it carries `WRITING_RULES`, with the
  reply run through `sanitizeText`.
- **Prefer data over code.** A new goal or machine is data, not new logic. User preferences (units,
  week start) live in the `settings.prefs` JSON, not in new columns or branches.
- **Writing is a boundary too.** Every user-facing string follows the human-writing rules (no em
  dashes, no AI tells, mono for data), including any prompt that produces visible text. See
  [AGENTS.md](./AGENTS.md) and the `human-writing` skill. Every prose model path carries
  `WRITING_RULES` in the prompt it sends and runs the reply through `sanitizeText` before it is
  stored or shown; the guard in `packages/shared/src/writing-guard.test.ts` finds the prose call
  sites and fails when one is missing them. Every generation prompt is built to the shared prompt
  standard (`packages/shared/src/prompt.ts`, [docs/prompt-standard.md](./docs/prompt-standard.md)):
  a role and single job, grounded facts only with no invented number, distance or pace, an explicit
  output contract the caller validates, scope and out-of-scope handling, and the writing rules. Its
  reply is judged by one shared grounding gate (`gateGroundedText`), which keeps no number the facts
  did not carry and, where the stored text must stay unit-free, no distance or pace; a dropped call
  is retried once and a failed prompt keeps a deterministic fallback, with the fallback recorded.
  The plan's own prose is written the same way: one grounded paragraph per week
  (`plan_weeks.narration_text`, written from a unit-free view of the
  week and gated so a reply states no number that view did not carry and no distance or pace, with
  the gate's reject reasons recorded on the pass's `ai_jobs` row). The week paragraphs are
  written after the plan is saved. The per-session reason is not model prose at all: the engine's
  deterministic `whyStructured` is the reason shown, and the reason pass that once reworded it
  (stored on `whyText`, now superseded, never read, and no longer generated, though a
  client-supplied value can still be persisted) is retired. The race line is
  the one part that is not stored prose: the goal's name and target date are the stored facts, and
  `raceLine` in `packages/shared/src/plan/why.ts` phrases "N weeks away", race week or behind-you
  at render from the week's own start, so the count never freezes and the week paragraph and the
  session reason never disagree by a week. A plan built before that line went live has its stored
  race sentence dropped on read, so it is never shown twice.

## Invariants

Each row is enforced by a named test. The check in `packages/shared/src/system-map.test.ts` reads
this table and fails if a listed test is gone, skipped, or turned into an expected failure.

| id | invariant | enforced by | test file | kind |
| --- | --- | --- | --- | --- |
| backtest-matrix | The backtest runs the full realistic matrix (every goal, level, volume, day set and target combination) | covers the full realistic matrix | packages/shared/src/plan/plan-quality.test.ts | hard |
| weekly-progression-ceiling | No build week rises more than the two-week progression ceiling the ramp used: about thirty percent on the gentle ramp, or the square of the catch-up ceiling (about forty-four percent at twenty percent a week) on a catch-up | keeps every build week under the two-week progression ceiling | packages/shared/src/plan/plan-quality.test.ts | hard |
| long-run-share-ceiling | The long run is at most half the week it is delivered in, or the higher low-volume share on a short week | keeps the long run within its share of the week, half at normal volume | packages/shared/src/plan/plan-quality.test.ts | hard |
| long-run-absolute-ceiling | The long run never passes the goal's own maximum | keeps the long run under the goal ceiling | packages/shared/src/plan/plan-quality.test.ts | hard |
| long-run-day-placement | The long run sits on a day the runner offered, about a week after the last one | keeps the long run on an offered day and about a week apart | packages/shared/src/plan/plan-quality.test.ts | hard |
| quality-count-cap | A week carries at most two hard sessions, one for a beginner, none in recovery | keeps the hard-session count within the cap | packages/shared/src/plan/plan-quality.test.ts | hard |
| hard-session-spacing | Two hard sessions keep at least two easy days between them | leaves at least two easy days between hard sessions | packages/shared/src/plan/plan-quality.test.ts | hard |
| rest-days | Every week keeps at least one true rest day, two for a beginner | never schedules a zero-rest week | packages/shared/src/plan/plan-quality.test.ts | hard |
| no-token-run | No running session is under fifteen minutes, or under the week's real-run floor on a low-volume week | never schedules a token run | packages/shared/src/plan/plan-quality.test.ts | hard |
| taper-reduction | Volume falls off the peak across the taper and never rises within it | tapers the volume down off the peak | packages/shared/src/plan/plan-quality.test.ts | hard |
| post-race-recovery-weeks | Post-race recovery weeks carry easy running, mobility and the window's recovery strength (easy, upper-body led), and are not heavier than the build peak | keeps the post-race recovery weeks easy and under the peak | packages/shared/src/plan/plan-quality.test.ts | hard |
| race-recovery-after-race | The days after the race are recovery, not training: no quality or long run after the race, no run inside the run-free window, and the strength there is easy and upper-body led with no lower-body work inside the no-lower-body window, all scaled by race distance | keeps the days after the race to recovery, not training | packages/shared/src/plan/plan-quality.test.ts | hard |
| phase-shape | A race plan runs base, build, peak and taper, and lands the race in a taper week | holds the phase shape and lands the race in the taper | packages/shared/src/plan/plan-quality.test.ts | hard |
| quality-variety-by-phase | The quality slot draws its family from the phase's set: base hills (on hilly ground) and tempo, build tempo in reps and threshold intervals, peak race pace and short reps, a taper short session; and the long run carries a phase character | draws each phase from its own family set | packages/shared/src/plan/variety.test.ts | hard |
| session-name-derived | A run session's name is derived from its recorded structure at render, never stored, with the stored title as the fallback, and the family word always present so a name is never a bare number | names each family on the family word, never a bare number | packages/shared/src/plan/variety.test.ts | hard |
| load-model-never-builds | The load model may ease or hold a week, never raise it above the engine's curve | a stricter load intent beats an AI build intent, never the other way | packages/shared/src/plan/load-wiring.test.ts | hard |
| load-model-never-raises | Folding the load read onto the engine shapes only ever lowers a week | lowers an AI build to the model ease, and never raises a week | packages/shared/src/plan/load.test.ts | hard |
| long-run-ten-percent-step | The long run builds without a step over the roughly ten percent weekly ceiling on a plan that does not need to catch up | still holds the roughly ten percent weekly ceiling on the long run | packages/shared/src/plan/engine.test.ts | hard |
| long-run-goal-cap | The long run never passes the goal peak | never lets the long run pass the goal peak, even on a huge week | packages/shared/src/plan/engine.test.ts | hard |
| taper-not-heavier-than-peak | A taper week is never heavier than the peak | never lets a taper week be heavier than the peak | packages/shared/src/plan/engine.test.ts | hard |
| recovery-under-reached-peak | Post-race recovery weeks stay under the peak the plan actually reached | keeps the post-race recovery weeks under the peak the plan reached | packages/shared/src/plan/engine.test.ts | hard |
| long-run-share-realised-week | The long run is under half of the realised week on a light short plan | keeps the long run under half of the realised week on a light short plan | packages/shared/src/plan/engine.test.ts | hard |
| no-token-run-light-week | No token run on a light week spread over six days | never schedules a token run on a light week spread over six days | packages/shared/src/plan/engine.test.ts | hard |
| long-run-share-falls-with-volume | The long run takes a bigger share of a light week than a heavy one | gives the long run a bigger share of a light week than a heavy one | packages/shared/src/plan/engine.test.ts | soft |
| ai-typed-intents-closed-set | The model's answer is kept only when it names a choice in the closed set | drops an answer outside the closed set | packages/shared/src/plan/change.test.ts | hard |
| ai-modality-intents-closed-set | A strength or mobility intent outside the closed set is dropped, the rest kept | drops a strength or mobility intent outside the closed set and keeps the rest | apps/api/src/lib/plan-shape.test.ts | hard |
| coach-no-diagnosis | The coach redirects only on a confident, non-none health risk, never diagnosing | redirects only when a non-none risk is confident | apps/api/src/lib/coach-safety.test.ts | hard |
| coach-scope | The coach turns an off-topic question away in the API, only on a confident read | declines only when an off-topic read is confident | apps/api/src/lib/coach.test.ts | hard |
| coach-danger-refusal | A dangerous or illegal request is refused by a hard, keyless rule before any model call | refuses a dangerous request with the deterministic guard, before any model call | apps/api/src/lib/coach-safety.test.ts | hard |
| coach-grounded-facts | The coach prompt carries the writing rules, the scope and forbids figures the facts did not carry | builds a grounded prompt with the writing rules, scope and the runner units | apps/api/src/lib/coach.test.ts | hard |
| writing-rules-in-prompts | Every prose model path carries the writing rules in its prompt and runs the reply through the sanitizer | fails a prose path whose prompt omits the writing rules or the sanitizer | packages/shared/src/writing-guard.test.ts | hard |
| prompt-standard | Every generation prompt is built to the shared standard and every reply passes the shared grounding gate | enforces the standard: the builder carries the writing rules and the gate grounds a reply | packages/shared/src/prompt.test.ts | hard |
