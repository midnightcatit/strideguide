# Decision log

A running record of decisions made in this repo, newest first. Entries are never
edited, only added. When a later decision replaces an earlier one, it gets a new
entry that names the old one and says what changed, so the trail of reasoning stays
intact even after the PR body is out of sight.

Each entry is short: a title, the date, what was decided, why, and what it rules
out. It cites the file or PR that shows the decision.

---

## The quality slot varies by phase, the long run takes a character, and a session name is derived

2026-12-09

Decided: the run sessions vary by phase rather than repeating one shape, and a
run session's name is read from its own recorded structure instead of stored
(research/wave-15, sections 7.1 and 7.2). The quality slot keeps the frequency
the plan already used and only changes which family fills it: the base
introduces hills (on hilly ground) and tempo, the build runs tempo in reps and
threshold intervals with an occasional fartlek, the peak sharpens with race pace
and short reps, and the taper keeps one short, sharp session. A race goal holds a
single 5K time trial, on its first peak week. Terrain is respected: a hilly plan
leans to hills and a flat one never invents them. The long run takes a character
rather than always being plain easy: unstructured, a progression through the
back half, or goal-pace blocks inside an easy run. One or two easy runs a week
carry a strides set, four to six reps of fifteen to twenty seconds. Each of
these is a real structural change, not a label. The decisions live in
`packages/shared/src/plan/variety.ts`, and the engine records the structure it
chose on the prescription's `variety`; `runSessionTitle` turns that structure
into the name at render, the interface prefers it, and the stored title is the
fallback for an older plan.

Why: the engine had one quality rotation that reached only tempo and interval,
so every base week was a tempo and the long run was always plain. Runna's own
programs vary the session the way the phase asks and name a session by its
structure, and the runner reads the card title. Naming by structure at render
means the name cannot freeze or drift from what the session actually is, and a
stored string cannot go stale when a prescription changes. The variety set names
structure, never the physiology: the work behind "threshold" is named "tempo" or
"intervals" by how it is run.

Rules out: a single fixed quality rotation, a long run that is always plain
easy, strides as a bare label rather than a real set, a session name stored as
the source of truth, and "threshold" as a session name.

See: `packages/shared/src/plan/variety.ts`, `packages/shared/src/plan/engine.ts`,
`packages/shared/src/plan/variety.test.ts`, `SYSTEM.md`.

---

## Sessions carry no clock time; the declared week is the whole schedule

2026-12-09

Decided: a planned session no longer carries a clock time, and the
blocked-out-time windows feature is removed end to end. The runner declares the
week with the weekly template (a role per weekday), and that template is the
schedule: a session stays on the day the template declares and carries no
`timeStart`. The `schedule` input (`ScheduleBlock[]`) is gone from the plan
input, `settings.prefs.schedule` is gone from prefs, and the placement seam
(`packages/shared/src/plan/schedule.ts`, `placeSessions` and `scheduleWarnings`)
and its window-based day move are deleted. The onboarding days step and the
settings Training page lose their window editor; the session card, the session
detail and the mini card lose the time line; and the API drops `timeStart` from
the prescription schema and `schedule` from the settings schema. The weekly
template, its day roles, the strength focus and the long-run and strength day
declaration are unchanged.

Why: hours were a second, weaker schedule sitting beside the declared week. The
template already decides which day each session lands on, so the windows could
only add a start time and, at their worst, move a session to another day when
its own day's window was too short, which quietly contradicted the week the
runner declared. A runner who marked a day as a strength day wants strength
there, not moved because a window was tight. Removing the clock time makes the
declared week the single source of the schedule.

Rules out: a session start time, a `timeStart` on a prescription, a `schedule`
in the plan input or in prefs, window-based placement or day moves, and the
window editors in onboarding and settings. An old stored plan may still carry a
`timeStart` and a window-based `dayReason`; it is left as stored and simply not
shown, so the change needs no destructive migration. Files:
`packages/shared/src/plan/engine.ts`, `packages/shared/src/types.ts`,
`packages/shared/src/units.ts`, `packages/shared/src/plan/types.ts`,
`apps/api/src/lib/prescription-schema.ts`,
`apps/api/src/lib/prefs-schema.ts`,
`apps/web/src/routes/onboarding/+page.svelte`,
`apps/web/src/routes/settings/training/+page.svelte`.

---

## The runner declares the week; the engine honours it

2026-12-09

Decided: the week's shape is the runner's to declare, not the engine's to infer.
A new input, `baseline.weekTemplate`, gives each weekday a role (`long`, `run`,
`strength`, `rest`, `cross-train`), and `baseline.strengthFocus` picks whether
strength days are running-focused (legs, core, posterior chain) or full-body (a
rotating spread of body-part days). When a template is present the engine honours
it: the long run lands on the chosen day and holds there, quality is chosen among
the declared run days, strength lands on the declared strength days and keeps the
marked count through base, build and peak, and rest stays rest. The last-available-
day long-run anchor and the `runFree.slice` strength placement are removed for a
declared week. The old behaviour is kept for a plan with no template, so nothing
changes for it. The long-run rotation becomes opt-in through `baseline.moveLongRun`,
off by default.

Why: with a set of available days and a strength count the engine invented the
whole week, which is rigid and can land work the runner did not ask for. A real
runner offered all seven days and got an invented shape (Mon strength, Wed quality,
Thu strength, Fri easy, Sun long); another asked for three strength days and got two,
because the build/peak arc caps strength at two on a tapered plan; and a third got a
long run with a near-equal run the next day, because the day after the long run was
inferred as an easy run. Letting the runner declare the roles fixes all three and
matches how Runna presents a week.

Rules out: inferring the long-run day, the quality days, the strength days or the
rest days when a template is present; trimming a runner's marked strength day to add
an easy run; and rotating the long run without the runner asking. The minimum-rest
and spacing rules stop being the chooser and become validation: the engine keeps the
runner's week and adds one plain note when it puts hard work where the research
flags (a hard day next to the long run, two hard days back to back, runs on
consecutive days, or no rest day), grounded in research/wave-6 sections 1, 2 and 4
and research/wave-13 sections 1 and 2. The day after the long run, when the runner
keeps a run there, is sized as a short recovery run, clearly below the long run.
Onboarding replaces the "Days you can train" step with a template editor that
proposes a week from the goal and experience and lets the runner set each day's role
and strength focus, shown in the runner's own week-start order.

---

## A strength move swap is per session now, and can be made permanent from the sheet

2026-12-09

Decided: when a prescribed strength move cannot be done, or the runner would
rather do another, the swap is a fact about that one session by default, and the
runner can make it permanent from the same sheet. A per-session override follows
the runner across devices the way skip and start do, and every surface reads it,
so a swapped move shows in the drill-in, the what-is-to-come preview, the guided
player and the log.

- **A sibling table, not a column.** The override lives in `session_move_overrides`
  (user, session, a JSON map of prescribed move name to chosen move name), added
  additively. It is a table of its own, not a column on `session_states`, so a swap
  stands on its own: a runner may swap a move without starting or skipping the
  session, and the started/skipped row keeps its NOT NULL state.
- **Keyed by the prescribed move, not an index.** The slot is the prescribed move
  name, so the swap survives the move being shown under a new name, and a session
  whose circuit never repeats a move (the builder dedupes) has no ambiguous slots.
- **One pure resolver, read everywhere.** `applyMoveOverride` and its workout and
  block-list forms in `packages/shared/src/plan/move-overrides.ts` rename a
  strength step's label and machine together, so the demo, the advice and the log
  agree. It is pure and the engine never reads it.
- **Runs get no swap affordance.** A run has no equipment to substitute, so only a
  strength move row gets the Alternatives control; a run row does not.
- **"From now on" goes through adapt.** The secondary action asks for a confirm,
  then records the swap for this session and adds the chosen move to the runner's
  favorites, the soft preference the strength builder already leans on for its
  pattern, and calls the existing `POST /plans/adapt` to rebuild the weeks ahead.
  No new plan-rewrite path is introduced.

Why: a swap that lived only on the device would vanish on the runner's other
phone, and one that lived only in local row state would be lost on reload and
never reach the log. Storing it with the other per-session facts, and reading it
in every view, is what makes a swap first class rather than a UI edit.

Rules out: a swap that does not follow the runner across devices; a second swap
sheet that drifts from the log's; a swap that reaches the log as the prescribed
move; a swap affordance on a run; an unconfirmed, silent plan rewrite; and a new
planner path for "from now on" instead of the existing adapt.

See `packages/shared/src/plan/move-overrides.ts`,
`packages/shared/src/db/schema.ts` (`session_move_overrides`),
`apps/api/src/routes/plans.ts` (the `/sessions/:id/moves` route and the `preferMove`
field on `/adapt`), `apps/web/src/lib/moveOverrides.svelte.ts`, and the surfaces
that read it: `apps/web/src/lib/components/SessionDetail.svelte`,
`PreviewSheet.svelte`, `SessionPlayer.svelte` and `LogSheet.svelte`. Tests:
`packages/shared/src/plan/move-overrides.test.ts`.

---

## The session why is deterministic, and the reason-rephrase pass is retired

2026-12-09

Decided: the per-session reason is now the engine's deterministic reason alone
(`whyStructured`), and the model pass that reworded it is retired. The web reads
`whyStructured` and shows it, adding only the live race line at render: a stale
race sentence in the stored text is dropped and the current count is phrased from
the goal's name and target date. The stored `whyText` field is left in place for
older prescriptions, is never read, and is no longer generated, though the API
still persists a client-supplied value (see below).

- **The rephrase pass is gone.** `packages/shared/src/plan/why-rephrase.ts` (the
  prompt, the reply parser and the line gate) and `apps/api/src/lib/session-why.ts`
  (the batched model call, the store step and the creation and on-demand
  schedulers) are deleted, with their tests.
- **Its call sites are removed.** The `why-rephrase` re-export in
  `packages/shared/src/plan/index.ts`, the `POST /api/plans/why` route and the
  creation-time `waitUntil` in `apps/api/src/routes/plans.ts`, the web client's
  `api.generateSessionWhys`, and the on-demand fetch in
  `apps/web/src/lib/components/SessionDetail.svelte` all go. The pass wrote no
  `ai_jobs` kind (its failures went to `app_errors`), so nothing is left to clean
  up there.
- **`whyText` stays, unread.** No migration drops it: a stored prescription that
  carries it still validates, and the field is marked superseded in
  `packages/shared/src/types.ts`, `apps/web/src/lib/plan.ts` and
  `apps/api/src/lib/prescription-schema.ts`. `apps/web/src/lib/sessionWhy.ts`
  never reads `whyText`, so a stored `whyText` can never show.
- **`whyText` is no longer generated, but it can still be persisted.** The retired
  pass wrote it and is gone, so the engine does not produce it now. `POST /preview`
  still accepts `whyText` in a session prescription (`prescriptionSchema` in
  `apps/api/src/lib/prescription-schema.ts`), and `replaceWeekOneSessions` in
  `apps/api/src/routes/plans.ts` saves that prescription verbatim, so a
  client-supplied value can reach the stored session. That is persistence, not
  generation, and nothing reads it back.
- **The week paragraph is untouched.** The Progress > Plan week narration is a
  different surface and stays model-written.

Why: the owner found the model-written session reason unhelpful, and the
deterministic reason already says the useful thing. The engine decides and the
model narrates; where the narration added nothing over the engine's own line, the
extra model call, gate and stored field were cost with no payoff. The week
paragraph still earns its model call, so it stays.

Rules out: a session reason that prefers stored model text over the engine's own;
any model call, prompt or gate for the session reason; and dropping the stored
`whyText` field in a migration.

Supersedes the session-why parts of "The why and week narration passes were
losing their model text, so the pass, the prompt and the gate were fixed"
(2026-11-30) and "The week paragraph and the session why are written from the
plan's own data, and the session whys are written on demand" (2026-11-29). The
week-paragraph decisions in both entries hold.

See `apps/web/src/lib/sessionWhy.ts`, `apps/api/src/routes/plans.ts`,
`apps/web/src/lib/components/SessionDetail.svelte`,
`packages/shared/src/plan/index.ts`, `SYSTEM.md`, `docs/system/graph.json`, and
the deleted `packages/shared/src/plan/why-rephrase.ts` and
`apps/api/src/lib/session-why.ts`. Test: `apps/web/src/lib/sessionWhy.test.ts`.

---

## The coach refuses dangerous requests by rule, and states its scope in plain words

2026-12-09

Decided: a request to the coach for something dangerous or illegal is turned away
by a hard, keyless pattern guard before any model call, not by the model's own
judgement, and the coach's scope line and decline state the boundary in plain
words.

- **A deterministic danger guard.** `isDangerous` in
  `apps/api/src/lib/coach-safety.ts` is a cheap keyword and pattern check over
  weapons and explosives, violence against a person, self-harm, and clear illegal
  acts. The route (`apps/api/src/routes/ai.ts`) runs it first, before the safety
  and scope reads, and returns a plain `DANGEROUS_REPLY` with kind `refused`. It
  needs no API key and calls no model, so the dangerous class is refused even when
  the Jev reads are unavailable or would have answered.
- **The soft reads stay.** The health redirect (`classifyRisk`) and the off-topic
  decline (`classifyScope`) are unchanged in shape: each is a confident Jev read
  that never blocks a message unless it is sure.
- **The scope is stated plainly.** `SCOPE_REPLY` now leads with the boundary: the
  coach answers questions about the runner's training, their plan and sessions,
  their logs and how they are responding to training, and this app.
- **An easier decline.** `SCOPE_CONFIDENCE` drops from 0.6 to 0.5 and the
  classifier's off-topic option names everyday non-training tasks, so a clear
  off-topic question such as getting furniture through a door is turned away.

Why: the safety read was a model choice aimed at health concerns, so a dangerous
request like a pipe bomb could pass it or reach the model when the key was
missing. A danger must not depend on the model choosing the right label. The same
review showed the scope copy named the coach's remit but not the boundary first,
and the decline threshold was set high enough that a plainly off-topic question
could still reach the model.

Rules out: leaving the dangerous class to the scope or risk read; a danger refusal
that needs the model or a key; and a scope line that buries the boundary.

See `apps/api/src/lib/coach-safety.ts`, `apps/api/src/lib/coach.ts` and
`apps/api/src/routes/ai.ts`. Tests: `apps/api/src/lib/coach-safety.test.ts` and
`apps/api/src/lib/coach.test.ts`.

---

## Every model prompt follows one standard, with a shared grounding gate and a retry

2026-12-08

Decided: every generation prompt the app sends a model is assembled from the same
parts (role and single job, grounded facts only, an explicit output contract the
caller validates, scope and out-of-scope handling, the writing rules), and every
reply is validated by one shared grounding gate before a person reads it. The
standard lives in `packages/shared/src/prompt.ts` and is recorded in
`docs/prompt-standard.md`.

- **One builder.** `writingSystemPrompt(spec)` assembles the prompt and embeds
  `WRITING_RULES`, so a prompt cannot omit the writing rules. The name is the one
  the writing guard already looked for.
