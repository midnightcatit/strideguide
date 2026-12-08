# Data consistency audit

Read-only audit of every value the app shows that can drift from truth. Done on
2026-12-08 against production D1 (`strideguide-db`, id
`04fdcfe6-d839-4580-886c-fb2ac2fb2e99`) and the code at `main` (9e99901).

No code changed in this pass. This document is the deliverable: findings first,
then one separate fix PR. Every query here is read-only (`SELECT`), nothing was
written to D1.

## How to read this

The table lists one row per displayed value. For each: where it renders, its
source in code, whether it is a stored snapshot, computed live, or derived from
logs, the mismatch found, a severity, and the recommended fix. Evidence (the
query and the result) is in the appendix, keyed by `E1`..`E6`.

Severity: `Critical` (ships a wrong number a runner acts on), `High` (two
surfaces disagree, or a stale value a runner reads), `Medium` (drifts only in an
edge case), `Low` (cosmetic or by design).

## Headline findings

1. **The race countdown is computed by three producers that disagree.** The plan
   overview and Progress compute days to the race live from the goal's
   `target_date`. The week paragraph and the session reason store a frozen
   "N weeks away" string, and those two use different rounding, so for the same
   week they differ by one week. On the current plan, week 1 reads "16 weeks
   away" in the week paragraph and "17 weeks away" in the session reason, for the
   same race on 2027-04-04 (E2).

2. **The stored race text is a generation-time snapshot in the present tense.**
   `weeksToRace` is computed once per week at generation
   (`packages/shared/src/plan/engine.ts:2812`), composed into a prose string, and
   stored on the session. It is never recomputed
   (`packages/shared/src/plan/why.ts:285` renders it). The live "days to race"
   number moves with the calendar; the stored sentence does not.

3. **The "behind you" branch does fire, contrary to the briefing.** It fires for
   the post-race recovery weeks, which are generated with a negative
   `weeksToRace` (12 sessions carry "behind you" text, E1). The problem is not
   that it never fires, it is that the whole sentence is frozen at generation.

4. **The string the owner reported, "Half Marathon is 1 week away", is a current
   stored string, at week 16 of the active plan (E2), not an old bundle.** The
   active plan stores "1 week away" only for its far-future week 16. It is not on
   the current week (week 1 is 16/17 weeks out). So the owner saw either week 16's
   line in the all-weeks list, or a stale client plan from a different generation.
   The plan cache has no version or expiry, so an old plan can be served
   indefinitely while offline (see the cache row).

5. **The client plan cache never invalidates.** `cachePlan` stamps nothing and
   expires nothing (`apps/web/src/lib/offline.ts:61`), and `currentPlan` returns
   the cached copy whenever the network read throws
   (`apps/web/src/lib/api.ts:432`). A frozen plan (old goal, old target date, old
   countdown text) is served offline with no bound on its age.

## Values

