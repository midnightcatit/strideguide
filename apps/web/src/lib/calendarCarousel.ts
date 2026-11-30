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

export interface SettleDecision {
	/** Months to move for this settle: -1, 0 or 1. */
	step: -1 | 0 | 1;
	/** Whether the contact has now spent its one step. */
	stepped: boolean;
	/** Whether the carousel should be put back on the centre pane. */
	recentre: boolean;
}

/**
 * The decision for one settle, including the one-step-per-contact guard. A
 * single touch contact may advance at most one month, so once a contact has
 * stepped, a later settle in that same contact is inert even though the
 * carousel has drifted off-centre again. That is the long drag that pauses, is
 * recentred under the finger by its own step, then pauses once more: without
 * the guard the second pause would step a second month. The caller owns the
 * `stepped` flag and clears it when a new contact begins.
 *
 * `recentre` is set whenever the carousel has left the centre, so a spent
 * contact that drifts off-centre again is put back on the centre pane even
 * though it does not step. Without it the carousel would rest on an inert
 * adjacent pane while the title and URL still name the centre month.
 */
export function settleDecision(
	scrollLeft: number,
	width: number,
	stepped: boolean,
	tolerance = 2,
): SettleDecision {
	const offCentre = width > 0 && Math.abs(scrollLeft - width) > tolerance;
	const step = stepped ? 0 : settleStep(scrollLeft, width, tolerance);
	return { step, stepped: stepped || step !== 0, recentre: offCentre };
}