- **One gate.** `gateGroundedText` holds the number and distance checks that the
  session why, the week paragraph, the day insight and the plan review each used
  to carry a copy of. A fix or a stricter rule now lands everywhere at once. It
  returns the cleaned text or the rule that rejected it, so a caller can keep its
  fallback and record why.
- **The gaps closed.** The plan review gained the grounding gate and a retry it
  did not have; the coach reply gained a length cap and a retry; the training note
  gained a number and distance gate and a retry; the day insight gained a retry.
  The plan shaping and the week and session passes already batched.
- **Batching is the plan shaping's fix too.** A plan past about twenty weeks ran
  its shaping in one call, the reply truncated past the output cap, and the
  shaping silently did nothing. It now sends bounded batches, so a single dropped
  call costs one batch, not the whole plan.

Why: the prompts had grown unevenly. Some carried the grounding and distance gates
and a retry, others did not, and the same checks were written four times with small
differences. One standard, built in one place and gated in one place, is what keeps
a new prompt from drifting, and the SYSTEM.md writing boundary already asked every
prompt to embed the writing rules.

Rules out: a prompt built inline without the writing rules; a path that trusts the
model to write no number without the gate that proves it; one call for a plan of
any length; a dropped call with no retry; and a fallback that leaves no record of
why it fell back.

See `packages/shared/src/prompt.ts` (the builder and the gate) and
`docs/prompt-standard.md` (the standard), and the callers:
`apps/api/src/lib/plan-shape.ts`, `packages/shared/src/plan/why-rephrase.ts`,
`apps/api/src/lib/week-narration.ts`, `apps/api/src/lib/narration.ts`,
`apps/api/src/lib/insights.ts`, `apps/api/src/routes/ai.ts` and
`apps/api/src/cron.ts`. Tests: `packages/shared/src/prompt.test.ts`,
`apps/api/src/lib/plan-shape.test.ts`, `apps/api/src/lib/narration.test.ts` and
`apps/api/src/cron.test.ts`.

---

## The coach answers in scope, from the runner's own data, and cites what it used

2026-12-08

Decided: the coach becomes a focused feature rather than a general chat. The
composer is pinned to the bottom of the viewport, the scope is stated and
enforced in the API, every answer is grounded in real sources the app returns
and shows, the prompt is hardened to the chore/prompt-hardening standard, and
the page handles its real states.

- **The composer is pinned to the bottom, the way a chat app holds it.** The
  message list scrolls in the document above it, and the input and send button
  are `position: fixed` to the viewport: above the phone tab bar and the home
  indicator on a phone (`bottom: calc(3.5rem + env(safe-area-inset-bottom))`),
  and at the screen edge from `sm` up, where the tab bar is gone. It is fixed
  rather than sticky for the same reason the onboarding action bar is: the page
  is a normal scrolling document, where sticky only pins while its container
  reaches below the viewport, so it rode up on any scrolling step. A measured
  spacer holds the composer's place in the flow so the last message never hides
  under it (`apps/web/src/routes/coach/+page.svelte`).
- **The scope lives in the API, not only the UI.** A new typed read,
  `classifyScope` in `apps/api/src/lib/coach.ts`, asks Jev whether a message is a
  running or training question about the runner's own plan and data. A confident
  off-topic read returns a plain decline (`SCOPE_REPLY`) before the model is
  called, so the model never sees an off-topic question. Like the safety read it
  only acts when confident, so an unsure or unavailable read answers as usual.
  The prompt also names the scope, as a second layer.
