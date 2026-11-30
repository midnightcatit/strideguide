# Do not state long-run progression after the peak

From CodeRabbit on PR #364 (functional finding, comment
[4740481743](https://github.com/midnightcatit/strideguide/pull/364#discussion_r4740481743)).

**Finding.** In `longRunArcWord` (`apps/api/src/lib/week-narration.ts`), a plan
with long runs of 10, 20, 15, 15 km leaves the final week falling through to the
last return, so the model is told "the long run keeps building toward its peak"
even though the long run is past its peak and did not dip from the week before.
The clause is false after the peak.

**Why deferred.** It is a prompt-facts wording bug with no user-visible failure
(the paragraph is prose, not a figure), and the fix needs a small decision about
how to describe a post-peak long run in words.

**Pick it up when.** The week-narration facts are next touched.
