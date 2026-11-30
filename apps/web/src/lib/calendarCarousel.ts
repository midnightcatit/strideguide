/**
 * The swipe carousel settles on one of its three panes: the previous month, the
 * browsed month, or the next. The centre pane sits one pane-width in, so its
 * rest position is `scrollLeft === width`. Any rest away from the centre is a
 * gesture, and the step is clamped to a single month in the direction the
 * runner travelled: a hard or fast swipe that carries two panes over still
 * counts as one month, so it can never skip ahead.
 *
 * `tolerance` absorbs sub-pixel scroll positions (zoom, fractional device pixel
 * ratios) so a pane resting on the centre is not read as a small gesture.
 */
export function settleStep(scrollLeft: number, width: number, tolerance = 2): -1 | 0 | 1 {
	if (width <= 0) return 0;
	const delta = scrollLeft - width;
	if (Math.abs(delta) <= tolerance) return 0;
	return delta > 0 ? 1 : -1;
}