- **Every answer is grounded and cites what it used.** `buildCoachContext`
  shapes a fact block from data the app already holds: the goal and target date,
  the plan's week count, current week and phase arc, the current week's sessions
  with distance and intensity, recent logged runs and strength sessions,
  imported activities, a short trend read (7-day volume against the 7 before,
  recent pace and effort), and knowledge-base summaries for the plan's session
  types. The route returns a `sources` list beside the reply, and the page shows
  the sources under the answer ("Used: Your plan, week 5; Your last 8 logged
  sessions; ..."). The prompt forbids any number the facts did not carry, so the
  model narrates figures and never invents one.
- **The prompt is hardened.** The system prompt now states the role (Stride, a
  running and strength coach for one runner), the scope, the grounding contract
  (facts only, name what is missing), an explicit output shape (two to four
  short sentences, plain prose, no markdown), the runner's units, and the
  writing rules through `WRITING_RULES`, with the reply run through
  `sanitizeText`.
- **The real states are handled, and the chat is explicitly session-only.** The
  page has an empty state (starters and the scope note), a loading line, a
  distinct rate-limited message, an error with a retry that re-sends the last
  question in place, and a labeled decline and safety redirect. The conversation
  is kept in `sessionStorage` for the life of the tab and the page says so ("This
  chat is session-only. It clears when you close the app."), so nothing is
  written to the server and no new table is needed.

Why: the coach read as a gimmick because it pinned nothing, answered anything,
grounded loosely, and showed no sources. A first-class chat needs the composer
held at the bottom, a stated limit, answers tied to the runner's own plan and
logs and the knowledge base with the sources visible, a prompt held to the same
bar as the other AI paths, and honest handling of every state it can be in.

Rules out: a composer that scrolls away with the content; an off-topic question
reaching the model; an answer with a number the facts did not carry; an answer
that does not name what it used; and a server-stored transcript the runner did
not ask for.

See `apps/api/src/lib/coach.ts`, `apps/api/src/routes/ai.ts`,
`apps/web/src/routes/coach/+page.svelte` and `apps/web/src/lib/api.ts`. Tests:
`apps/api/src/lib/coach.test.ts` (the scope read, the decline rule, the fact
block and its figures, the empty case, and the prompt).

---

## The product is renamed Stride, with the Spine S mark

2026-12-08

Decided: the app is called Stride, not Stride Guide, and it carries one new mark,
the Spine S.

- **The name.** Stride Guide is descriptive but generic and long; Stride is
  short, warm and ownable in this space. The rename lands in
  apps/web/static/manifest.webmanifest, the wordmark in
  apps/web/src/routes/+layout.svelte and apps/web/src/lib/components/SignIn.svelte,
  and the copy across the legal pages, about, onboarding and the coach persona.
- **The mark.** A geometric S built from three flat segments of rising weight,
  ending in a dot at the race. It is the plan spine the app already draws, the
  phase bar that deepens from base to peak and tapers into the race, turned into
  a letter, so the brand says what the product is instead of borrowing the
  generic running silhouette. Flat, two colours (ink and the app's signal
  purple), no gradient or 3D, legible at 16px. See
  apps/web/src/lib/components/StrideMark.svelte and apps/web/static/icon.svg.
- **The coach persona.** The AI paths name the coach Stride, so the model's
  user-facing lines match the brand: apps/api/src/lib/ai.ts and
  apps/api/src/cron.ts.

Why: the old mark was an analytics-style line on an amber the app does not use,
so the brand and the product disagreed. The Spine S is drawn from the app's own
visual language, so the mark, the plan view and the app icon agree.

Rules out: a gradient, 3D or silhouette logo; a second mark; and keeping the
two-word name in user-facing copy.

---

## One type scale and one page header replace per-page typography

2026-12-03

Decided: `apps/web/src/app.css` gains one named type scale and one divider
primitive, and the app migrates onto them. The two overlapping header
components collapse into one `PageHeader`.

- **One type scale.** `.page-title` (`font-display`, 1.5rem, bold),
  `.section-title` (`font-display`, 1.125rem, semibold), `.card-title`
  (`font-display`, 1rem, semibold), `.eyebrow` (the small caps label:
  `--font-body`, 0.75rem, uppercase, `tracking-widest`, steel) and `.divider`
  (a hairline top border with a 1.5rem block margin). They are plain classes,
  not `@utility`, so they win over a Tailwind class on the same element, and
  their sizes, weights and line heights match the utilities they replace, so a
  call site swaps over with no visual change.
- **Eyebrows are body type, not mono.** `.eyebrow` uses `--font-body`, not
  `--font-data`. The design-industry standard for an overline is the primary
  typeface with letter-spacing (Material, Apple, Atlassian and Carbon all set
  them this way), and mono is reserved for data and never for prose, which is
  also the repo's own writing rule. A value that needs to align asks for
  `tabular` on its own. This also ends the split the migration had created:
  six labels became mono that were body type before the pass, while the
  component eyebrows were already mono, so the same role sat in two fonts.
  Recorded here as a call, not a patch: switching the utility changes every
  eyebrow at once.
- **Section titles are semibold.** `text-lg font-bold`, `text-lg font-semibold`
  and `text-base font-bold` all resolve to one weight, so the section role
  reads the same across pages.
- **The legal pages join the scale.** `/privacy` and `/terms` drop their
  separate `text-3xl` title and `text-lg font-bold` sections for `.page-title`
  and `.section-title`, so they are not a special case.
- **The breadcrumb quiets down.** The current crumb drops from `text-ink` to
  `text-steel`, so the trail reads as one steel line and weight alone marks
  where you are. The page title inside the content stays the page's primary
  name.
- **Divider by intent.** `.divider` covers page-level prose rules, `divide-y`
  stays the idiom for list rows, and a card keeps its own inline border because
  it owns its internal rhythm.

Why: typography was inline everywhere, so one role rendered differently per
page, headers overlapped, and dividers used three idioms with no shared
primitive. One scale per role removes the drift and gives a new page one place
to look.

Rules out: a per-page title style for the page, section and card roles; a second
weight for the section role; a separate `3xl` treatment for the legal pages;
re-typing the eyebrow inline; and one-off `<hr>` rules on page-level prose.

See [docs/design-system-pass.md](./design-system-pass.md).

---

## Strength logging recommends a starting load, remembers it, nudges it up, and lets the move change

2026-12-02

Decided: the strength log now seeds a starting weight, remembers what the runner
lifted, nudges the load up on a 2-for-2 read, and lets the runner swap a move.

- **A starting load, in the UI, not the engine.** The engine keeps writing
  `weightKg: 0` because it holds no bodyweight and stays unit-free and
  deterministic. A pure helper, `recommendStartWeightKg` in
  `packages/shared/src/plan/strength-load.ts`, turns a movement pattern and the
  runner's bodyweight into a low-end start (a squat or hip hinge seeds heavier
  than a lateral raise, and a pattern like a bodyweight or cardio move seeds
  nothing), eased down with age and rounded to a whole step. The log row and the
  session detail prefill from it and word it as a starting point the runner
  edits: a weight they can do ten clean reps of, the last two feeling hard.
- **The remembered load lives in the prefs JSON.** The last weight, reps, effort
  and 2-for-2 streak per move sit in `settings.prefs.strengthLoads`, keyed by
  the move's name, the same user-scoped store the other small settings use. This
  mirrors how a log or a preference follows the runner across devices without a
  new table or migration; the settings PUT validates it in `prefs-schema.ts`.
- **The 2-for-2 rule is pure.** `metRepTarget` and `twoForTwo` read the last two
  sessions for a move: when each cleared the top of the rep band at the target
  effort, the next load rises about five percent, rounded to a whole kg. The
  band comes from a new `repBand` field the engine writes on a strength
  prescription, so the rule reads the real top rather than a guess. An easy
  recovery session never counts a hit.
- **The move can change.** Tapping a move in the log opens a swap sheet with the
  two or three closest same-pattern alternatives the runner's kit supports
  (`alternateMoves`, which reuses the catalog's pattern field and
  `moveAvailable`), and a full list to pick any other move. The prescription is a
  starting point, not a cage.

Why: every strength set was seeded at zero, so no weight was ever recommended and
nothing carried over between sessions. A starting number, a memory, a gentle
progression and a way to deviate together make the strength log usable for a
runner who does not want to do the arithmetic or be locked to one machine.

Rules out: the engine writing a recommended weight (it holds no bodyweight and
must stay unit-free); a new table or migration for a small per-move memory; a
load bump that fires after one session or from an easy recovery session; a swap
list longer than three alternatives by default; and ageing the start with a
formula that is not bounded below.

See `packages/shared/src/plan/strength-load.ts` and its test,
`packages/shared/src/plan/engine.ts` (the strength sessions write `repBand`),
`packages/shared/src/units.ts` (`StrengthLoadEntry`, `Prefs.strengthLoads`),
`apps/api/src/lib/prefs-schema.ts` and `apps/api/src/routes/settings.ts` (the
validated store), and `apps/web/src/lib/strengthLoad.ts`,
`apps/web/src/lib/components/LogSheet.svelte`,
`apps/web/src/lib/components/MoveSwapSheet.svelte` and
`apps/web/src/lib/components/SessionDetail.svelte` (the UI).

---

## The long run and the week's sessions rotate across the runner's available days

2026-12-02

Decided: the long run no longer sits on the runner's last available day for the
whole plan, and the quality, easy and strength days move with it. The anchor walks
one calendar day at a time across the runner's offered days, seeded off the plan
seed so the same plan replays, and the rest of the week is rebuilt around it each
week. This is a deliberate exception to the corpus, which anchors the long run to
the weekend (research/wave-6, section 3; research/wave-12, section 1;
research/wave-13, section 1). The owner chose it: a long run on one weekday for
the whole plan read as rigid, and they wanted the days to move.

- **The walk stays on the offered days and about a week apart.** The anchor steps
  one calendar day at a time over the runner's offered days, so consecutive long
  runs land six, seven or eight days apart, never a two day or a nine day gap, and
  it never lands on a day the runner did not offer.
- **Where no adjacent offered day exists, it holds.** Mon/Wed/Fri/Sun has no two
  calendar-adjacent days, so any move would open a five or nine day gap. The
  anchor stays on the canonical day there, and the whole week stays put. This is
  the honest limit of the rotation, not a silent break of the cadence.
- **The rest of the week follows.** The quality, easy and strength days are chosen
  from the days around the moving anchor, so no session type is pinned to one
  weekday for the whole plan. The number of quality and easy days is unchanged, so
  the week's volume holds.
- **The invariants hold.** Two easy days between quality sessions, the long run
  off a quality day, the day after the long run off the hard work, and one or two
  true rest days (more for beginners) are all checked by the plan-quality
  backtest, which passes.
- **Seeding.** The seed picks the starting walk direction, so two seeds give two
  rotations and one seed reproduces one plan.
- **An example.** On Mon/Wed/Fri/Sat/Sun the long run walks Sun, Sat, Fri, Sat,
  Sun and the quality days move with it; on Mon/Wed/Fri/Sun it holds on Sunday,
  since there is no adjacent offered day to step to.

Why: the owner reported that the long run landing on the same weekday every week
read as rigid and asked for the days to move. This goes beyond the corpus on
purpose, so it is recorded here as an exception rather than folded into the
weekend anchor.

Rules out: a jump to a day that opens a two or nine day gap between long runs; a
run on a day the runner did not offer; a rotation that changes the number of
quality or easy days, and so the week's volume.

See `packages/shared/src/plan/engine.ts` (`advanceLongWalk`, the per-week anchor),
`packages/shared/src/plan/plan-quality.test.ts` (the long-run day placement
invariant) and `packages/shared/src/plan/engine.test.ts` (the rotation tests).

---

## Runner strength moved heavy and brief, and the ripped goal is its own goal

2026-12-02

Decided: the runner strength prescription goes heavy and brief, and a muscle or
body-composition goal is a separate goal, not a bend of the runner plan.

- **Reps moved heavier.** Base is now 8 to 10, build 6 to 8, peak 4 to 6 (was base
  10 to 12, build 8 to 10, peak 6 to 8). Running economy responds to loads at or
  above about 80 percent of one rep max and does not respond to light submaximal
  work, so the old base band sat under the range the runner evidence supports
  (research/wave-14/18a). This revises the base band in
  research/wave-9/within-phase-progression.md; the reps-before-load ramp shape is
  kept and only the band moved.
- **Sets cap at two to three.** Strength gains plateau past about two to three
  sets (2026 ACSM position stand), so the old ceiling of five left nothing on the
  table for a runner (research/wave-14/18a).
- **The posterior-chain pattern fills the long-session lower slot.** The hip
  abduction and adduction work the research rates highly for runners was in the
  catalog but unreachable by the circuit builder; it now takes the slot a second
  squat used to fill, so a full session carries it (research/wave-14/18b).
- **A ripped or muscular goal is separate.** Body composition is driven by energy
  balance and protein, not by lifting: added runner strength changes neither body
  mass nor VO2max, fat loss needs an energy deficit and muscle needs about 1.6
  g/kg/day protein (research/wave-14/18b). The plan engine models neither, and
  `modalityMix` is data for the goal table, not a lever the scheduler reads, so a
  muscle profile added now would misrepresent what the plan delivers. It is
  recommended as its own goal once the engine can carry a hypertrophy strength
  preset and nutrition guidance.

Why: the runner dose should match the evidence that running economy responds to
heavy loads, and the owner's two questions resolve differently. The runner fix is
supported and shipped; the muscle goal is a separate product, so it is recorded
rather than forced into the runner plan.

Rules out: folding a ripped goal into the runner plan, a runner strength dose above
three sets, and light high-rep base blocks.

---

## Post-race recovery windows widen to the owner's spec, and the window carries recovery strength

2026-12-02

Decided: the run-free window after a race widens to the owner's spec, and the
window now carries recovery strength and mobility rather than easy runs. This
replaces the daily run-free windows and the "easy running only" tail of
2026-12-01 ("Race recovery after a race scales with distance"). The profile
`raceRecovery` now carries two windows per distance, both measured in absolute
days from the race (day after = day one):

- **No running.** 5k and 10k: 3 days. Half: 7 days. Marathon: 14 days.
- **No lower-body strength** (within the run-free window). 5k and 10k: the first
  2 days. Half: the first 4 days. Marathon: the first 4 days.

Running resumes only after the no-run window, and the first runs back are easy.

Why: the counts follow the owner's words directly. "5k and 10k: 2 days with no
running; the 3rd day is strength or stretching before running resumes (running
may resume from about day 4)". Day three is itself a strength or stretch day
with no run, so the run-free window is three days and the first run is day four;
encoding it as two would let a run land on the strength-or-stretch day. The half
is the owner's "full week (7 days) with no running", the first four also with no
lower-body strength (stretching and recovery tactics, upper-body strength only).
The marathon is "no running for about 1.5 to 2 weeks, stretching throughout,
easing back into running after week 2".

- **The window's sessions are recovery, not easy runs.** The run-free days carry
  recovery strength (upper body and core lead, easy effort, no loading, at most
  one light hip hinge once the no-lower-body window has passed and none inside
  it) and mobility. The strength sits on the last run-free days, so the strength
  or stretch day comes as the window closes and the first easy runs begin, which
  is the owner's "the third day is strength or stretching" for a 5k or a 10k. A
  strength circuit in the window deliberately does not carry the program
  lower-body spine: the spine is for training days, and these are not training
  days.
- **Stretching follows the runner's own mobility plan.** The engine keeps its
  rule that mobility appears only when the runner asked for it (a gap, a niggle,
  a selected part), so the window adds recovery strength for everyone but adds no
  stretching to a runner who opted out. Where the runner has a mobility plan, the
  existing recovery-week placement already covers the window.
- **Nothing in the window is hard.** No quality, no long run, no hard strength,
  checked across every week because a race on a week's last day pushes the window
  into the first recovery week.
- **The taper race week keeps its single sharpener.** The race week now keeps its
  one quality session even when the taper has taken its volume under the quality
  floor, so easing a build cannot drop the sharpener and hand the week's volume
  to easy running instead. This keeps the load model's "never build" guarantee
  true on the race week.

The tradeoff, on the record: this is a deliberate
product choice by the owner, and it is more conservative than the evidence.
research/wave-11/race-recovery.md would allow earlier, easier movement, and each
part of the owner's window is longer than what it supports:

- Marathon: easy to steady running from 48 hours did no harm (Martínez-Navarro
  2021); the owner's two weeks of no running is far longer than that.
- Half: an easy jog "from about day three" is the reasonable return (Zhou 2026),
  and rest recovered fastest in that study; the owner's full week is longer than
  either.
- 5k and 10k: the evidence is thin, and an easy jog the next day is plausible but
  not mandated; the owner's three run-free days is a choice, not a finding.

The tradeoff is accepted: a slightly slower return at the five-to-ten kilometre
end and a much slower one at the marathon end, in exchange for a safer, more
cautious ramp that the owner wants. The window is a window, not a rigid rule.

Rules out: a run inside the no-run window at any distance; lower-body strength
inside the no-lower-body window; a quality session, long run or hard strength
anywhere in the window; forcing stretching on a runner who did not ask for it;
and the earlier windows (marathon 1 day, half 2 days, 10k and 5k none) from the
2026-12-01 entry. See `packages/shared/src/goal-profiles.ts` (`raceRecovery` per
goal), `packages/shared/src/plan/engine.ts` (the window and `recoveryStrengthSession`),
`packages/shared/src/plan/plan-quality.test.ts` (the `raceRecovery` invariant)
and research/wave-11/race-recovery.md.

---

## Onboarding builds the plan and goes straight in, with no preview step

2026-12-02

Decided: onboarding no longer shows the generated first week for editing. After
`POST /plans/generate` stores the plan and the client loads it, the runner lands
on the completion screen, or on the Google Health connect screen when a connector
is configured. The Preview screen, its week-one edit flow, the add sheet and the
category popover, and the client `rebuildFromPreview` call are removed
(`apps/web/src/routes/onboarding/+page.svelte`, `apps/web/src/lib/api.ts`).

Why: the owner found the edit-then-rebuild step rigid, a forced detour between
the plan building and using it. The generated plan is already a complete starting
point, and the runner can change any week later from the app, so the preview
added a step without adding control. This supersedes the onboarding half of "Plan
warnings reach the runner": the engine's own warnings still show on the plan
overview, but the preview rebuild's warnings no longer reach the runner because
no rebuild runs in onboarding.

Rules out: a week-one edit step in onboarding, and preview rebuild warnings
surfacing there. The `POST /plans/preview` route and its rebuild stay in the API
as a server capability; only the onboarding call path is gone. Week one is still
whatever the engine generated for the start date picked in onboarding.

---

## Race recovery after a race scales with distance, and the race-week tail is recovery

2026-12-01

Decided: the days after a race are planned as recovery, not training, and the
run-free window scales with race distance. The race week drops any quality
session and long run from its tail, and the profile carries a `raceRecovery`
window: one rest day for the marathon, two for the half, and none forced for the
10k and the 5k, where an easy jog the next day is left open rather than required.

- **The race week's tail is recovery.** The race is the fixed event of its week,
  so the days after race day in that week carry no quality, no long run and no
  hard strength. The quality and long-run days that land there become easy runs,
  the same way a recovery week drops to easy running, and the race week is never
  planned heavier than the week before it, so the taper still comes down into the
  race.
- **The first days after the race carry no run at all, by distance.** One day for
  the marathon (easy running is supported from about day two, Martínez-Navarro
  2021, whose trial started at 48 hours, not 24), two for the half (the one
  imaging study says moderate or high intensity within three days slows repair,
  with an easy jog "from about day three" reasonable, Zhou 2026), and none for
  the 10k and 5k, where the evidence is thin and an easy jog the next day is
  plausible but not mandated. The run-free window is measured in absolute days
  from the race, so a race on a week's last day reaches into the first recovery
  week.
- **The whole easy weeks keep their per-distance counts** (marathon 3, half 2,
  10k and 5k 1) and stay easy running only, with mobility and stretching where
  the runner asked for them, and are never heavier than the build peak, which the
  engine already enforced.

Why: the owner's half-marathon plan put a tempo two days after the race and a
long run at the weekend, with an ordinary easy run the day after.
research/wave-11/race-recovery.md reads the evidence and states the flag is
correct: no source supports a tempo two days after a race at any distance, and
running at all on the day after a half or marathon is at best unsupported and at
worst contradicted. Muscle damage and soreness peak over the first one to three
days (Cheung 2003); marathon blood markers of muscle and inflammation damage are
still raised at 96 to 192 hours (Bernat-Adell 2021); a marathon trial found easy
to steady running from 48 hours did no harm but was not quality (Martínez-Navarro
2021); and a half is close to normal in about a week (Wang 2025). The engine
already added whole easy weeks after the race and cleared the session on race day
itself, but left the rest of the race week built as normal training, which is
where the tempo and the long run came from. The note also records that the
recovery-week counts and the exact day boundaries are chosen encodings, not trial
results, so the counts are kept as they were.

Rules out: a quality session, long run or hard strength after a race at any
distance; a run on the day after a half or marathon; forcing a rest day after a
10k or 5k that the thin evidence does not support; and changing the per-profile
recovery-week counts. See `packages/shared/src/goal-profiles.ts` (`raceRecovery`
per goal), `packages/shared/src/plan/engine.ts` (the race-week tail),
`packages/shared/src/plan/plan-quality.test.ts` (the `raceRecovery` invariant)
and research/wave-11/race-recovery.md.

---

## The why and week narration passes were losing their model text, so the pass, the prompt and the gate were fixed

2026-11-30

Decided: both the session why and the week paragraph were falling back to the
deterministic text, and the fix is in the pass, the prompt and the gate rather
than in the fallback.

- **The session why pass was failing at the model call.** It sent a plan's
  opening sessions in one large batch (up to 40) with a 20 second timeout, so a
  single dropped or slow call lost every line in the batch. On the one live plan
  no session carried a model-written why. The batch is now 12, a model failure is
  retried once, and the reply gets more room, so a transient drop costs a few
  lines rather than the whole pass.
- **The session why prompt now asks for something useful.** It was told to reword
  the engine's already-generic lines and add nothing, so even a faithful rewrite
  read as bland. It now writes a short note that says what the session is doing,
  why it sits where it does and how it fits the goal, and closes with one
  practical focus, while still adding no fact, number, distance or pace.
- **The week paragraph gate was throwing away good text.** The prompt handed the
  model the week's raw kilometres, so it wrote distances, and the unit-safety gate
  dropped the paragraph. On the one live plan only four of twenty weeks kept model
  text; the rest were the building weeks where a coach writes about distances. The
  model is now shown a unit-free view of the week (the volume move and the
  long-run arc in words), and the gate judges against that same view, so a figure
  the model could not have read is still the only thing rejected.
- **Both prompts now ask for the things that make a note worth reading** (what the
  week or session does, why it sits where it does, how it connects to the goal,
  and one focus) and ban restating the title or the week number. The week gate
  records why it dropped a paragraph, by rule, on the pass's `ai_jobs` row, so a
  fallback run is visible instead of silent.

Why: the owner reported that both the session why lines and the week paragraphs
read as bland and added nothing helpful. Reading the stored data showed the model
text was never reaching the page: the session why pass failed at the model call
and stored nothing, and the week gate rejected most paragraphs for a distance the
prompt had invited. Groundedness and specificity are the metric, and the model
narrates while the engine decides, so the pass had to be made to land and the
prompts made to ask for something worth reading. The unit-safety rules stay: a
stored why or paragraph still carries no distance or pace, and no figure the facts
did not supply.

Rules out: a large session-why batch with no retry; a reword prompt that forbids
anything beyond the original wording; handing the model raw kilometres; a week
gate that accepts a figure the model was not given or a distance in either unit;
and a fallback run that leaves no record of why it fell back.

See `packages/shared/src/plan/why-rephrase.ts` (the prompt and the line gate),
`apps/api/src/lib/session-why.ts` (the batch size and the retry), and
`apps/api/src/lib/week-narration.ts` (the unit-free model view, the prompt, the
gate and the reject reasons). Tests: `packages/shared/src/plan/why-rephrase.test.ts`,
`apps/api/src/lib/session-why.test.ts` and `apps/api/src/lib/week-narration.test.ts`.

---

## Every mobility session is titled Mobility, and the area it anchors on is the badge

2026-11-30

Decided: every mobility session the engine builds is now titled the plain
"Mobility" on every surface, and the area it anchors on is carried as a badge in
`prescription.focus`. This extends the part-based naming to the other two
engine paths: the vote-driven focus path (`composedMobilitySession`) and the
favorite path (`mobilitySession`) both take the title "Mobility" and set
`focus` to the area they anchor on (`FOCUS_AREA_TITLE`, such as "Hips and
glutes"), so the session card, the detail and the week all read "Mobility" with
the area in the pill. The general routine names no area, so it carries no badge.
The engine's reason composer now reads that field rather than the title:
`why.ts` `mobilityArea()` reads `prescription.focus`, so the role and day lines
still name the area without depending on the title spelling.

Why: the runner saw a mobility card whose name was its focus area ("Hips and
glutes") with a "Mobility" category badge, so the name and the badge said the
same thing twice in the wrong split. The part-based path already showed
"Mobility" with the area as a badge, so the two paths disagreed on the same
screen. The name should be the type and the badge should be the specifics,
matching how a run card reads "Easy run" under a "Run" badge.

Rules out: a mobility session named after its focus area on any surface; the
reason composer reading the session title to find the area; and a badge on the
general routine, which names no area.

Supersedes the parenthetical in "A mobility session is titled Mobility, and the
parts it covers are a badge" (2026-11-29) that kept the no-selection vote-driven
focus path's area titles. Everything else in that entry holds.

See `packages/shared/src/plan/engine.ts` (`composedMobilitySession`,
`mobilitySession`), `packages/shared/src/plan/why.ts` (`mobilityArea`),
`apps/web/src/lib/components/SessionCard.svelte` and `SessionDetail.svelte`
(they already render `prescription.focus` as the pill), and
`packages/shared/src/plan/engine.test.ts`,
`packages/shared/src/plan/mobility-variety.test.ts`,
`packages/shared/src/plan/stretch-parts.test.ts` and
`packages/shared/src/plan/why.test.ts` (updated to assert on the focus field).

---

## A narration pass writes only while the week it describes is unchanged, and never reports a newer plan ready

2026-11-29

Decided: the week-paragraph pass is guarded against a rebuild that lands while it
is running, in the follow-up to the narration change above.

- **A per-week revision.** `plan_weeks.narration_revision` (migration 0025) is
  bumped every time a rebuild replaces a week in place. A pass reads each week's
  revision before it calls the model and writes its paragraph only while the
  revision is unchanged, so a pass that started before a rebuild writes nothing
  for a week the rebuild moved on. This is why the pass is scheduled after the
  response but is still safe: the guarantee is in the write, not in timing.
- **A plan-level token.** Each rebuild marks the plan `pending` with a fresh
  `narrationToken` before it schedules its pass. A pass flips the plan to `ready`
  only while its token is still the current one, so a slow pass cannot report a
  newer plan as finalised. The pending write is made before the pass is
  scheduled, so a fast pass cannot be overwritten back to pending.
- **Facts come from the complete plan.** The pass reads `totalWeeks`, the
  previous week's volume and the long-run peak from the whole updated week list,
  not from the slice a rebuild touched. Volumes are summed from sessions rather
  than a stored total, so a week rebuilt from the runner's own sessions still
  reports its load. `/adapt`, `/preview` and the admin rebuild all build facts
  this way; `/preview` also rewrites the edited first week's paragraph when its
  sessions changed.
- **The guards are stricter.** The gate now rejects a distance written in words
  ("twelve kilometres"), not only digits, and understands the teens and tens, so
  an unsupported quantity in words ("thirteen hard sessions") is caught. The
  race clause counts completed seven-day intervals, so a race inside the current
  week reads as race week.

Why: a paragraph is stored prose about a plan the runner read. If a rebuild
replaces the week, prose built from the old numbers must not land, and the plan
must not read as finalised while newer text is still coming. The engine decides
the plan; the paragraph only narrates it, and it has to narrate the version that
exists.

Rules out: a stale pass restoring obsolete prose after a rebuild; a superseded
pass marking a newer plan ready; facts read from a partial week list; and a
distance or an unsupported quantity slipping through in words. Files:
`packages/shared/src/db/schema.ts` (the revision column), `apps/api/drizzle/0025_*`
(the migration), `apps/api/src/lib/week-narration.ts` (the guard, the complete-plan
facts, the number-word gate), `apps/api/src/routes/plans.ts` (`replaceWeeks`,
`/adapt`, `/preview`), `apps/api/src/routes/admin.ts` (the admin rebuild now
schedules its pass). Tests: `apps/api/src/lib/week-narration.test.ts` (the stale
write refusal, the token guard, the race-week boundary, the number-word gate, the
complete-plan facts).

---

## The week paragraph and the session why are written from the plan's own data, and the session whys are written on demand

2026-11-29

Decided: the plan page's week blurbs and the per-session why are now written by
the model from the plan's own data, grounded, instead of being templated.

- **Week paragraphs.** At plan creation each week gets one short paragraph,
  written from that week's real data (its phase, how its volume moves, its key
  sessions, where its long run sits on the arc, the goal and what comes next),
  saying why the week is shaped this way and how it helps the runner reach the
  goal. It is stored on a new `plan_weeks.narration_text` column (migration
  0024) and shown in place of the old templated blurb. Generation runs after the
  response (via `waitUntil`), so no request waits on the model. While it is
  pending the plan page shows a light cycling line (a few running puns) rather
  than a bare spinner, and quietly re-reads until the paragraphs land or it gives
  up after a few tries; the deterministic week reason is the fallback either way,
  so a week is never blank. The same pass re-runs for the weeks a rebuild
  changes (`/preview`, `/adapt`, the admin rebuild), so no stored paragraph ever
  describes numbers the plan no longer has.
- **Session whys.** The model's rewording of a session's reason is written for
  the opening two weeks at creation, and for the rest on demand when a session
  is first opened, then cached on the session. A new `POST /api/plans/why` takes
  the session ids just opened, writes the ones missing a why in one batch, and
  returns the cached why for each. The engine's structural reason
  (`whyStructured`) is shown instantly and stays as the fallback, so nothing ever
  blocks or shows an empty why.

Why: the week blurbs and the session whys read as templated and repetitive, and
the owner asked for prose written from the plan's own data that says why the week
is shaped as it is and how it helps the runner reach the goal. The corpus agrees
the model narrates while the engine decides (research/wave-6/plan-systems-landscape.md,
"the engine decides, the model narrates"), and groundedness is the metric that
matters. Writing the session whys on demand keeps a long plan from spending a
model call on weeks the runner may never open, while the opening weeks are ready
before the runner arrives.

Rules out: a templated week blurb shown when the model can write one; a bare
spinner while the plan finalises; a stored paragraph or why that states a number
the data did not carry, bakes in a distance or a pace, or gives medical advice;
a rewritten week left describing a plan the rebuild replaced; and any prose path
that skips the writing rules or the sanitizer. Files:
`packages/shared/src/db/schema.ts` (the column), `apps/api/drizzle/0024_*`
(the migration), `apps/api/src/lib/week-narration.ts` (the pure prompt, parser,
gate and template, plus the store pass), `apps/api/src/lib/session-why.ts`
(`WHY_WEEKS_AT_CREATION`, `creationWhyTargets`, `onDemandWhyTargets`,
`toStoredWhyInputs`), `apps/api/src/routes/plans.ts` (`/generate`, `/preview`,
`/adapt`, `POST /why`), `apps/web/src/routes/progress/plan/+page.svelte`,
`apps/web/src/lib/weekNarration.ts`, `apps/web/src/lib/narrationPuns.ts`,
`apps/web/src/lib/components/SessionDetail.svelte`. Tests:
`apps/api/src/lib/week-narration.test.ts` (the prompt from the plan data, the
parse and the gate, the per-week fallback, the template; the model call itself
is not unit tested), `apps/api/src/lib/session-why.test.ts` (the creation and
on-demand selection), `apps/web/src/lib/narrationPuns.test.ts` (the pun
rotation) and `apps/web/src/lib/weekNarration.test.ts` (the blurb and fallback
rules).

---

## A mobility session's length follows the day: the rest day carries the long form

2026-11-29

Decided: on the part-based mobility path the longer form now lands on a rest day
rather than on every second session by index. A rest day is a day with no run,
strength or sport, and the placement still pairs mobility with a day that already
has a session first, so a rest day is the fallback. When a composed session lands
on a rest day it covers one more selected part, so it carries two or more parts
and runs longer (about eight to eleven minutes at the top of the set ramp); a
post-run session keeps the base coverage and stays short. The engine works out
the day each composed session will land on up front, using the same candidate
order and favorite alternation the placement loop uses, and passes a `long` flag
into `sessionCoverage`, so the length follows the day rather than a fixed
`index % 2` alternation. Everything else holds: the anchor dose is committed up
front and never trimmed, the rotation still covers every selected part across the
week, and the weekly per-target plateau still caps the set count. If the week's
budget is already spent, the set count drops and the rest day keeps the short
form rather than passing the plateau: the long form is the shape, the budget is
the ceiling.

Why: on a rest day the mobility sessions came out at four to six minutes because
the short and long forms alternated by session index, so a rest-day session could
be the short one and a post-run session the long one. The owner expected the rest
day, which has the time, to carry the longer session. The research supports it:
the acute flexibility effect is maximised at about four minutes per session and
the chronic effect plateaus at about ten minutes a week per target muscle, so a
longer session is fine when it covers more parts and the weekly budget is the
ceiling (research/wave-7/17b, Ingram 2025). This supersedes the "one more on the
longer session of a week with room" rule in "Mobility ramps its sets with the
plan phase, and each session is sized to what it covers" (2026-11-29); the set
ramp, the up-front anchor commitment and the plateau cap all stay.

Rules out: a long form triggered by session index parity rather than the day; a
post-run session carrying the long form; a rest-day long form that trims an
anchor hold or drops a selected part from the rotation; and a session that passes
the weekly plateau to reach the long form.

See `packages/shared/src/plan/mobility-plan.ts` (`sessionCoverage` takes the long
flag), `packages/shared/src/plan/engine.ts` (the mobility branch works out each
composed session's day and passes the flag), and
`packages/shared/src/plan/stretch-parts.test.ts` (the rest day gets the long
form, a post-run day stays short, the anchor dose and the rotation hold; the old
alternation test is updated).

---

## An insight must change what the runner does next, or say nothing

2026-11-29

Decided: a day insight is only worth writing when it does at least one of three
things: it changes what the runner does next, it names something they could not
read off their own log, or it connects today to the plan ahead. A restatement of
the day ("you ran 8.1 km, as planned") does none of them, so it is not an
insight and is never written. The pass now reads the plan and the logs together
rather than the day's log alone: the day's sessions, the rest of the week still
to come, and the week's running tally (planned, logged, skipped) are all in the
facts. A pure selector (`selectInsightFocus`) picks one angle, in this order:

1. a key session (the long run or a quality session) was skipped this week, so
   the read is about absorbing it and pointing at what is left;
2. a key session falls in the next two days, so the read shapes it;
3. a logged run went well past its plan (at least 1.2x and at least 2 km over),
   so the read is about the overshoot;
4. easy days were logged hard (RPE 7 or more) twice or more across the week, a
   pattern across days.

When none holds, the day has nothing the runner could not already see, so the
pass stores and returns the explicit empty state, "Nothing worth flagging
today", as a row whose `kind` is `empty`, and the model is not called. A written
read stores `kind: 'insight'`. The card styles the two apart: the empty state
shows as a quiet line, not as a written read.

Why: a real plan produced insights that only reworded the day, so they added
nothing the runner could not already read off the log. The owner asked for
advice that shapes an upcoming workout, a read when a goal was missed or
exceeded, a pattern across days, or a concrete next step, and for the app to say
so rather than pad when there is nothing useful. The corpus agrees that the
model narrates and the engine decides (research/wave-6/plan-systems-landscape.md,
"the engine decides, the model narrates"; groundedness is the metric that
matters), and that low adherence is a prompt to adjust the plan rather than to
shame the runner and that a missed session is normal noise, not a debt to repay
(research/wave-4/progress-metrics.json; research/wave-4/adaptive-rules.json).
That is why a skipped key session reads as absorb-and-move-on with no catch-up
suggested, and why the empty state is preferred to filler. This annotates "A day
insight is grounded in the facts and stored once per day" (2026-11-26): its
grounding, its once-per-day storage, its log fingerprint and its number gate all
stay; what changes is the input (plan and logs, not the day alone), the
selection, and the explicit empty state.

Rules out: a restatement of the day as an insight; a padded sentence when
nothing is worth flagging; a model call when the selector finds no focus; a
"catch up the missed distance" suggestion; a number the facts did not carry; and
the empty state and a written read being styled the same. Files:
`apps/api/src/lib/insights.ts` (`selectInsightFocus`, `buildInsightPrompt`,
`EMPTY_INSIGHT`), `apps/api/src/routes/insights.ts`, the new `day_insights.kind`
column (migration 0023), and `apps/web/src/lib/components/InsightsCard.svelte`.
Tests: `apps/api/src/lib/insights.test.ts` (the pure selection and gating, the
empty state, the fingerprint and the number gate; the model call itself is not
unit tested).

---

## A mobility session is titled Mobility, and the parts it covers are a badge

2026-11-29

Decided: a composed mobility session built from the runner's selected stretch
parts is now titled the plain "Mobility" and carries the parts it covers as a
badge on the prescription (`focus`), the way a strength day carries its lean as
a pill. The badge names the parts the session's own holds cover, the anchor part
first, joined with " + " and capped at three so it reads at a glance; a session
that covers more still runs every covered part's holds, the badge just names the
leading ones. The session card and the detail show "Mobility" with the parts in
the badge; the guided player shows the title alone, "Mobility", and names each
hold in its steps. So the roaming stretch, which cycles the whole library, can
never make the title claim one part the session does not. The drill-to-part
mapping was checked and is honest: a calves anchor is built from calf holds
only, and the doorway chest stretch reaches a calves session as the roaming
stretch, not through a mislabelled drill, so the title change is the whole fix.
The runs, the strength composition titles and the walks are untouched, and the
no-selection vote-driven focus path keeps its area titles (the entry "Mobility
anchors on the parts the runner selected, and varies in parts and length" froze
that path so an existing plan does not change).

Why: a real plan titled a session after the part its anchor covered ("Calves"),
but the session also carried the roaming stretch, which can come from another
part, so a runner saw a session titled "Calves" that contained a doorway chest
stretch. The title was the lie; the parts belong in a badge, the same way the
strength lean became a pill so the composition title and the lean never clash.

Rules out: a mobility session titled after one part while it covers another; a
badge that names more than three parts; any change to the runs, the strength
composition titles or the walks; and any change to the no-selection focus path's
titles.

See `packages/shared/src/plan/engine.ts` (`composedPartMobilitySession`),
`packages/shared/src/plan/mobility-plan.ts` (`stretchPartsBadge`),
`apps/web/src/lib/components/SessionCard.svelte` and `SessionDetail.svelte`, and
`packages/shared/src/plan/stretch-parts.test.ts`.

---

## The calendar week drives the week stats, the plan week stays for the plan

2026-11-29

Decided: the Today week-so-far card and the Progress week metrics group by the
runner's calendar week (their week start, Monday by default and Sunday when they
set it), not the plan's own week. A calendar week runs from the runner's week
start to the day before the next one, so in its first week a plan that began on a
Sunday shows only that Sunday when the week starts on Monday: that calendar week
ends on the plan's first day, and the Monday after opens the next one. The week
boundary is extracted into
`apps/web/src/lib/calendarWeek.ts` (`calendarWeek`, `startOfWeekIso`,
`weekColumn`, `weekdayIndexFromIso`, `weekDates`) with a colocated test, and
`plan.ts` re-exports the week helpers so there is one implementation. The weekly
distance bucket and the last-weeks series in `metrics.ts` take the runner's week
start too. The plan's own week is kept where it is the right unit: the plan
structure, the phases, the calendar's plan-week sections (`calendarWeeks.ts`)
and the day panel's week number.

Why: the two weeks are different ideas and the card conflated them. The plan week
begins on the plan's start day and drives the plan; the runner's week is the
calendar week they are living in. When a plan starts on a Sunday and the runner's
week starts on Monday, the card showed a week that began on the Sunday, so its
numbers were not the week the runner was in. The Today strip already read the
calendar week; the stats now agree with it, and the progress week metrics agree
with the strip.

Rules out: a week stat grouped by the plan's start day when it should follow the
runner's week start; a second implementation of the week boundary; and reading
the calendar's plan-week sections or the plan structure as the runner's week.

See `apps/web/src/lib/calendarWeek.ts`, `apps/web/src/lib/plan.ts`
(`sessionsByDate` and the re-exports), `apps/web/src/lib/metrics.ts`
(`weeklyKmSeries`, `volumeBuckets`), the today and progress routes, and the test
`apps/web/src/lib/calendarWeek.test.ts`.

---

## Mobility ramps its sets with the plan phase, and each session is sized to what it covers

2026-11-29

Decided: mobility holds now run a set count that ramps with the plan phase rather
than a fixed two rounds: base one set, build two, peak three, recovery one. The
set count is capped so no target muscle passes the weekly static plateau (about
600 seconds, ten minutes a week per muscle) and no single session passes a
fifteen-minute ceiling. A session covers more parts when the week has few sessions
for the selection, and one more on the longer session of a week with room, so the
length scales with coverage and varies session to session rather than sitting at
four to five minutes. The anchor holds are committed up front at the session's set
count and are never trimmed by the roaming stretch or by the coverage. The
low-volume running weeks and the run warm-up and cool-down paths are untouched.

Why: research/wave-7/17b says the chronic range gain is driven by cumulative
stretch time per muscle and plateaus at about ten minutes a week per muscle
(Ingram 2025), that the acute effect is maximised at about four minutes per
session, that the weekly distribution barely matters once a muscle gets its total
(Konrad 2024), and that a programme can progress by adding a second and then a
third set inside that budget (Warneke 2025). The old fixed two rounds made every
session about the same length, so stretches could not ramp the way running volume
does. This entry supersedes the "two holds of two rounds" dose and the fixed
session lengths in the entry "Mobility anchors on the parts the runner selected,
and varies in parts and length"; it also lifts that entry's rule against changing
the no-selection focus path, so both mobility paths ramp.

Rules out: a session that runs past the weekly plateau on any target; a session
that runs past fifteen minutes; a session that shrinks when it covers more parts;
a fixed two-round session; and any change to the low-volume running weeks or the
run warm-up and cool-down rotation.

See `research/wave-7/17b-stretch-variety-dose.json`,
`packages/shared/src/plan/mobility-plan.ts` (`HOLD_ROUNDS_BY_PHASE`,
`plannedHoldRounds`, `roundsWithinBudget`, `roundsWithinSession`,
`sessionCoverage`), `packages/shared/src/plan/engine.ts` (the mobility branch and
the composed session builders), and the tests in
`packages/shared/src/plan/stretch-parts.test.ts`.

---

## Mobility anchors on the parts the runner selected, and varies in parts and length

2026-11-29

Decided: mobility can be built from a new `Baseline.stretchParts` field, the parts
the runner picks in onboarding, all that apply, in the finer stretch vocabulary
(quads, hamstrings, glutes, calves, adductors, hips, chest, back, shoulders; a
subset of the body-part list in `workout-filters.ts`). Each existing drill is
mapped to the parts it works through its own targets and that same body-part map.
The anchor then rotates across the selected parts, so each selected part anchors
its own session across the week at the 17b dose (two holds of two rounds at 30 to
45 seconds), rather than one focus forever. Each part's two anchor holds share no
canonical target, so a part that anchors every session still splits its dose
across two muscles and stays under the static plateau. Where the library holds for
a part all share one target (the leg parts, whose holds all name the same
headline muscle), a real, runnable isolating hold was added to the stretch
library: `Side-lying vastus lateralis stretch`, `Seated hamstring stretch with leg
rotation`, `Standing gracilis stretch`, `Soleus wall stretch`, `Couch stretch for
the hip flexors`, `Corner chest stretch`. The session length varies: the roaming
stretch covers the parts not anchored that day, and on a week with room a session
covers a second part as well, so a single-part session runs about five minutes and
a two-part session about eight. The niggle, terrain and activity votes still order
which selected part anchors first, through a fine-part vote map. With no selection
the engine keeps the older vote-driven focus path unchanged, so an existing plan
does not change.

Why: a real plan gave the runner the same five-minute "Hips and glutes" session
every time, because the focus was chosen once and never varied. Research/wave-7/17b
says variety's value is coverage and adherence, and that a stretch programme works
best when it reaches the parts a runner actually tightens, at two to three sets of
30 to 45 seconds per stretch and about five to ten minutes a week per muscle, never
past the plateau. Letting the runner choose the parts and rotating the anchor
across them gives each chosen part its own session and its dose, while the roaming
stretch keeps coverage of the rest and the second-part session keeps the work long
enough on the weeks with room. The added holds fill the only gap the library had:
without them a part could not anchor a disjoint pair, and one part anchoring every
session would run its single shared muscle past the plateau. The vote map keeps the
old signals (a named niggle counts most, then terrain, then the sports) deciding
which part leads.

Rules out: one fixed focus for every session; a selection that shortens the anchor
or drops a part's dose; an anchor pair that shares a target; a week that passes the
static plateau on any target; and any change to the no-selection focus path, so an
existing plan rebuilds the same. See `research/wave-7/17b-stretch-variety-dose.json`,
`packages/shared/src/plan/mobility-plan.ts` (`STRETCH_PART_ANCHORS`,
`STRETCH_PART_HOLDS`, `orderStretchParts`, `partSessionRoutine`),
`packages/shared/src/plan/engine.ts` (the part-based mobility branch),
`packages/shared/src/plan/stretches.ts` (the added holds), and the tests in
`packages/shared/src/plan/stretch-parts.test.ts`.

---

---

## A catch-up ramp carries a below-par runner to the goal when the runway is short

2026-11-29

Decided: when a race goal's runner starts well below what the goal needs and the
weeks available cannot reach the goal long run at the gentle rate, the plan builds
at a steeper, evidence-bounded weekly step (about twenty percent) instead of
shipping a long run far under the goal and only warning about it. A runner at or
above par, or one with the weeks to build gently, keeps the steady ramp and is
never pushed.

- "Below par" is a starting week lighter than the week the goal's own peak must
  sit inside at the normal share ceiling, `peak / LONG_RUN_SHARE_CEILING` (about
  42 km for a half marathon, whose peak is now the race distance, 21.1 km).
  "Runway too short" is the reach the gentle plan actually delivers in the build
  weeks landing under the goal peak. Both must hold; the catch-up is off
  otherwise.
- The gentle reach is the delivered reach, not a bare ten percent long-run climb:
  the long run cannot outrun the week that carries it, so it is the smaller of
  the long-run arc's ten percent climb and the week the eight percent bridge
  reaches, times the week's long-run share ceiling. A half-marathon beginner at
  12.6 km a week on steady with fifteen build weeks used to be judged reachable
  (the arc alone cleared the peak) while the delivered long run was about 87
  percent of the goal; the delivered reach turns the catch-up on for it.
- The catch-up ceiling is 20 percent a week (`CATCHUP_STEP_CEILING`), applied to
  both the week bridge and the long-run arc. A catch-up builds continuously, so
  its stepback weeks are dropped and its two-week progression bound is the square
  of the ceiling (about 44 percent), which the backtest now checks as the ceiling
  in use.
- A catch-up holds the ceiling on the weeks the runner actually gets, across an
  eased or held week: session shaping can dip a single week while the bridge
  trend keeps climbing, so the week after an ease or hold is capped against the
  delivered week before and the week two before. Before this, an ease then a hold
  then a resume reached a two-week rise of 1.48, past the 1.44 ceiling.
- Both ramps anchor on the runner's intended ease-in week volume read straight
  from the base and the build preference, not from the delivered first week. For
  a very low start the low-volume floor had lifted the delivered week, and
  recovering the anchor from it inflated the start so the bridge undershot its
  own peak. The anchor is now exact for every start.
- The honest "cannot reach the goal" warning stays, for the case even the
  catch-up cannot reach in the weeks available.

Why: a real half-marathon plan for a beginner at 6.4 km a week peaked its long run
at 7.7 km and then raced 21.1 km, warning it built to about 41 percent of what the
goal wants. The cause was the conservative step: the bridge cap of eight percent
and the weekly cap of ten left no way to reach the profile's own long-run target
(the race distance, 21.1 km) from a low start in seventeen build weeks. The science
does not support the ten percent rule that tightly: the 10 percent rule has weak
direct support, a systematic review found no difference between a 10 and a 24
percent average weekly increase (Damsted et al. 2018), and a half-marathon cohort
found more injury only at 20 to 60 percent weekly increases (Damsted et al. 2019),
with increases over about 30 percent across two weeks raising early risk (Nielsen
et al. 2014). About 20 percent a week is therefore the defensible ceiling for a
genuine catch-up. With it, the reported plan peaks the long run at 21.1 km and no
longer warns; a runner already at 30 km a week reaches the same peak on the
gentle ramp with no step past about eight percent.

Rules out: a plan that ships a long run far under the goal long run and only warns;
a catch-up applied to a runner already at or above par; a catch-up that keeps
stepback weeks and so exceeds the weekly ceiling twice over; an ease or hold that
lets the delivered week rebound past the ceiling; an eligibility test that reads
the long-run arc alone and ignores the week that carries it; and an anchor taken
from the pro-rated or floored delivery week rather than the runner's intended
ease-in volume.

Cites: research/wave-1/1a-periodization.json; packages/shared/src/plan/engine.ts
(CATCHUP_STEP_CEILING, planTargets, volumeCurve); the ramp tests in
packages/shared/src/plan/volume-ramp.test.ts, engine.test.ts and
plan-quality.test.ts.

## The half-marathon long run now builds to the race distance

2026-11-29

Decided: the half-marathon profile's long run peaks at the race distance,
`peakFractionOfRace` 1.0 (21.1 km), up from 0.9 (about 19 km), and its `maxKm`
cap rises from 20 to 23 so the cap does not clip the target. Nothing else in the
half profile changes, and no other profile changes. The goal-derived peak, the
runway sizing the bridge, the partial-week rule and the long-run share ceiling
all stay as they are.

Why: research/wave-2/6a (Fokkema et al, 2020, 556 half-marathon participants).
In that cohort, runners whose longest run exceeded 21 km finished about four
minutes faster (beta -3.87 min, 95% CI -6.31 to -1.44), with less decline in
pace during the race and no increase in running-related injury; a weekly volume
above about 32 km was associated with a similar gain. The finding is
observational, so reverse causation is possible: faster runners may simply train
longer. It is an association, not a proven prescription, and it is treated that
way here. That is why the change touches the one number the evidence speaks to,
the race distance the long run builds to, and nothing further. The classic half
peak of about 19 km is a coaching convention, the way the marathon's 0.8 of 42.2
km is the researched classic at about 33.8 km. The corpus gives no figure for
the 5k or 10k long runs, so those factors stay as they are rather than moving on
a guess.

Rules out: a half long run that stops short of the race distance; raising
`maxKm` without the fraction or the fraction without a cap that clears it; and
reading the finding as causal, or as support for raising the other profiles.

Cites: research/wave-2/6a-10k-half-specifics.json ("Half marathon - volume and
long run"); `packages/shared/src/goal-profiles.ts`; the profile test in
`packages/shared/src/goal-profiles.test.ts`.

---

## The volume bridge and the long-run arc share one anchor, the runner's own ease-in week

2026-11-28

Decided: the long-run arc is anchored on the runner's own weekly volume as the
ease-in sets it, the same anchor the volume bridge uses, not on the pro-rated
delivery week. This replaces "The volume and long-run ramps start from the ease-in
week, so a short first week steps up instead of jumping" (2026-11-28), which
anchored the long-run arc on the delivered week while the volume bridge was later
returned to the runner's own volume.

- Week one is still a pro-rated delivery week: fewer or shorter sessions, a
  genuinely short first week, and exempt from the week-over-week ceiling.
- Both ramps now start from the runner's own first week as the ease-in sets it, so
  they cannot disagree. Every later week grows from the week before it inside the
  about ten percent ceiling, with a stepback week measured over two weeks.
- The long-run arc keeps its falling share of the week (research/wave-6, section
  5): the long run is a larger share of a small week and a smaller share of a big
  one, capped by the goal's own peak, with the runway still sizing the bridge.

Why: anchoring only the volume bridge on the runner's own volume left the long-run
arc trailing far under the week's own share for its first weeks. A half-marathon
beginner reporting 19.3 km a week who started on a Friday got weeks of 5.8, 8.5, 9,
13.4 km. Weeks two and three could not fill their own target, because the long run
was held near 3 km and the easy run is capped under the long run, so the week came
up short. Week four then fell below the low-volume threshold, where the floor that
lets a short week hold its long run lifted the long run to fill the week, and the
week jumped 49 percent over week three. With one anchor the same plan runs 5.8,
14.4, 15.4, 14.7 km and the long run steps 6.5, 7, 6.6 km, holding the ceiling.

Rules out: a long-run arc anchored on the pro-rated delivery week while the volume
bridge starts from the runner's own volume, and any week-to-week jump the
low-volume long-run floor would otherwise produce at the threshold.

Cites: packages/shared/src/plan/engine.ts (planTargets, volumeCurve); the ramp
tests in packages/shared/src/plan/volume-ramp.test.ts and engine.test.ts.

## The volume and long-run ramps start from the ease-in week, so a short first week steps up instead of jumping

2026-11-28

Decided: the volume bridge and the long-run arc both start from week one as the
runner sees it, the delivered ease-in week, rather than from the un-prorated
ease-in volume.

- A plan that starts after Monday opens with a short first week: its target is
  pro-rated to the days left in the calendar week the runner started in. That
  delivered week is now the first point of both ramps. Every later week grows from
  the week before it inside the ceiling the engine already enforces, about ten
  percent week over week, with a stepback week measured over two weeks (the
  two-week-safe check), so no week jumps. Week one to week two is covered by the
  same rule.
- The long-run arc starts from that same delivered week's own share of the week,
  so the first long run lands at a low share of the peak and grows from there,
  instead of opening near the peak in week two. The long run stays a share of the
  ramped week, and the peak stays goal-derived.

Why: a real 5k plan for a beginner reporting 19.3 km a week who started on a
Friday delivered 5.8 km in week one, then about 14 km with a 6.3 km long run in
week two. That is a 141 percent jump and a long run at 63 percent of the peak in
its first appearance. The old ramp opened week two on the un-prorated ease-in
volume (about 13.5 km), so the short first week was a dip the next week resumed
rather than a real step. The ease-in week is now the first point of the bridge, so
the runner sees 5.8 km then 6.4 km, and the first long run is 3.6 km, a low share
of the peak. The peak stays goal-derived, the runway still sizes the bridge, the
preference still sets the starting fraction, and the goal cap stays a guard.

Rules out: a ramp that resumes the un-prorated ease-in volume in week two, and a
first long run that opens near the plan peak.

Cites: packages/shared/src/plan/engine.ts (volumeCurve, planTargets); the ramp
tests in packages/shared/src/plan/volume-ramp.test.ts and engine.test.ts.

## A hold runs as distinct sets, and stretch sets take no rest between them

2026-11-28

Decided: a mobility hold that carries `sets` runs as that many distinct sets in
the player, the way a strength move's sets do: each set is its own slot with the
set counter, the hold's why shows on every set, and the session ends after the
last set. The display reads the hold once at its dose ("2 x 40s"), so the row and
the player agree. No rest is placed between stretch sets. 17b prescribes 2 to 3
sets of 30 to 45 seconds per stretch with 60 seconds as the ceiling and says
nothing about rest between sets; the dose evidence counts cumulative stretch time
per session (about 4 minutes acute) and per week per muscle (about 10 minutes
chronic), and found frequency, intensity and technique did not moderate the
gains, so there is no researched rest to follow. The sets therefore run back to
back, separated only by the player's own step countdown as a brief transition,
and no strength rest band or rest card is inserted between them. This is a
deliberate choice: it does not invent a rest the evidence does not support. A
hold's total time under stretch stays `durationSec * sets`, and the low-volume and
strength paths are untouched. This annotates "A mobility hold reads once at its
dose, and the title stays the stated focus" (2026-11-28): the dose and the display
both stay, and this records the playback and the no-rest choice that entry left
implicit.

Why: the row read "2 x 40s" while the workout stores one hold step, so the player
has to run the step's own `sets` to match what the row reads. That expansion
landed with the dose change (#325); this entry records the playback contract and
the rest choice so neither is guessed at again, and the client regression tests
now hold the hold-set expansion, the single-round hold, the shared set numbering
with work sets, that a rest card takes no number, and the unchanged total time
(apps/web/src/lib/plan.test.ts).

Rules out: a hold that plays once under a dose row reading more than one set; a
rest card, or a strength rest band, between stretch sets; and any change to the
time under stretch or to the strength and low-volume paths.

Files: `packages/shared/src/plan/mobility.ts` (`drillBlock`),
`apps/web/src/lib/plan.ts` (`expandSteps`),
`apps/web/src/lib/components/SessionPlayer.svelte`,
`apps/web/src/lib/components/SessionDetail.svelte`. Test:
`apps/web/src/lib/plan.test.ts`.

---

## A low-volume week is shaped for its volume, the beginner base follows the running-only figure, and the volume cap is a guard

2026-11-28

Decided: three connected changes to the volume ramp.

- The beginner base in `suggestedWeeklyKm` drops from 12 km to 5 km, so a beginner
  5k suggestion is 4 km a week. This is the running-only derivation, not the
  walk-inclusive duration band: Couch to 5K week one is eight running minutes a
  session, 24 a week, about 3.7 km at a novice easy pace, and the one randomized
  start-to-run trial began obese novices at 3 km a week and saw fewer injuries
  than at 6 km (Bertelsen 2018). The old 12 km was the engine's floor, not the
  evidence's figure (research/wave-10/novice-starting-volume.md, superseded there
  by its addendum). Intermediate and advanced bases (35, 55) and the goal and age
  factors are unchanged, so the tiers stay ordered.
- A low-volume week (below 14 km) is now shaped for its volume. It opens with two
  short easy runs, down to about 1.2 km each, instead of one run that swells to
  carry the whole week. Its long run may take up to 0.62 of the week, easing back
  to half by 14 km, so a short week keeps a long run rather than dropping it. A
  week below 8 km carries no quality session, because a hard session would be most
  of what the runner sees. The long run's floor and the delivered easy-run floor
  drop to about 1.2 km on a short week. Above 14 km nothing changes.
- `baseWeeklyKm` no longer caps the reported volume at the goal-and-experience
  suggestion for every runner. The reported volume is the start, eased in by the
  preference, and the cap is now a guard: it applies only when the report is above
  the next tier's suggestion (inconsistent with the stated experience, as a
  beginner claiming an advanced runner's mileage is), in which case the plan opens
  at the experience figure and `planProjection` records `cappedFrom` so the screen
  can say the build starts from the goal ramp, not the report. An advanced runner
  has no tier above, so nothing caps their report.

Why: the floor recorded in wave-10 blocked the researched start. Below a beginner
5k suggestion of about 10 km a week the plan's light weeks collapsed into a single
quality run, and the hard invariants (the two-week progression ceiling, the
long-run share ceiling and the no-token-run rule) failed. Those invariants are
rescaled for low volume rather than weakened elsewhere: the long-run share ceiling
is half the week at normal volume and up to 0.62 on a short week, and the
no-token-run floor is fifteen minutes normally and the week's own short real run
(about eight minutes, 1.2 km) on a low-volume week. At low volume a bigger
long-run share and shorter runs are arithmetic, not a fault, and a hard session or
a long run that is most of a short week is worse than dropping it. The cap change
fixes the other side of the same problem: a beginner reporting 23 km a week for a
half marathon was cut to about 13, a step back from their real volume. The
invariant rescale, the new week shape and the guard are the low-volume fix the
old note asked for. The peak stays goal-derived, the runway still sizes the
bridge, and the preference still sets the starting fraction.

Rules out: a fixed beginner base of 12 km; a low-volume week that collapses into a
single run (quality or long); a long run over the low-volume share ceiling; a
delivered run under a short week's real-run floor; and capping every reported
volume at the goal suggestion (the 23 km beginner on a half marathon now starts
near 23, while an implausible 60 km beginner 5k report is capped to the 4 km
figure with `cappedFrom` set). See `packages/shared/src/plan/recommend.ts`,
`packages/shared/src/plan/engine.ts`, `packages/shared/src/plan/projection.ts`,
the rescaled rows in SYSTEM.md, and the tests in `recommend.test.ts`,
`engine.test.ts`, `volume-ramp.test.ts` and `plan-quality.test.ts`.

---

## A beginner opens at a duration-derived starting volume, at the engine's floor

2026-11-28

Decided: `suggestedWeeklyKm` gets a new beginner base, 12 km, and reordered goal
factors (marathon 1.25, half-marathon 1.1, 10k 0.9, 5k 0.8, whole-fitness 0.9).
A beginner 5k suggestion moves from 15 to 10 km, so with the engine's ease-in
start (70 percent in week one) the first easy runs open at 3.5 km (about 20 to 25
minutes) instead of 4.5 km. The intermediate and advanced bases (35 and 55) stay.
The age volume factor is untouched, because the evidence in this pass is about
novices, not masters. The engine's cap (`baseWeeklyKm` uses the suggestion as the
ceiling on a reported volume) and the onboarding fallback (`recommendWeeklyKm`)
are unchanged, so the signature and every caller keep working.

Why: research/wave-10/novice-starting-volume.md. The number is running distance,
not time on feet. National guidance fixes no starting running distance: adults
build toward 150 minutes a week of moderate activity, walking included, and start
below it (WHO 2020; ACSM 2011; AHA restating the US guidelines; NHS), but that is
activity and cannot be read as running km. The running-only evidence is smaller:
Couch to 5K week one is 24 running minutes, about 3.7 km, and the one randomized
start-to-run trial began obese novices at 3 km a week and saw fewer injuries than
at 6 km (Bertelsen 2018). The evidence therefore points to a novice start of a few
km a week, far below the old 20 km. The engine cannot deliver a start that low:
its hard invariants (the two-week progression ceiling, the long-run share ceiling
and the no-token-run rule) reject a beginner 5k suggestion below about 10 km a
week, where the plan's light weeks collapse and the backtest fails. So a beginner
5k sits at that 10 km floor, which with the 5k factor is a 12 km base, and the
plan eases in to 70 percent of it (about two 3.5 km easy runs in week one). 12 km
is the engine's floor, not the evidence's figure. The old 20 km base pushed a 5k
beginner's first easy run to 4.5 km. The progression evidence does not raise the
start: GRONORUN found no injury benefit from a graded 10 percent ramp (Buist
2008), a novice cohort found only a non-significant trend above a 30 percent
two-week rise (Nielsen 2014), and the newer signal is a single-session distance
spike rather than the weekly rate (Frandsen 2025). The long run's share at low
volume (wave 6, sections 4 and 5) is what the floor protects. The goal factor
keeps its direction (a marathon beginner above a 5k beginner) because a longer
goal's plans assume more base (wave 6, section 6, Higdon), but a novice's start is
set by the person, so the factor is a mild nudge and its magnitude is a chosen
encoding.

Rules out: a fixed beginner base of 20 km, a beginner 5k opening its easy runs
near 4.5 km, a goal factor that drives a novice's start rather than nudging it, a
beginner base below the engine's floor (it breaks the backtest invariants), and
any change to the age factor or the engine's cap. See
research/wave-10/novice-starting-volume.md, `packages/shared/src/plan/recommend.ts`,
and the tests in `recommend.test.ts`, `engine.test.ts` and `volume-ramp.test.ts`.

---

## A mobility hold reads once at its dose, and the title stays the stated focus

2026-11-28

Decided: a mobility hold is one step in the workout, carrying its rounds as the
step's `sets` and its length as `durationSec`, so the detail shows one row per
hold reading "2 x 40s" and the player still runs both rounds through the existing
set mechanism (a round counter on the card). The engine's drill-to-step mapping
stops emitting one step per round, so a hold never appears as two identical rows.
The dose is untouched: a hold's time under stretch is still `durationSec * rounds`
and a session's length is still the sum of its parts. The second anchor hold
already rotates within the focus by a stable hash of the plan seed, the week and
the session index, so it changes session to session; the session summary now names
both anchor holds, so a run of same-focus sessions reads as different sessions
instead of one routine. The session title stays the stated focus area and never
names the roaming stretch. This annotates "Mobility and run drills rotate visibly
while the anchor holds" (2026-11-28): the anchor, its dose, the second-hold
rotation and the run drill rotation all stay; only the presentation of a hold and
the summary wording change.

Why: a real 25-week plan listed every hold twice in a row, the same stretch and
then the same stretch again, because the mapping wrote one step per round, and a
run of sessions titled "Hips and glutes" (114 of 233 in a real plan) read as one
routine. Research/wave-7/17b prescribes 2 to 3 sets of 30 to 45 seconds per
stretch with 60 seconds as a ceiling, so the dose was already right and only the
presentation read as a bug. Naming the roaming area in the title was rejected
because the roam is a coverage and adherence device that deliberately reaches
outside the runner's stated area, and 17b says variety must never come at the
anchor's expense; the title names the anchor, which stays the stated tight area,
and the session's changing parts belong in the summary and the hold list.

Rules out: one step per round for a hold, a session that lists the same hold
twice, a title that names the roaming area, and any change to the time under
stretch, the anchor's dose or the stated focus. See
research/wave-7/17b-stretch-variety-dose.json,
`packages/shared/src/plan/mobility.ts` and `engine.ts`, and the hold rows in
`apps/web/src/lib/components/SessionDetail.svelte` and `SessionPlayer.svelte`.

---

## Plans are seeded per runner, strength walks a longer rotation, and week one starts at the start date

2026-11-28

Decided: the plan seed stops being the constant 1. The API derives it from the
plan's own identity, a hash of the runner's id and the plan's start date
(`planSeed` in `catalog.ts`), and passes it as `input.seed` on generate, preview,
adapt and the admin rebuild, so a regeneration of the same plan rebuilds the same
rotations while two runners get different ones. The strength builder replaces its
per-slot hash into the tier pool with a walking cursor per pattern: each pattern
has one stable, plan-seeded order (the runner's own tool first, then the rest of
the tier, then bodyweight, then any move), and a slot takes the next fresh move
by walking that order from the cursor, which advances past the move taken. A move
therefore does not return until the pattern's order has been walked, and the
three-session recency window stays as a guard. The cursor is kept for the whole
plan, so it walks across weeks rather than resetting each session, and the
accessory order still varies by the session seed so the week's two days differ in
order. The any-move fallback widens from a thin tier only when the pattern's
proper pool has no fresh move, and it respects the runner's level and the
base-phase loaded gate, so a beginner never draws an advanced progression; the
machine tier's knee-extension pool is two moves and the band tier has two or
three for most patterns, so a slot there still returns sooner. Week one already
begins at the start date; this pins it with a test that no session is dated
before the start in any week, across every start weekday. An ease-in plan now
holds the long run out of week one, with the first long run in week two, and the
long-run day takes the easy run that replaces it, so strength never lands on that
day, the same way a recovery week holds its volume.

Why: a real 21-week plan returned the same strength circuits every two to four
weeks (weeks 4 and 5 repeated weeks 2 and 3 exactly, and week 9 came back at week
13), every runner's rotation used seed 1, and week one laid its sessions from the
week's first day even when the plan started mid-week, long run included. A seeded
hash into a small pool returns to a move within a few weeks by chance, while a
walking cursor walks the pool, so the rotation is as long as the pool allows.
Research/wave-7/17a keeps the lower-body spine and the lean, and
research/wave-1/3b has the opening weeks ramp rather than open at the peak, which
an ease-in long run in week one worked against.

Rules out: a constant seed for every runner, a rotation that resets each session,
dropping the recency guard, moving the spine's pattern order, changing the volume
curve or the phase rules for the ease-in week, and any session on a date before
the plan's start.

Files: `packages/shared/src/plan/catalog.ts`, `engine.ts`, `adaptive.ts`;
`apps/api/src/routes/plans.ts`, `admin.ts`. Tests:
`packages/shared/src/plan/engine.test.ts`, `strength-variety.test.ts`.

---

## Mobility and run drills rotate visibly while the anchor holds

2026-11-28

Decided: a composed mobility session still anchors on the runner's stated focus
at the 17b dose, two holds of two rounds at 30 to 45 seconds each, but only the
first hold is fixed. The first hold is the focus's signature and repeats at
every session; the second rotates within the same focus by a stable hash of the
plan seed, the week and the session index, drawn only from holds that share no
target with the first, so the session changes while it keeps the stated area and
stays under the static plateau. The roaming stretch now cycles the whole
mobility library, the focus holds plus the extra and cool-down holds the library
carries, so a stretch never roams twice before the pool has cycled. Run warm-up
and cool-down drills rotate by the same seed: the warm-up draws its fixed count
from the dynamic drills (the banded ones, which need equipment, are left out)
and the cool-down its fixed count from the whole static library, each keeping
the block's own duration, so the warm-up and cool-down counts and total time are
unchanged and only which drills change. The seed is the plan seed the strength
rotation already uses (input.seed, default 1), so the same seed rebuilds the
same plan and every week and session differs. This annotates "Mobility anchors
on the stated tight area and roams one stretch around it" (2026-11-27): its
anchor and its roam both stay, and the fixed second hold becomes a rotating one
inside the same focus.

Why: a real 25-week plan carried 161 mobility sessions across only 14 routines
and 79 runs that shared 12 warm-up and cool-down drill labels, each appearing 78
or 79 times. Research/wave-7/17b says variety's value is coverage and adherence,
not more range, and never at the anchor's expense, so the fix widens the roaming
pool and rotates one anchor hold without touching the dose or the run work. The
run drill rotation is for coverage and adherence, not a new training claim. The
roam and the second hold both keep counting toward the weekly dose, and the
plateau still holds.

Rules out: shortening or dropping the anchor, moving the anchor off the stated
focus, choosing a drill that is not deterministic from the plan seed, changing
the run work steps, their paces, distances or durations, and changing the
warm-up or cool-down count or total time.

---

## Strength sessions rotate moves by a seed, and the lean becomes a pill

2026-11-28

Decided: the strength builder stops repeating one fixed circuit. Within each
pattern slot the move is a seeded pick from that slot's pool, seeded by a stable
hash of (plan seed, week, day, slot): the same seed always gives the same plan,
and different weeks or days differ. A move used in the last three strength
sessions is deprioritized, and when a tier's pattern pool is spent the builder
widens to bodyweight and then to any move rather than repeat, so nothing repeats
inside that window while the pools allow. The lower-body spine keeps its pattern
order (squat or leg press, hinge, knee flexion, calf) and its own exercise rotates
within its pattern, so the squat slot moves from leg press to hack squat across
weeks instead of staying fixed. The accessories are shuffled by the same seed. A
session picks its equipment tier first, from the runner's kit and prefs (machines,
dumbbell, band, bodyweight; barbell and kettlebell sit with dumbbell), and takes
its moves from that tier, topping up from bodyweight only when a pattern has no
move there, which is what makes a two-tier session. The session title is now a
composition read from the tiers the moves actually hold: one tier reads "Machine
circuit", "Bodyweight circuit", "Band circuit" or "Dumbbell circuit"; two read
"<A> and <B> circuit"; three or more read "Mixed circuit". The lean is no longer
the title. It becomes a prescription `focus` pill naming the parts the lean adds,
in the finer body-part vocabulary the workout filters already use, joined with
" + ", most-emphasized first, at most three parts, and "full body" for an unleaned
day; the card and the session detail render it as a pill. Reps now climb across a
phase's own weeks rather than stepping only at the boundary: base runs 10 then 11
then 12, the phase change resets with its drop to build's 8 and peak's 6, and RPE
drifts up a point across the phase (6 at the low end to 7 at the top). Sets keep
the existing rule. The two weekly strength days differ by more than the lean:
their accessory moves and order differ by the seed, and the spine stays.

Why: the owner saw a real 25-week production plan use 14 distinct moves across 336
slots, the same 8 moves in the same order for 40 of 42 strength sessions, and 2
sets of 10 reps everywhere, because a beginner sits at 2 sets and reps only moved
at phase boundaries, while the catalog now holds 227 moves. The phase arc, rest
bands and set rule are kept because they are the researched parts
(research/wave-7/17a, the 2009 ACSM position stand). The within-phase rep ramp is
not covered by the corpus, so it is backed by a wave-9 note
(research/wave-9/within-phase-progression.md) that cites the real progression
sources: the 2009 ACSM position stand (8 to 12 RM for novices, and a load increase
when the current load is performed for one to two reps over target, the
reps-before-load rule) and Kraemer and Ratamess, 2004. The exact numeric path is a
chosen encoding of that rule plus the phase arc, not a trial-tested curve, and the
note says so.

Rules out: one fixed circuit on every strength day; a fixed squat in the spine;
the lean as the title; a title that claims an equipment tier the moves do not
hold; a session whose mix the equipment mode cannot explain; a flat rep count
across a phase; and reading the ramp as research it is not. Supersedes the title
and the fixed-rotation parts of "Strength sessions are full-body with a lean, not
split days" and of "The week rotates the strength focus across the body": the lean
still exists and still adds rather than replaces coverage, the lower-body spine
still leads every session and still carries about two thirds or more of the
working sets, and the arc and set rule are unchanged.

---

## Strength sessions are full-body with a lean, not split days

2026-11-27

Decided: every generated strength session keeps a lower-body spine in a fixed
priority order (a squat or leg-press pattern, a hip hinge, knee flexion, calf
work), followed by the lean's extra move for its area and then one or two
upper-body or core accessories. The day's focus adds to this spine rather than
replacing it. With two weekly strength sessions both lean legs and hips (their
first accessory alternating push and pull across the week); with three, two lean
legs and hips and one leans upper body and core; a single scheduled strength day
stays full-body with no lean. An upper-body accessory never displaces a
lower-body pattern: the spine leads every sequence, so a short session (a heavy
sport week trims the circuit to four moves) loses accessories before it loses
leg patterns. A chosen heuristic keeps about two thirds or more of the working
sets in the lower body, stated as a heuristic in the session's why. Lean days
carry plain titles ("Leg day", "Upper body day") and whys in plain body-part
words, with no "upper push" or "upper pull" jargon. Each why names only the
accessory work the built circuit actually holds, so a session too short for an
accessory says so instead of claiming whole-body work, and the why keeps the day
honest about what it does carry. The phase arc follows the research
too: the full requested count in base, at most two maintenance sessions through
a race build and peak with a set cut and the load kept, one short session in the
first taper week, and none in the final days before the race. When a phase asks
for fewer sessions, the dropped strength day goes quiet (a rest day) instead of
becoming more running, so the week's running days stay the same from the first
week to the last. This supersedes "The week rotates the strength focus across
the body" (2026-11-26): its focus vocabulary survives as the lean, but the
layout it produced (a legs day, an upper push day, an upper pull day)
concentrated most muscles into about one weekly exposure at the runner's two to
three sessions. Its rule-out lines (the same circuit every day, a bodybuilding
split that ignores running) still hold.

Why: research/wave-7/17a-strength-session-structure.json. The runner review
(Blagrove et al, 2018) reports 2 to 3 weekly strength sessions with a lower-limb
focus, and no runner trial compares splits with full-body structure; a
14-study meta-analysis (Ramos-Campo et al, 2024) found split and full-body
equivalent once weekly volume is equated, so full-body is a practical choice at
this session count, not a verdict against splits. Lower-body emphasis
dominates because maximal lower-limb force shows the largest performance
transfer (Berryman et al, 2018) and no runner-specific evidence says
upper-body training improves running, so upper-body work is a small accessory
dose and the first thing cut. The two-thirds set share is a chosen heuristic,
not a figure derived from the trials, and the why says so by keeping it a plain
claim about the session's shape. The maintenance and taper arc matches the
same file: cut to one or two sessions through build and peak with the load
kept, one short session early in the taper, nothing heavy in the final days.

Rules out: isolated leg, upper push or upper pull days at two to three weekly
sessions; an upper-body accessory taking a lower-body pattern's slot; heavy
strength in the final days before the race; and jargon like "upper push" in
user-facing text.

---

## Mobility anchors on the stated tight area and roams one stretch around it

2026-11-27

Decided: a generated mobility session is composed in the engine instead of
naming one library workout. The runner's voted focus (from their niggles,
terrain and sports, at any flexibility gap) anchors the session: the same two
static holds for that area at every session, two rounds of 30 to 45 seconds
each, never shortened by rotation. One roaming stretch per session rotates
through the other common runner areas along one shared order, so sessions and
weeks differ while the tight area's dose stays fixed, and a stretch never roams
twice before the whole order has cycled. When a week carries at least three
composed sessions, one of them anchors on the runner-up vote instead (with no
second vote, the next common runner area), while the stated focus keeps a clear
majority of the composed work. A favorite mobility workout weights the rotation
rather than overriding it: it takes every second session of the plan, so the
composed variants still cycle through the weeks it does not take. Every stretch
that targets a muscle counts toward that muscle's weekly dose, roaming overlaps
included; a drill that is a movement rather than a hold stays in the dynamic
warm-up and never counts as static dose; and nothing is scaled up past the
static plateau of about ten minutes a week per target muscle, though lower
weekly doses still produce gains. This annotates the earlier behaviour of
aiming the mobility routine at the runner's stated areas: the aim stays,
rotation is added around it.