| # | Value and where it renders | Source (file:line) | Kind | Mismatch | Severity | Fix |
|---|---|---|---|---|---|---|
| 1 | Week paragraph: "Your Half Marathon is N weeks away." (plan overview week list, week detail) | `apps/api/src/lib/week-narration.ts:117` (`Math.floor`), template at `:441`, stored in `plan_weeks.narration_text` | Stored snapshot | One full week behind the session text and the live day count. E2: week 1 says 16, session says 17, live is 117 days. | High | Build the sentence at render time from `target_date` and today, or store the raw `target_date` and phrase it at the edge. If stored, keep it numeric and reload on rebuild. |
| 2 | Session reason: "Your Half Marathon is N weeks away." (session detail, Today card) | `packages/shared/src/plan/engine.ts:2812` (`Math.round`), rendered `packages/shared/src/plan/why.ts:285`, shown `apps/web/src/components/SessionDetail.svelte:446` | Stored snapshot | Agrees with neither the week paragraph nor the live count. E2: every week off by one from the narration. | High | Same as row 1. At minimum align the rounding so the two stored producers do not contradict each other. |
| 3 | Plan overview and Progress: "N days to race" | `apps/web/src/routes/progress/plan/+page.svelte:116`; also `packages/shared/src/analytics.ts:217` | Computed live from `goal.target_date` + today | This is the only live count, so it disagrees with rows 1 and 2. E2. | High | Keep live, and make rows 1 and 2 derive from the same live source so all three agree. |
| 4 | "This is race week for your Half Marathon." / "Your Half Marathon is behind you, so this week is easy." | `week-narration.ts:439`/`:442` and `why.ts:288`/`:291` | Stored snapshot | Fires correctly at generation (12 sessions, 11 weeks carry the text, E1), but frozen. If the race date moves, the branch is wrong. | Medium | Same fix as rows 1 and 2 (phrase at render). |
| 5 | Goal name in all stored race text ("Half Marathon") | stored text built from `input.profile.name` (`engine.ts:2810`); live name from `apps/web/src/lib/planStore.svelte.ts:128` and `today/+page.svelte:95` | Mixed: stored string vs live profile lookup | A goal profile rename in code updates the live surface but not the stored prose. Low today (names match, E2), high latent if the profile name changes. | Low | Read the name live at render, do not bake it into stored text. |
| 6 | "Week X of Y", "N weeks to go", total week count | `apps/web/src/routes/progress/+page.svelte:321,329`; `progress/plan/+page.svelte:206`; `analytics.ts:225` | Derived live from stored `plan_weeks` rows + today | Consistent with the stored plan. Drifts only if the plan's week rows change without a client refetch. | Low | No change; the week rows are the source of truth and the client refetches them. |
| 7 | Phase label: "In the base block" | `apps/web/src/routes/progress/+page.svelte:331`; phase read live in `analytics.ts:210` | Derived live from stored `plan_weeks.phase` + today | Correct. Phase is plan structure, stable per week. | Low | No change. |
| 8 | Training load: fitness, fatigue, form ("Training load" card) | `apps/api/src/routes/plans.ts:1990` (`GET /load`, computed on read); shown `LoadModelCard.svelte:34` | Computed live from logs (28-day window) + plan | Live and correct. A separate `params.loadModel.form` snapshot exists but is read only by admin load-shadow (`admin.ts:258`), not shown to the runner. | Low | No change. Keep the admin snapshot labelled as a generation-time value. |
| 9 | VDOT and pace prescriptions | VDOT stored `plans.ts:341` (`params.vdot`), read for threshold pace `plans.ts:2037`; paces stored in `sessions_plan.prescription` | Stored snapshot at generation | Paces and the threshold pace are fixed at generation (E3: `vdot` 27.15). A run that changes fitness does not move them until the plan is regenerated or adapted. By design for plan paces, but it is a snapshot. | Medium | Document the rebuild path as the only updater; consider showing the value's generation date near it. |
| 10 | Current streak ("N days") | `apps/web/src/lib/metrics.ts:25`, `progress/streak/+page.svelte:22`, Progress card | Derived live from logs + today | Correct. Recomputes from the log set and the ticking `today` store (`today.svelte.ts`). | Low | No change. |
| 11 | Personal records and achievements | `packages/shared/src/records.ts:62`, `packages/shared/src/achievements.ts:218` | Derived live from the ledger (logs + plan weeks) | Correct. Nothing PR or achievement is stored, so nothing can be stale. | Low | No change. |
| 12 | Health "last read" date (You page: "Resting HR..., last read Dec 4") | computed `apps/web/src/routes/settings/profile/+page.svelte:50`, from `recovery` route (`apps/api/src/routes/recovery.ts:43`) | Derived live from `health_metrics` | Correct value, but it shows the newest day with a resting HR (2026-12-04), not the last sync (2026-12-08). E4: `health_daily` is empty, `health_metrics` holds the data. It can read as stale when it is not. | Low | Keep live; label it as "last resting HR reading" so the sync time is not implied. |
| 13 | Age from birth year | `packages/shared/src/units.ts:154` (`ageFromBirthYear`), used `plans.ts:307` | Computed live from stored `birth_year` | Correct pattern: the year is stored, the age is derived on read, so it never goes stale. This is the counterexample to rows 1 and 2. | Low | No change; use as the model for the race text. |
| 14 | "This week" / "Last week" labels and week states | `apps/web/src/lib/volume.ts:173` (`volumeWindow`), `VolumePreviewCard.svelte:34`, `today/+page.svelte` | Derived live from `plan_weeks.start_date`/`end_date` + today | Correct. Week state is read from the week's own dates and the ticking today, not stored. | Low | No change. |
| 15 | The whole plan a client renders (incl. all stored race text) | `apps/web/src/lib/offline.ts:61` (`cachePlan`) and `:70` (`cachedPlan`); `apps/web/src/lib/api.ts:432` | Cached snapshot in `localStorage` (`sg:lastPlan:v1:<userId>`) | No version stamp, no TTL. Written on every successful read, returned whenever the network read fails. An arbitrarily old plan (old target, old countdown) renders offline. This is the most likely origin of the "1 week away" the owner saw. | High | Stamp the cache with `plan.id`/`plan.version`/`generated_at` and refuse (or refresh) a cache older than the known plan, and drop it on regeneration. |
| 16 | Build and static assets (service worker) | `apps/web/src/service-worker.ts:4` (`strideguide-${version}`), `+layout.svelte:157` | Precache keyed by build version | Bounded: a new build uses a new cache name and old caches are purged on activate, and an update shows a Reload prompt. The countdown text is data, not in the bundle (no hardcoded "N weeks away" exists in source). So the SW is not the origin of the owner's string. | Low | No change for the bundle path; the data path is row 15. |

