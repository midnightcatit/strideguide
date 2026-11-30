# Recognize teen number words in the why rephrase gate

From CodeRabbit on PR #364 (functional finding, comment
[4740481792](https://github.com/midnightcatit/strideguide/pull/364#discussion_r4740481792)).

**Finding.** In `packages/shared/src/plan/why-rephrase.ts`, `numberSet` does not
recognize number words thirteen through nineteen. Widening the ratio bound to 2.5
means a candidate like "This is an easy run. Stop after fifteen minutes." now
passes at ratio 2.4 with an invented duration, where the previous bound rejected
it.

**Why deferred.** The gate exists to stop invented figures; a number word slipping
through is a small widening of the hole, and the fix (normalizing the teens) is a
deliberate change to the shared number guard that should be made once, with tests.

**Pick it up when.** The why-rephrase number guard is next touched, together with
the indefinite-distance case.
