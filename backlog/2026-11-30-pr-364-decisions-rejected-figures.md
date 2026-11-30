# Correct the decisions entry on rejected figures

From CodeRabbit on PR #364 (functional finding, comment
[4740481768](https://github.com/midnightcatit/strideguide/pull/364#discussion_r4740481768)).

**Finding.** The new `docs/decisions.md` entry says the week gate rejects only
figures the model could not read, but the prompt includes the race distance and the
gate must reject a paragraph that repeats it. The sentence conflicts with the
distance rule described a few lines later, and should describe both restrictions.

**Why deferred.** It is a documentation-accuracy edit in the decisions log, with no
code behaviour at stake.

**Pick it up when.** The decisions entries are next revised.
