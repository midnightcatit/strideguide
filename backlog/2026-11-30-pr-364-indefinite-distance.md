# Reject indefinite distance expressions in the why rephrase gate

From CodeRabbit on PR #364 (functional finding, comment
[4740481802](https://github.com/midnightcatit/strideguide/pull/364#discussion_r4740481802)).

**Finding.** In `packages/shared/src/plan/why-rephrase.ts`, `BAKED_UNIT` does not
recognize an indefinite distance like "a mile", so a candidate "This is an easy
run. Keep it to a mile." passes at ratio 1.95, where the previous bound rejected
it.

**Why deferred.** Same shared number/unit guard as the teen-number case; the fix
should be made once with tests, not spread across rounds.

**Pick it up when.** The why-rephrase number and unit guard is next touched.
