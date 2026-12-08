/**
 * Decide how far a horizontal drag should advance the month strip. The finger
 * pulls the three panes; on release the distance travelled and the release
 * velocity decide the step, so a fast flick counts even when the finger did not
 * travel far, and a longer drag past the distance threshold counts on its own.
 * A short slow drag is rejected, and the strip snaps back with no month change.
 *
 * `dx` is the pointer delta in pixels, positive to the right. The strip reveals
 * the next month when the finger moves left, so a negative `dx` steps forward
 * (+1) and a positive `dx` steps back (-1). `velocity` is in pixels per
 * millisecond with the same sign convention. The result is clamped to a single
 * month, so no drag or flick can ever skip ahead.
 */
export const DRAG_DISTANCE_FRACTION = 0.25;
export const DRAG_FLICK_VELOCITY = 0.35;
export const DRAG_MIN_FLICK_DISTANCE = 20;

export function dragStep(dx: number, velocity: number, width: number): -1 | 0 | 1 {
	if (width <= 0) return 0;
	const distance = Math.abs(dx);
	const speed = Math.abs(velocity);
	if (speed >= DRAG_FLICK_VELOCITY && distance >= DRAG_MIN_FLICK_DISTANCE) {
		return velocity < 0 ? 1 : -1;
	}
	if (distance >= width * DRAG_DISTANCE_FRACTION) {
		return dx < 0 ? 1 : -1;
	}
	return 0;
}
