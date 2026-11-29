# A narration pass can overwrite a prescription saved while it was running

From CodeRabbit on PR #357 (architecture finding, review
[pullrequestreview-6105126602](https://github.com/midnightcatit/strideguide/pull/357#pullrequestreview-6105126602)).

**Finding.** The narration write path (`rephraseAndStore`) writes the whole
prescription column, not only the narration. The revision guard added in #358
protects the paragraph: a pass reads each week's `narration_revision` before the
model call and writes only while it is unchanged. It does not protect the
prescription. If the runner saves week one (the preview or the adapt flow)
between the pass reading its facts and the write, the pass publishes the
prescription it read, and that save is lost.

**Why deferred.** The whole-column write pattern predates #357 and the window is
narrow (a save during an in-flight narration pass). The honest fix is to make the
prescription write conditional on the same revision the pass read, so it writes
only the narration fields or refuses when the week moved, which is a small change
to a shared write path rather than a narration-only one.

**Pick it up when.** The plan write paths are touched next, or when the narration
passes move from best-effort to a scheduled job. The revision column and the
token added in #358 are the pieces the fix builds on.
