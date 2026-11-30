# Keep distance text out of session titles in the week narration

From CodeRabbit on PR #364 (data-integrity finding, comment
[4740481753](https://github.com/midnightcatit/strideguide/pull/364#discussion_r4740481753)).

**Finding.** A session title can carry a distance. A runner who picks the Parkrun
library favorite gets a race-pace session titled "Parkrun time trial, 5 km"
(`packages/shared/src/plan/engine.ts`). `weekFactsFromPlan` copies that title into
`keySessions`, and `weekModelFacts` passes it to the model, which the unit-safety
gate then drops.

**Why deferred.** The gate already prevents the distance from reaching the
paragraph, so the failure is a wasted pass rather than a wrong output. The fix
means deciding where to strip the distance from a title (engine, facts projection,
or gate) which is a small design call.

**Pick it up when.** The week-narration facts projection or the session title
format is next touched.
