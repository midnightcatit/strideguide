# Narrow the "visible instead of silent" claim in the decisions entry

From CodeRabbit on PR #364 (functional finding, comment
[4740481779](https://github.com/midnightcatit/strideguide/pull/364#discussion_r4740481779)).

**Finding.** The new `docs/decisions.md` entry says a fallback run is visible
because the week gate records why it dropped a paragraph. The code records only
gate rejections, so a batch can still fall back with no recorded reason when the
reply does not parse, an entry is missing, or the call fails. The claim should be
narrowed to what the code records.

**Why deferred.** It is a documentation-accuracy edit in the decisions log; the
behaviour is correct, only the description overstates it.

**Pick it up when.** The decisions entries are next revised.