Why: the engine named one library routine for every mobility session in the
plan, so the same stretches repeated everywhere. Research/wave-7/17b found that
range gains ride on cumulative weekly stretch time per muscle (about ten
minutes a week at the plateau, with lower doses still working), that how the
minutes are spread across the week matters less than showing up, and that
variety's value is coverage and adherence, so the routine composes as a fixed
anchor plus one rotating roam (research/wave-7/17b-stretch-variety-dose.json).
The anchor pair per focus is chosen so its targets do not overlap, which keeps
a daily anchor just under the plateau and leaves rotation nothing to shorten.

Rules out: shortening the anchor to make room for variety, swapping a high
frequency week down to a single session on the stated area, scaling mobility
volume up past the static plateau the way running volume scales, and a favorite
workout wiping out the variation it used to replace. The session detail's
stretch list now varies per session by construction.

---

## The CodeRabbit review is advisory, not a merge gate

2026-11-27

Decided: a PR merges on a green CI gate. The CodeRabbit review still runs and its findings are still
handled, but nothing waits on the review cycle. A comment carrying a suggested diff is applied
verbatim when it holds up; every other finding goes to `backlog/` with the reason and a permalink,
and the thread is resolved pointing at the entry. The one exception is a release blocker (a security
hole, data loss, a broken build or auth path), which is fixed before merge whatever the tag says.
`reviews.auto_review.auto_pause_after_reviewed_commits` is 0, so a branch with several quick commits
still gets reviewed instead of having its review paused (AGENTS.md "CodeRabbit review").