## Why the briefing was partly off

The briefing said all sessions store "no `weeksToRace`" and that the "behind you"
branch can never fire. Verified:

- No session stores a numeric `weeksToRace`. It is composed into prose and stored
  as `prescription.whyStructured.planContext` (208 of 208 sessions carry
  `whyStructured`, E1). So the value is stored as frozen text, which is the same
  drift problem, not the absence of one.
- The "behind you" branch does fire, for the post-race recovery weeks. 12
  sessions carry "behind you" text (E1). Week 19's session reason reads "Your
  Half Marathon is behind you, so this week is easy." (E2).
- The reported string "1 week away" is present in the current database, at week 16
  (E2). The framing that it is "not in the database at all" does not hold for the
  current state. It is not, however, on the current week, which is why it points
  to the all-weeks list or a stale client cache (row 15).

## Prioritized fix list

One separate PR, ordered by impact.

1. **Make the race line live (rows 1, 2, 3, 4).** Stop storing "N weeks away" as
   prose. Store the goal `target_date` (already stored) and, where a sentence is
   needed, phrase it at render from `target_date` and today, exactly as
   `ageFromBirthYear` derives age from a stored year. This removes the 16 vs 17
   contradiction and the frozen present-tense snapshot in one change. If a stored
   form must stay for offline or for the model, store it as the raw number and
   reload it on rebuild, and use one rounding everywhere.

2. **Version the client plan cache (row 15).** Add `plan.id` and `generatedAt` (or
   `version`) to the cached payload and to a cache envelope. On read, if the cache
   is older than the plan the server last reported, drop it instead of rendering
   it. Clear it on regeneration. This bounds the staleness that let an old
   "1 week away" plan survive.

3. **Align the engine and narration wording now (rows 1, 2).** Until the live fix
   lands, change `engine.ts:2812` from `Math.round` to the same completed-week
   `Math.floor` the narration uses (`week-narration.ts:117`), so the two stored
   producers stop contradicting each other by one week.

4. **Label the generation-time snapshots (rows 9, 8).** For VDOT-derived paces and
   the admin load-shadow form, state in the UI or the field name that they are
   values from plan generation, so they are not read as current.

5. **Reword the health "last read" line (row 12).** Say "last resting HR
   reading" so it is not confused with the last sync time.

Items left as by-design and needing no code change: rows 5 through 8, 10, 11, 13,
14, 16.

## Appendix: evidence

All queries were read-only against `strideguide-db`.

### E1. Snapshots present on sessions

```sql
SELECT count(*) AS sessions,
  sum(CASE WHEN prescription LIKE '%whyStructured%' THEN 1 ELSE 0 END) AS with_why,
  sum(CASE WHEN prescription LIKE '%weeks away%' OR prescription LIKE '%week away%' THEN 1 ELSE 0 END) AS with_weeksaway,
  sum(CASE WHEN prescription LIKE '%race week%' THEN 1 ELSE 0 END) AS with_raceweek,
  sum(CASE WHEN prescription LIKE '%behind you%' THEN 1 ELSE 0 END) AS with_behind
FROM sessions_plan;
```

