# The prompt standard

Every prompt the app sends a model follows this standard. It exists because a
prompt is a contract: the model is given only grounded facts, told exactly what
to produce, and every reply is validated before a person reads it. The standard
is enforced in code, not by discipline. The shared pieces live in
`packages/shared/src/prompt.ts`, and the writing guard and the tests below keep
a new prompt from drifting off it.

## The parts of every prompt

A prompt is assembled from these parts, in this order, by `writingSystemPrompt`:

1. **The writing rules.** `WRITING_RULES` (no em dashes, no AI tells, no emoji or
   markdown, plain and specific, no invented research, no medical advice). They
   are embedded by the builder, so a prompt cannot omit them.
2. **Role and job.** One line on who the model is, and one line on the single
   thing it is doing. A prompt that needs two jobs needs two prompts.
3. **Facts you may use.** The grounded facts, and the rule that follows them: use
   only these, and never invent a number, a distance, a pace, a name or a claim.
4. **Output.** The explicit contract: the JSON shape, or the enumerated set of
   allowed parts, or "only the paragraph, nothing before or after it". The caller
   validates it, and the reply is rejected when it does not match.
5. **Scope.** What is in scope, and what to do out of scope: say plainly what
   would be needed rather than guessing. For a health question, redirect to a
   professional.
6. **Rules.** Anything specific to this prompt (name the key sessions, do not
   restate the title, and so on).

`writingSystemPrompt(spec)` returns the system message. The caller puts the facts
for this call in the user message.

## Ground only in facts

The engine computes every number. A model never writes a distance, a pace or a
count it was not given. That boundary is old, and the prompt states it, but a
prompt is not a guarantee, so a deterministic gate holds it.

`gateGroundedText(candidate, opts)` cleans a reply with `sanitizeText`, then keeps
it only when all of these hold:

- it is non-empty after cleaning,
- it is within `maxLength`,
- when an original line is given, it stays within the length ratio and over the
  content overlap of that line (so a rewrite is still the same claim),
- when `banUnits` is set, it carries no distance in kilometres or miles and no
  pace, in digits or in words,
- every number in it already appears in the facts the model was given, in digits
  or in words.

It returns the cleaned text, or the rule that rejected it, so the caller can keep
its deterministic fallback and record why. `checkGroundedText` is the same check
on already-cleaned text, for a caller that cleans a line itself.

The gate is shared on purpose. The session why, the week paragraph, the day
insight, the plan review and the training note all used to carry their own copy of
the number and distance checks. They now share one, so a fix or a stricter rule
lands everywhere at once.

## Robustness around the call

The wording is half of it. The call around it has to be sound too.

- **Input validation.** A prompt with no weeks, no facts or no focus is not sent:
  the caller returns its empty state or fallback instead.
- **A retry.** A dropped call (a rate limit, a slow response) is retried once
  before falling back. A reply that came back but failed the gate is not retried:
  the model did answer, and a repeat is unlikely to read any better.
- **A deterministic fallback.** Every prompt has one. The session why keeps the
  engine's own reason, the week paragraph keeps its template, the day insight
  falls back to the empty state, the plan review and the training note keep their
  deterministic text. A model failure never leaves a blank.
- **Batching, so one error is not the whole batch.** A plan can run past twenty
  weeks. One call for all of them runs past the output cap, the reply truncates,
  and it reads as no reply at all. The shaping, the week paragraphs and the
  session whys each send bounded batches, so a single dropped call costs one
  batch, not the pass.
- **Sane limits.** Each call sets a `maxTokens` sized to its output and a
  `timeoutMs`, rather than leaving the provider default.
- **No silent loss.** A rejected or missing reply is recorded (a failure row, or
  a reject count by rule) so a fallback run is visible instead of invisible.

## The paths, and what each one produces

| Caller                                     | Produces                                    | Validated by                                                        | Falls back to                             |
| ------------------------------------------ | ------------------------------------------- | ------------------------------------------------------------------- | ----------------------------------------- |
| `apps/api/src/lib/plan-shape.ts`           | per-week typed intents and a short emphasis | closed-set `pickEnum`, array length, `sanitizeText`                 | a null shape, so the engine's plan stands |
| `packages/shared/src/plan/why-rephrase.ts` | a short note per session                    | `gateWhyDetail` (empty, too long, ratio, distance, number, overlap) | the engine's structural reason            |
| `apps/api/src/lib/week-narration.ts`       | one paragraph per week                      | `gateWeekNarrationDetail` (empty, too long, distance, number)       | the deterministic week template           |
| `apps/api/src/lib/narration.ts`            | one plan-review paragraph                   | `gatePlanReview` (distance, number, length)                         | the deterministic review                  |
| `apps/api/src/lib/insights.ts`             | one day read                                | `gateInsight` (number, length; units allowed here)                  | the empty state                           |
| `apps/api/src/routes/ai.ts`                | a coach reply                               | the safety classifier, `sanitizeText`, a length cap                 | a plain unavailable reply                 |
| `apps/api/src/cron.ts`                     | a nightly or weekly training note           | `gateTrainingNote` (distance, number, length)                       | the deterministic note                    |

The typed model path (`apps/api/src/lib/jev.ts`, `coach-safety.ts`) returns
choices, never prose, so it is out of this standard.

## The guards that keep it honest

- `packages/shared/src/prompt.test.ts` covers the builder and the gate.
- `packages/shared/src/writing-guard.test.ts` finds every path that calls the
  prose router and fails when one is missing the writing rules or the sanitizer.
- `packages/shared/src/system-map.test.ts` keeps the SYSTEM.md invariant rows
  true, including the prompt standard row.

A new prompt follows the standard by building with `writingSystemPrompt`, passing
its reply through `gateGroundedText`, and adding a fallback. The writing guard
catches the first two; the tests record the behaviour.