Why: the wait dominated the work. A paused or slow review held merges for tens of minutes at a time,
and the findings it produced were mostly handled by taking its own suggested diff or deferring them,
neither of which needs the review to finish first. Auto-pause, on by default at five reviewed
commits, was the specific cause of reviews stalling on busy branches; the config now turns it off.

Rules out: scheduling wakeups to wait on a review, merging with an unresolved thread that has no
backlog entry, and hand-writing fixes for findings that were never applied. The review stays useful
as advice; it just does not gate.

---

## CodeRabbit findings are applied by suggestion or backlogged, not hand-fixed

2026-11-27

Decided: review findings are cleared in two ways, and the main session stops
rewriting code in a loop for them. A comment that carries a suggested diff is
applied verbatim (its suggestion action) after the diff is read and the gate
passes; a comment CodeRabbit can fix itself is handed to it; and a finding we
do not apply is recorded in `backlog/` with the reason and the source link.
Only non-blocking findings are backlogged: a release-blocking one (a security
hole, data loss, a broken auth path) is fixed before merge, whatever the
review's severity tag says. Threads resolve against one of those two
outcomes, and a PR merges with the review green and no comment left open
(AGENTS.md "CodeRabbit review", backlog/README.md).

Why: three review rounds on the rest-card PR (#293) produced hand-written
fixes for every comment, which is slow, drifts the code away from what the
reviewer looked at, and spends session budget on prose-level findings. The
suggested diff is what the reviewer expects to see applied, and the backlog
keeps a genuine deferral visible instead of resolved by silence.

Rules out: merging with an open review thread, silently dismissing a finding,
and endless fix re-reviews over the same lines. Also out: backlogging a
release-blocking finding. The review is still read on its own: a suggestion is
applied only after the diff is verified, so a wrong suggestion is backlogged
or reworked rather than clicked through.

---

## Rest between strength sets is a band, and rest is an explicit card

2026-11-27

Decided: the engine gives every strength move its rest from a phase band instead
of a flat 75 seconds: 45 to 60 seconds in base, 75 to 90 in build, 90 to 120 in
peak, with the runner's level nudging inside the band (a beginner at the short
end, an advanced runner at the long end), snapped to five seconds. A plyometric
move always takes at least 90 seconds so every contact stays sharp. A taper
week keeps the build band and the post-race recovery weeks rest like the base.
The rest is now an explicit step in the guided sequence (`kind: 'rest'`): one
card after each set, where the card after a move's final set is the pause
before the next move, and the final set of the final move runs straight into
the cool-down, which stays rest-free. The player's implicit rest machinery is
gone: the "Rest now" button and the countdown it armed are replaced by the rest
card, which ticks by itself and can be extended 30 seconds at a time. The Skip
rest control confirms first and names what skipping costs, while moving through
the stage list passes a rest card with no prompt. The session's
length estimate is the sum of its parts (drills, work at about four seconds a
rep plus setup, and rest) instead of a flat 50 minutes. The detail page's
"What's to come" list stays work-focused, one row per move, with rest cards
visible only in the player's flow.

