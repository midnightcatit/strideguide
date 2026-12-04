# Design system pass: type, headers and dividers

Status: **implemented.** Written 2026-12-03 after a read-only pass over `apps/web`;
shipped in the PR that carries this document, which supersedes PR #376 (the
plan-only PR).

## Why this exists

The token foundation is strong (colour, `--dur-*` motion, z-scale, `--tap-min`, one
page container), and `docs/design-spacing.md` already fixes the vertical rhythm. What
is missing is anything shared for **type, headers and dividers**, so those three drift
per page. This pass adds the missing primitives and migrates the app onto them.

## Findings (from the 2026-12-03 pass)

1. **No shared type scale.** Typography is inline everywhere, so one role renders
   differently across pages:
   - Page title: `font-display text-2xl font-bold` almost everywhere, but
     `text-3xl font-bold` on `/privacy` and `/terms`.
   - Section title: `text-lg font-bold` (31 sites) vs `text-lg font-semibold` (23) vs
     `text-base font-bold` / `font-semibold` (7).
   - Eyebrow: `tabular text-xs uppercase tracking-widest text-steel` is copy-pasted
     about 99 times; only `MetricHeader` and `SectionHeader` centralise it.
2. **Three header components plus inline headings.** `SettingsHeader`, `MetricHeader`
   and `SectionHeader` overlap, and many pages render their own
   `<h1 class="font-display mt-1 text-2xl font-bold">`. Heading level (h1/h2/h4) drifts
   from the visual style (admin mixes h2/h3/h4 at `text-lg`/`text-base`).
3. **Titles repeat the breadcrumb.** The app header already names the page, then the
   page renders a title and sometimes an eyebrow, so a page can carry up to three
   names. `MetricHeader`'s own comment admits the redundancy.
4. **Dividers are ad hoc.** Three idioms with no shared primitive:
   - `<hr class="my-6 border-hairline">` (8 sites, `my-3` inside cards, `my-6` on pages),
   - `border-t` / `border-b border-hairline` (26 each),
   - `divide-y divide-hairline` (9+), plus `border-y` and rounded-border combinations.
   Some sections separate with a rule, some with whitespace, some with nothing.
5. **Spacing rhythm drifts.** Rows are `px-4 py-3` mostly, with `py-2.5` / `py-2`
   variants. Section spacing is owned by `SectionHeader` in some places and set ad hoc
   (`mb-1` / `mb-3`) in others. Header margins are `mb-7` in the components but
   `mt-1` / `mt-3` inline.

## Decisions (agreed 2026-12-03)

- **One shared type scale**, as Tailwind v4 `@utility` (or a small component-class set
  in `app.css`), and migrate the app onto it in **one PR**.
- **Section title weight: semibold.** One weight for the section role.
- **Fold `/privacy` and `/terms` into the same scale** rather than keeping a separate
  `3xl` treatment.
- **Dividers by intent:** `divide-y` for lists, one `.divider` primitive for prose
  sections. Retire the inline `<hr>` and the one-off `border-t`/`border-b` combinations.

## Plan

### 1. Shared type utilities (`apps/web/src/app.css`, next to the motion and overlay utilities)

Add a small, named set so a role has one definition. Suggested:

 - `.page-title`: `font-display text-2xl font-bold` (the legal pages drop to this).
 - `.section-title`: `font-display text-lg font-semibold`.
 - `.card-title`: `font-display text-base font-semibold`.
 - `.eyebrow`: body type, `text-xs uppercase tracking-widest text-steel`; values keep `tabular`.
 - `.divider`: hairline top border with a consistent section margin.

### 2. Collapse the headers

- Keep one `PageHeader` (title, optional eyebrow), replacing `SettingsHeader` and
  `MetricHeader`.
- Keep one `SectionHeader`, and route every section heading through it (it already owns
  the `mt-7` / `mb-2` rhythm from `docs/design-spacing.md`).
- Stop inlining `<h1>` / `<h2>` page and section headings.

### 3. Divider primitive

- `.divider` for prose sections (replaces the 8 `<hr>` sites and the `border-t`/`border-b`
  one-offs).
- `divide-y divide-hairline` stays the idiom for list rows, and the two are documented
  so the choice is not per-page.

### 4. Migration

- Replace the inline eyebrow sites with `.eyebrow`. 87 were migrated; the
  status-coloured eyebrows and the 10px card labels were left as one-offs
  because `.eyebrow` sets the colour and size and would override theirs.
- Replace the 31 + 23 + 7 section headings with `.section-title`.
- Replace the `<hr>` and ad hoc borders with `.divider` or `divide-y`.
- Fold `/privacy` and `/terms` onto `.page-title` / `.section-title`.
- Resolve the breadcrumb/title repetition: keep the page title as primary and quiet the
  breadcrumb, or drop the title where the trail already names the page. Decide in the PR.

### 5. Verify

- `pnpm typecheck`, `pnpm -r --if-present run test`, `pnpm build`.
- Visual check in light and dark, at 320px and 390px, on: `/today`, `/calendar`,
  `/progress`, `/progress/plan`, a session detail, and `/settings` plus one admin page.
- No layout regressions from the divider changes (watch card and list spacing).

## Open questions, settled in the PR

- **Breadcrumb/title relationship**: the page title is the primary name. The app
  breadcrumb's current item drops from `text-ink` to `text-steel`, so the whole
  trail reads as one quiet line and weight alone marks where you are.
- **`.divider` and cards**: `.divider` covers page-level rules (the `my-6` `<hr>`
  sites). A card keeps its own `my-3` border, because the card owns its internal
  rhythm the way `SectionHeader` does with `topGap={false}`. Container rules
  (`border-t ... pt-6`) also stay: their grid parent owns the gap, so a margin
  would double it.
- **Headings larger than `.page-title`**: none in the app shell. The sign-in
  hero keeps its responsive `text-3xl sm:text-4xl`, because it is a landing
  surface, not a page inside the shell.

## Out of scope

- Colour, motion, z-scale and tap-target tokens (already sound).
- Vertical rhythm values: `docs/design-spacing.md` stays the source of truth.