Result: `208, 208, 185, 11, 12`. Every session stores a composed reason, 185
carry a "weeks away" sentence, 11 "race week", 12 "behind you".

### E2. The off-by-one between the two stored producers

```sql
SELECT w.week_number, w.phase, w.start_date, w.end_date,
  substr(w.narration_text, instr(w.narration_text,'Your '), 60) AS narr_race,
  (SELECT substr(json_extract(s.prescription,'$.whyStructured.planContext'),
      instr(json_extract(s.prescription,'$.whyStructured.planContext'),'Your '), 60)
   FROM sessions_plan s WHERE s.plan_week_id = w.id
     AND json_extract(s.prescription,'$.whyStructured.planContext') LIKE '%Your %' LIMIT 1) AS sess_race
FROM plan_weeks w ORDER BY w.week_number;
```

Result (19 weeks; goal target `2027-04-04`): the narration is exactly one week
below the session reason on every week that carries both.

| wk | phase | start | narration | session reason |
|---|---|---|---|---|
| 1 | base | 2026-12-08 | 16 weeks away | 17 weeks away |
| 6 | base | 2027-01-12 | 11 weeks away | 12 weeks away |
| 13 | peak | 2027-03-02 | 4 weeks away | 5 weeks away |
| 16 | taper | 2027-03-23 | 1 week away | 2 weeks away |
| 17 | taper | 2027-03-30 | (race week) | 1 week away |
| 18 | recovery | 2027-04-06 | behind you | (none) |
| 19 | recovery | 2027-04-13 | behind you | behind you |

Week 1 start `2026-12-08` to target `2027-04-04` is 117 days: `round(117/7) = 17`,
`floor(117/7) = 16`. That is the whole cause.

### E3. The active plan and its stored generation-time values

```sql
SELECT p.id, p.version, p.status, datetime(p.generated_at,'unixepoch'),
  p.model, json_extract(p.params,'$.vdot'), json_extract(p.params,'$.narrationState'),
  g.target_date, g.goal_profile_slug
FROM plans p JOIN user_goals g ON g.id = p.user_goal_id
ORDER BY p.generated_at DESC;
```

Result: one active plan `1945552d-7453-4c2b-a74b-90ecea764fec`, version 1,
status active, generated `2026-12-08 16:23:53`, model `engine`, `vdot`
27.153669096980934, `narrationState` `ready`, target `2027-04-04`, goal
`half-marathon`.

### E4. Health data and sync

```sql
SELECT (SELECT count(*) FROM health_daily) AS health_daily_rows,
  (SELECT max(date) FROM health_daily) AS health_last_date,
  (SELECT count(*) FROM health_metrics) AS health_metrics_rows,
  (SELECT max(date) FROM health_metrics) AS health_metrics_last,
  (SELECT max(datetime(last_synced_at,'unixepoch')) FROM connections) AS last_synced;
```

Result: `health_daily` 0 rows (last date null), `health_metrics` 90 rows over
2026-12-01 to 2026-12-08, connection last synced `2026-12-08 18:34:56`. The
newest `resting_hr` in `health_metrics` is 2026-12-04, which is what the You page
shows as "last read".

### E5. Logs feeding the live derived values

```sql
SELECT date(started_at,'unixepoch') AS day, count(*) AS n,
  round(sum(json_extract(run_stats,'$.distanceKm')),1) AS km
FROM logs GROUP BY day ORDER BY day;
```

Result: 5 logs on 2026-12-01, 12-02, 12-03 and 12-06 (2 on 12-06). These are the
only inputs to streak, records, achievements and the load read, all computed
live.

### E6. No hardcoded countdown string in source

`grep` for `is \d+ weeks? away` and `Half Marathon is` across the repo returns
only test fixtures and two engine warning strings
(`packages/shared/src/plan/engine.ts:1559,1563`), never a runtime data string. The
countdown text a runner sees is therefore always read from stored plan data or a
client cache, which is why row 15 is the leading explanation for the stale
"1 week away".