Why: the ACSM position stand on progression models (Med Sci Sports Exerc,
2009;41(3):687-708) recommends two to three minutes between sets of heavy core
lifts and one to two minutes for assistance work, and a review of
time-efficient training (Iversen et al, 2021) advises one to two minutes for
untrained lifters and at least two minutes for trained ones. This app
prescribes strength at RPE 7 to 8 on purpose, so the bands sit at the short end
of that evidence. The flat 75 seconds paid the same rest for a 10-rep base
session and a 6-rep heavy one, and the rest lived outside the sequence, where
the runner could not see it coming or skip it knowingly
(`packages/shared/src/plan/rest.ts`, `engine.ts`,
`apps/web/src/lib/components/SessionPlayer.svelte`).

Rules out: one flat rest for every phase and level, an implicit rest that
starts whenever a set is marked done, and shrinking the work to fit a time
budget. Stored sessions that predate the change get rest cards at load time
(`withRestCards`), so no migration is needed.

---

## Plan warnings reach the runner

2026-11-27

Decided: the engine's `meta.warnings` are stored on the plan's params at
generation and shown on the plan overview as written, and the preview rebuild's
warnings ride on the preview response and show in onboarding on the screens the
runner lands on after the rebuild. This supersedes the follow-up note in "A
mid-week start opens with a short week, and the week floor follows the goal and
the runner", which said the rebuild warning is returned but not shown; it is
shown now.

