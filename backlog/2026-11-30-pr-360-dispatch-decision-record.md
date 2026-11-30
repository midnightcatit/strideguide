# Record the file-first Agent Manager dispatch decision

From CodeRabbit on PR #360 (maintainability finding, comment
[4740212112](https://github.com/midnightcatit/strideguide/pull/360#discussion_r4740212112)).

**Finding.** The dispatch guide (`.kilo/command/dispatch-agent-manager.md`) makes
file-first payload validation mandatory: write the payload to a temp file, run the
checker until it passes, then send the file contents. `AGENTS.md` asks a settled
decision to be recorded in `docs/decisions.md`, and no entry covers this one.

**Why deferred.** It is a process/tooling record rather than a code behaviour, and
`docs/decisions.md` is the app/system decisions log. The decision is written in
`AGENTS.md` and the command doc, so the rule is not lost; only the decisions entry
is missing.

**Pick it up when.** Tooling or process decisions are next recorded, or the next
time the Agent Manager dispatch rule changes.
