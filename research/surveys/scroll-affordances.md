# Scroll affordances: how to signal a container scrolls

A short note recording the patterns for showing that a scroll container has more
content, and why onboarding draws a soft gradient edge rather than a scrollbar or
a shadow.

## Sources

- CSS-Tricks, "Scroll Shadows" (2021), https://css-tricks.com/scroll-shadows/.
  The idea comes from Roman Komarov and was popularized by Lea Verou. Four
  background gradients with `background-attachment: local` reveal a shadow at the
  top or bottom edge only while there is still content to scroll toward. The
  article also records that the technique broke on iOS Safari from 13 onward, and
  that scroll-driven animations are a newer route to the same effect.
- CSS-Tricks, "Unleash the Power of Scroll-Driven Animations", Geoff Graham
  (2024-10-21),
  https://css-tricks.com/unleash-the-power-of-scroll-driven-animations/. The
  section "Add Scroll Shadows to a Scroll Container" modernizes the trick with
  sticky pseudo-elements driven by `animation-timeline: scroll()` and
  `animation-range`, including a `detect-scroll` trick that hides the shadow when
  nothing overflows. It gates everything behind
  `@supports (animation-timeline: scroll()) and (animation-range: 0% 100%)`, so the
  effect is absent where the feature is unsupported.
- MDN, "mask-image",
  https://developer.mozilla.org/en-US/docs/Web/CSS/mask-image. A `linear-gradient`
  used as a mask fades an element's edge by alpha, which is the cleanest way to
  fade content into the surface without covering it. Baseline widely available
  since December 2023.
- Apple, Human Interface Guidelines, "Scroll views" (2026),
  https://developer.apple.com/design/human-interface-guidelines/scroll-views.
  "Make it apparent when content is scrollable": because scroll indicators are not
  always visible, showing partial content at the edge is a considerate cue. It
  describes the *soft scroll edge effect* as a variable-blur separation between a
  bar and the content behind it, and warns to "avoid putting a scroll view inside
  another scroll view with the same orientation".
- Internal, `research/audits/affordance-a11y.json` (finding CAROUSEL-1). Records
  that the app hides scrollbars app-wide and draws its own affordances (carousel
  dots, the week strip), and recommends keyboard-operable scroll regions.

## What onboarding does

Stride Guide hides scrollbars everywhere and leans on drawn affordances, so a
scrollbar is out. Onboarding uses a soft gradient edge: a short gradient from the
page surface colour to transparent, drawn over the content at the top and bottom
of a scroll region, faded in only when that edge can still scroll. It is the
"partial content at the edge" cue from the HIG, applied as a fade rather than a
cut, and it reads on any surface through the `--scroll-edge-color` variable.

Why not the older scroll-shadow with `background-attachment: local`: it needs a
flat background and is unreliable on iOS Safari. Why not only the scroll-driven
version: it is gated behind a support check, so Firefox and older Safari would get
no cue at all. A small JS measure (scroll position against scroll size, recomputed
on scroll and on a `ResizeObserver`) gives the same reveal everywhere, and the
only motion is a short opacity transition that `prefers-reduced-motion` turns off.

`ScrollArea.svelte` implements this. Two notes on the choices around it:

- **No nested same-axis scroll.** The favourites picker already caps its own lists
  from the `sm` breakpoint up, so onboarding caps the whole picker only below `sm`
  (`max-h-[45vh] sm:max-h-none`); at any one breakpoint only one vertical scroller
  is live, which is the case the HIG warns about.
- **Keyboard access comes through focus.** Each capped region holds focusable
  controls (inputs, buttons), so a keyboard user reaches and scrolls it by tabbing
  in, and the region is not given its own tab stop. Each carries `role="region"`
  with the step title as its name.