Why: both warning sources were computed and then dropped. The generate route
built params without the engine's notes, and the preview route read only the
weeks out of the rebuild. The notes are already plain sentences about the plan,
so the surfaces show them as written, with no new wording of our own
(`apps/api/src/routes/plans.ts`, `apps/web/src/routes/progress/plan/+page.svelte`,
`apps/web/src/routes/onboarding/+page.svelte`).

Rules out: a warning the engine or the rebuild computed that never reaches the
runner, and reworded or invented warnings on the client. The stored engine
warnings stay the ones from generation: a preview rebuild does not re-derive
them, because the rebuild's own engine pass sits inside `rebuildFromWeekOne` and
its meta is not returned.

---

## Every PR waits for a complete CodeRabbit review before merge

2026-11-27

Decided: every PR gets a CodeRabbit review. After opening a PR, wait for the review
rather than merging on the CI gate alone, by scheduling a wakeup instead of blocking
the turn. Read the review comments yourself, resolve every addressable artifact
(nitpicks, outside-diff comments, inline comments and review summaries), and merge
only when the review is complete and clean and the CI gate passes. A subagent's PR
follows the same rule.

Why: the CodeRabbit check status alone does not show whether comments are still
open, so a passing check is not a review. The review is asynchronous and can take a
few minutes, so the wait is scheduled and the turn is not blocked. This applies to
delegated work too, because a subagent's PR is not ready to merge until the same
pass is done (`AGENTS.md`, PR #290).

Rules out: merging on a passing check alone, merging while CodeRabbit is still
reviewing, and merging with an addressable comment left open.

---

## The week rotates the strength focus across the body

2026-11-26

Decided: a strength day leans on a focus (legs and hips, upper push, upper pull,
core and stability) chosen by the session's position among the week's strength
days, and the moves within a focus rotate by the session index. One strength day
stays a full-body circuit, two split into legs and upper body, and three or more
rotate legs, upper push, upper pull and core. The why names the focus.

Why: the circuit picker always took the first move for each pattern, so every
strength session was identical and the owner saw the same machines week after
week. The catalog already carries a pattern and a muscle list per move, so the
split is a selection change, not new data. Legs lead because running loads them
most (`packages/shared/src/plan/catalog.ts`, `engine.ts`).

Rules out: the same circuit on every strength day, and a bodybuilding split that
ignores running.

---

## The system map's selected view is component state, not a derive of the hash

2026-11-26

Decided: the admin system map holds the selected view and node in component state,
seeds them from the URL hash on mount, writes the hash with `replaceState` for the
deep link, and reads the hash back through a `hashchange` listener. It no longer
derives the view from `page.url.hash`.

Why: `replaceState` updates the address bar but does not re-run a derive on
`page.url.hash`, so a tab click left the panel on the first view while a real hash
navigation still worked. The state is now the source of truth and the hash follows
it (`apps/web/src/routes/settings/admin/system/+page.svelte`,
`apps/web/src/lib/overlayHistory.svelte.ts`).

Rules out: deriving the rendered view from `page.url.hash` after a shallow-routing
write.

---

## A system-map edge carries a kind, and its long label shows only on the edge you are on

2026-11-26

Decided: every edge in the system map has a `kind` (flow, enforced, guarded,
decision, foreign-key), the canvas strokes it and the legend names it by that kind,
and the long condition label is drawn only on the edge under the pointer or focus
instead of on every edge at once. The authored pipeline and path views stay
hand-kept without a kind and the parser fills `flow`; the generated views set their
own. `validateGraph` now fails an edge with no kind.

Why: the owner found the edge labels clashing and taking space, and expected the
edges colour-coded like the node kinds. One grey line with a long label on each
edge read as noise. Each edge kind borrows the accent of the thing it points at, so
the diagram reads by meaning (`packages/shared/src/system-graph.ts`,
`packages/shared/src/system-graph-parse.mjs`,
`apps/web/src/lib/components/system/palette.ts`).

Rules out: an edge with no kind, and a label on every edge at once.

---

## A day insight is grounded in the facts and stored once per day

2026-11-26

Decided: the Today page's insights card writes one short read per day, on request,
from the day's logged planned sessions. Every figure in the reply must already
appear in the facts the engine and the runner's own logs supplied; a reply that
states any other number is dropped, the way a reworded reason is. The read is
stored one row per user and date with a fingerprint of the day's logs, so a second
visit shows the stored text and only a genuinely changed day is offered a fresh
read. The card stays out of the way until every workout on the day is logged or
skipped.

Why: the card is model-written prose about real training, so it is held to the same
bar as every other prose path (WRITING_RULES in the prompt, sanitizeText on the
reply, and now a number gate). Storing it once per day keeps the text stable while
the fingerprint keeps it honest when the logs move (`apps/api/src/lib/insights.ts`,
`apps/api/src/routes/insights.ts`).

Rules out: a model-authored number, a fresh model call on every visit, and
generating before all of a day's workouts are settled. Out of scope for now:
imported activities, which are dated by a UTC start time the server cannot place
on the runner's civil day, so only planned sessions are read.

---

## A mid-week start opens with a short week, and the week floor follows the goal and the runner

2026-11-26

Decided: a plan that starts after Monday opens with a genuinely short first week,
pro-rated to the days left in the calendar week the runner started in (a Thursday
start is four days, `firstWeekFraction`). Only the delivered first week is short;
the ramp chains on the normal curve, so the next whole week is the plan it always
was. The flat five-km weekly floor is replaced by a minimum derived from the goal
and the runner's experience (`weekFloorKm`): a beginner on a short goal may run a
genuinely short week, an experienced marathoner keeps a real one, and the floor
never drops below one real run. A week too light to hold a long run and a second
run becomes a single short easy run rather than a token jog, and a long run is not
repeated verbatim by a rebuild when the approved first week is unrealistic. The
rebuild returns a plain warning for that fallback, but it is not shown to the
runner yet (the preview route reads only the weeks, and no path carries a rebuild
or engine warning to a runner today), so surfacing it is a follow-up.

Why: a Thursday start used to pack a whole week into the days left in the real
week, so week one read as a full week the runner could not fit. One flat floor
also forced a beginner with a tiny base into a week heavier than they had run, and
a light plan repeated one easy length week after week. The long-run share now
falls on a smoothstep between the researched band (about 0.45 at low volume to
about 0.28 at high volume), and the midweek medium-long run appears from 60 km a
week where a real aerobic session fits rather than only at very high volume
(research/wave-6/plan-structure.md, sections 5 and 6). The no-token-run invariant
still holds, so the literal half-mile first run is below the fifteen-minute floor
the repo enforces and a beginner's shortest week is one real short run instead.

Rules out: a full first week on a mid-week start, a single flat weekly floor, and
repeating an unrealistic approved first week on a preview rebuild. It does not yet
rule in a visible warning: the fallback note is returned, not shown. See
`packages/shared/src/plan/engine.ts`, `rebuild.ts`, `engine.test.ts`,
`rebuild.test.ts`.

---

## A session whose modality has no run is not framed as one

2026-11-26

Decided: a mobility session's reason is about the mobility work, not a run. The
deterministic composer names the area the session's own title carries ("Hips and
glutes", "Hamstrings and calves") in its role line and, when the session is alone
on its day, in its day line; it keeps the "pairs with the run you already have
that day" line only when a run or strength session really shares the day. The
rephrase prompt now carries each session's modality with a rule that a strength,
mobility, walking or recovery session is not a run, so the model does not force a
running frame on a line that has none.

Why: the owner reported that mobility-only whys always read as if a run were
attached, and the role line ("keep your stride healthy") plus a rephrase prompt
blind to the modality were why (session-ses_dec5, owner report). The area comes
from the plan's own title, so nothing is invented, and the number invariant is
untouched: the gate still rejects a reworded line that adds a number the
deterministic reason did not have (`packages/shared/src/plan/why.ts`,
`packages/shared/src/plan/why-rephrase.ts`).

Rules out: describing a mobility, strength, walking or recovery line as a run,
and naming a focus area the plan did not name.

---

## A system-map node carries several links, not one

2026-11-26

Decided: each system-map node carries a list of links, one for each place it points:
its code, the test that guards it, the decision entry behind it and the pull request.
Each link is a kind, a short label and a target. A node with no real target carries no
links rather than a placeholder, and a link whose kind is unknown is a `doc` rather than
a guess.

Why: a node genuinely points at more than one place. The first shape carried a single
`href` because the graph data was briefed with one link while the page was briefed with
several, so the page was reconciled down to one source chip. The plural list matches what
a node is, and the parsers fill it: a rules node links to its SYSTEM.md section plus the
test file and the test name that enforces it, a why node links to its decision-log anchor
and any pull request the entry names, a data node links to the schema file, and a test
node links to its test file (`packages/shared/src/system-graph.ts`,
`packages/shared/src/system-graph-parse.mjs`).

Rules out: a single-link node, and a placeholder link where no target exists. The canvas
card keeps a count as its only hint, and the detail panel and the list row show one
labelled chip per link.

---

## Every prose model path is guarded for the writing rules and the sanitizer

2026-11-26

Decided: every path where a model writes text a person reads must put `WRITING_RULES`
in the prompt it sends and run the reply through `sanitizeText` before it is stored
or shown. A scan test finds each prose model call and fails when one is missing them.

Why: the rules and the filter were in place on every current path (narration, the
nightly note, the shaping pass, the coach, and the reason rephrase with its gate),
but a new path could be added without them and nothing would say so. The scan reads
the source, takes every file that calls the chat router `runAi`, and requires the
rules to be interpolated into a prompt and the sanitizer to run, in the file or in a
named builder it imports (`packages/shared/src/writing-guard.test.ts`).

Rules out: a new prose path shipping without the writing rules or the sanitizer. It
would miss a path that reaches a model without `runAi` (a direct provider fetch), one
that builds its prompt through a namespace import, or one that imports any symbol
from a module that carries the rules. See the test's own notes for the full limit.

---

## The load model may ease or hold, never build, and an eased week dips its long run

2026-11-26

Decided: the fitness and fatigue load model can only lower a future week's volume
intent to `ease` or `hold`. It never sets `build`, never writes a distance or pace,
and an eased week also dips its long run, the way a deload does.

Why: the model's own optimisation says "train maximally or not at all", so it
cannot be trusted to drive load up (research/wave-6/load-model-design.md). Easing a
week left the arc-driven long run untouched, so the week's prescribed total could
still land above the plan's own baseline; dipping it fixes that and matches how a
real eased week should look (PR #248).

Rules out: a model-authored distance or pace, and any path where a model decision
raises load. A lower intent always beats an AI `build` (`load.ts` `stricterIntent`,
`load-wiring.test.ts`).

---

## The ten percent weekly ceiling stays, and a week never exceeds its own target

2026-11-26

Decided: the engine's roughly ten percent weekly step ceiling stays the
load-bearing safety bound. The load model works inside it: its maximum ease is ten
percent (`LOAD_DEFAULTS.maxEase`), and the applied plan's week never carries more
prescribed volume than the engine's own target for that week.

Why: ramps like the ten percent rule and the "5 to 8 CTL per week" heuristic are
coaching convention, not proven rates, so the engine's existing ceilings are the
safety, not a second model-derived bound (research/wave-6/load-model-design.md,
section 5). PR #246 kept readiness as a selector into this ten percent bound rather
than the design's fifteen percent multiplier, which would have exceeded it.

Rules out: a model that sets its own ramp, and any ease deeper than the engine's
own weekly bound. See `engine.ts` `WEEKLY_STEP_CEILING` and `load-wiring.test.ts`.

---

## The plan-quality backtest asserts the invariants hard, not as expected failures

2026-11-26

Decided: a backtest that records known engine bugs as expected failures is not
merged. The plan-quality backtest generates the full goal matrix and asserts every
hard invariant as a plain assertion, with no allowances, so a regression fails CI.

Why: the first rubric PR (#244) reported three real engine gaps (long-run share,
token runs, and recovery weeks heavier than the build peak) and was closed rather
than merged with those failures in place. PR #248 fixed the three gaps and merged
the backtest with no allowances, so the tests prove the fix instead of hiding it.

Rules out: shipping a rubric whose expected-failure list becomes a place for real
bugs to live. See research/wave-6/plan-quality-rubric.md and
`packages/shared/src/plan/plan-quality.test.ts`.

---

## The load model defaults to shadow, and changing a plan is opt-in

2026-11-26

Decided: every plan and adapt runs the load model in `shadow`, which records what
it would change and applies nothing. The two modes that change a plan, `advisory`
and `apply`, are opt-in per runner. `off` turns it off.

Why: shadow changes no behaviour, so the fleet gathers real data with the model on,
while a missing or invalid pref still leaves the plan exactly as the engine built
it (`load.ts` `LOAD_DEFAULTS.mode`, `resolveLoadConfig`). Nothing auto-applies
outside the mode switch described in PLAN.md section 6.6.

Rules out: a model that changes a plan without the runner asking, and any default
that is not the safest one.

---

## The AI picks typed intents; the engine computes every number

2026-11-25

Decided: every path that changes a plan goes through one pipeline. A model returns
typed, confidence-scored decisions (volume intent, quality-day count, long-run
delta), each an enum from a closed set, and the engine turns those into every
distance and pace. A missing or out-of-set answer is dropped and the deterministic
plan stands.

Why: a free-form model instruction could write a number the engine owns. Typed
enums keep the AI deciding what to change and why while the numbers stay the
engine's (`packages/shared/src/plan/change.ts`). With no key or on any failure the
adapt is exactly the deterministic one (PR #238).

Rules out: model-authored distances or paces, and any plan change that does not go
through this pipeline.

---

## Jev runs through OpenRouter, with no separate TypeSafe key

2026-11-25

Decided: the Jev decisions model (the coach safety classifier and the plan-change
pipeline) is served through OpenRouter's decisions API on the existing
`OPENROUTER_API_KEY`. Model id `typesafe/jev-1.14`, with `~typesafe/jev-latest` as
the rolling alias. No `TYPESAFE_API_KEY`.

Why: the app already requires the OpenRouter key for coach chat, so one key serves
both and the owner has one fewer secret to set. The client resolves to null on
every failure, so a missing key or model leaves the classifier a no-op (PR #239,
PLAN.md section 12.1).

Rules out: a second provider key for Jev, and any Jev call that throws instead of
falling back.

---

## The main session reads a subagent's diff before merging

2026-11-25

Decided: the main session reads the changed code in every subagent PR before
merging, and confirms three things: the change does what the brief asked, it does
not weaken an existing test or assertion to pass, and any claim it makes about the
research or data it cites actually holds in the code. A green CI gate is evidence,
not a review.

Why: a passing test count and the session's own summary do not show whether a test
was quietly relaxed or a claim is false. Reading the diff is the only way to catch
that (PR #237, AGENTS.md, Delegation).

Rules out: merging on a green check alone, and treating a subagent's summary as
proof.

---

## Units are presentation; the engine is unit-free

2026-11-22

Decided: the engine computes in metric (km, seconds per km) and stores metric. Km
and mile conversion and pace display happen at the edge, driven by the runner's
settings. Units are never baked into the engine or the stored prescriptions.

Why: one unit-free engine keeps the plan maths simple and the stored data
consistent, and lets the display switch without a rebuild. The preference lives in
`settings.prefs`, not a new column (AGENTS.md, Architecture conventions; M2 in
PLAN.md).

Rules out: unit branches in the engine, and any stored prescription that assumes
kilometres or miles.

---

## The race line is phrased at render, from the goal's stored date

2026-12-08

Decided: the "N weeks away" line is not stored prose. The engine and the week
narration template no longer compose it. The goal's name and `target_date` are the
stored facts, and `raceLine` in `packages/shared/src/plan/why.ts` phrases the
sentence at render from the week's own start date, keeping the race-week and
behind-you branches. One rounding everywhere: completed seven-day intervals
(`Math.floor` on the day difference), so a race inside the week reads as race week
and a race six days out is race week, not a week away. The two stored-prose
producers disagreed by one because the engine used `Math.round` and the narration
`Math.floor`; the single shared helper removes that. The model-facing week facts
keep the raw `weeksToRace` number. The client plan cache is stamped with the plan
id and `generatedAt`, dropped when it does not match the plan the server last
reported, and cleared on generate and adapt, so an old plan cannot render offline.

Why: the sentence froze at generation and the two producers disagreed by a week
(docs/data-consistency-audit.md rows 1 to 4, 15). Deriving the number from the
stored date is the same shape as `ageFromBirthYear`: store the date, derive the
number on read.

Rules out: storing "N weeks away" prose in the engine or the week template, two
roundings for the same count, and serving a plan cache that is not the plan the
server last reported.
