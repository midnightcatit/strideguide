# Qualify the resting-HR claim by load model mode

From CodeRabbit on PR #362 (functional finding, comment
[4740301229](https://github.com/midnightcatit/strideguide/pull/362#discussion_r4740301229)).

**Finding.** The research note says resting heart rate is a readiness input, not a
prescription input. In `apply` mode, resting HR can score HR-only logs, and those
scores can change load intents that the plan route applies to `weekShapes` before
calling `generatePlan` again, so it can affect the plan. The default `shadow` mode
does not change the plan. The claim and the section headline should say which mode
they describe.

**Why deferred.** The note is a research deliverable and the correction is
wording, not a code change. The engine audit is accurate for the default path; the
mode distinction is a nuance that does not change the headline conclusion.

**Pick it up when.** The research notes are next revised, or when the load model
moves from shadow to apply by default.
