# Design system pass: type, headers and dividers

Status: **implemented, in this PR.** Written 2026-12-03 after a read-only pass
over `apps/web`; the counts below are what landed.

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
     about 103 times; only `MetricHeader` and `SectionHeader` centralise it.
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
 - `.eyebrow`: `tabular text-xs uppercase tracking-widest text-steel`.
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

- Replace the ~103 inline eyebrow sites with `.eyebrow`.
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

## Open questions, answered in the PR

- **Breadcrumb/title:** the page title is the page's primary name. The breadcrumb
  got quieter, not smaller: the current crumb keeps `font-medium` but drops from
  `text-ink` to `text-steel`, so the whole trail sits on one quiet tone and the
  title below carries the full contrast. `aria-current="page"` still marks the
  position for assistive tech.
- **Inside-card dividers:** cards keep their own tighter gap. `.divider`
  defaults to space-6 above and below; inside a card the call site writes
  `divider my-3`, and a block whose parent grid gap already sits above it writes
  `divider m-0 pt-6`. The rule sits in the components layer so those margin
  utilities can compose with it instead of restating the border.
- **Headings larger than `.page-title`:** three, all deliberate. `SignIn`'s hero
  (`text-3xl sm:text-4xl`), the plan-complete and race celebration cards
  (`text-2xl leading-tight`), and `SessionPlayer`'s compact `text-xl` chrome
  title. The onboarding titles stay as they are while PR #378 edits that file.

## What landed

- **Migration counts:** 68 eyebrows, 40 section titles, 10 page-title sites
  (PageHeader's own heading serves 20 pages), 2 card titles, 16 dividers (the 8
  `<hr>` elements and the 8 one-off `border-t` block rules: settings training,
  account, profile, and the log form).
- **Headers:** one `PageHeader` replaced `SettingsHeader` and `MetricHeader`
  (18 call sites), and two hand-rolled copies of the same heading (`/progress`,
  `/settings`) now use it. `SectionHeader` stays the section header and draws
  its eyebrow from the shared class. `docs/design-spacing.md` now names
  `PageHeader` where it used to name the two deleted components.
- **Left alone, deliberately:**
  - `routes/onboarding/+page.svelte` entirely (14 eyebrows, 3 titles, 1 border
    rule): PR #378 edits that file and every one of those lines sits inside its
    diff. They migrate when it lands.
  - Sheet and dialog titles: seven sheets use `text-lg font-medium` and three
    dialogs `text-lg font-bold`. That drift is real, but the plan never decided
    a role for overlay titles, so it is flagged instead of guessed at.
  - `FavoritePicker`'s two `text-base font-bold` headings (PR #378 edits it),
    the `text-[10px]` labels on the small preview cards (a smaller size on
    purpose), and two `LogSheet` legends that are form labels rather than
    eyebrows.
  - List rows that pair `space-y` with a per-row `border-b` (TopListCard,
    MoveList, DrillList): converting them to `divide-y` would drop the gap
    between rows, so they are not the `divide-y` idiom yet. Structural borders
    (sheet frames, sticky bars, table rules) keep their own treatment.

## Out of scope

- Colour, motion, z-scale and tap-target tokens (already sound).
- Vertical rhythm values: `docs/design-spacing.md` stays the source of truth.
