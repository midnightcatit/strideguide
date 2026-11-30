---
description: Start or act on Agent Manager sessions with a validated payload
---

# Dispatch Agent Manager

Use this whenever you call `agent_manager`. The tool has one schema for two
operations, and a start request is easy to get wrong: the brief goes in
`tasks[].prompt`, and a task that carries `model`, `provider`, `variant` or
`agent` without its own `prompt` is rejected. Three invalid-argument calls in a
row abort the turn, so validate before sending.

## Steps

1. **Write the payload to a file, never in the repo.** Use the session temp
   directory (the pre-approved `…/T/kilo` path) or `mktemp`. One file per
   dispatch, so two sessions never write the same file. Keep the `X`s at the end
   of the template: BSD `mktemp` (macOS) only replaces trailing `X`s, so a
   `name-XXXXXX.json` template makes one literal file and a second dispatch then
   fails.
   ```bash
   tmp="$(mktemp "${TMPDIR:-/tmp}/am-payload-XXXXXX")"
   ```
2. **Fill in the template below.** Change only `tasks[].name`,
   `tasks[].branchName`, `tasks[].baseBranch`, and `tasks[].prompt`. Leave every
   other field exactly as written.
3. **Validate the file.** Fix it until this passes:
   ```bash
   pnpm check:am-payload "$tmp"
   ```
4. **Call `agent_manager` with exactly the file's contents.** Send the JSON
   byte-for-byte as validated: `action` null, `mode` "worktree", `versions`
   false, the `tasks` array, and every other top-level field `null`. Add no keys.
5. **Confirm.** Call `agent_manager` with `{ "action": "list" }` and check the
   sessions and worktrees exist.

## Canonical start payload

Every top-level field is present. The only fields you edit are inside `tasks`.

```json
{
  "action": null,
  "mode": "worktree",
  "versions": false,
  "tasks": [
    {
      "name": "short card name",
      "branchName": "feat/example",
      "baseBranch": "main",
      "prompt": "The full brief goes here, inside tasks[].prompt."
    }
  ],
  "worktreeID": null,
  "filter": null,
  "sessionID": null,
  "prompt": null,
  "replyTo": null,
  "sectionID": null,
  "questionID": null,
  "answers": null
}
```

Other actions (`list`, `prompt`, `stop`, `move`, `answer`) set `action` to the
string, put a follow-up instruction in the top-level `prompt` only for
`prompt`, and leave `tasks`, `mode` and `versions` null.

## Never

- Put the brief in the top-level `prompt` on a start request.
- Add `model`, `provider`, `variant` or `agent` to a task without a `prompt`.
- Add a key the schema does not define. The validator rejects unknown keys.
