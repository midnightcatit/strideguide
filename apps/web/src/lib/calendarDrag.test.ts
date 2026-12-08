import { describe, expect, it } from 'vitest';
import {
	DRAG_FLICK_VELOCITY,
	DRAG_MIN_FLICK_DISTANCE,
	dragStep,
} from './calendarDrag';

// A 300px strip, so the distance threshold is 75px.
const WIDTH = 300;

describe('dragStep', () => {
	it('steps forward when the finger drags left past the distance threshold', () => {
		expect(dragStep(-120, 0, WIDTH)).toBe(1);
	});

	it('steps back when the finger drags right past the distance threshold', () => {
		expect(dragStep(120, 0, WIDTH)).toBe(-1);
	});

	it('snaps back on a short slow drag', () => {
		expect(dragStep(-40, 0, WIDTH)).toBe(0);
		expect(dragStep(40, 0, WIDTH)).toBe(0);
		expect(dragStep(0, 0, WIDTH)).toBe(0);
	});

	it('lets a fast flick step even when the finger barely moved', () => {
		expect(dragStep(-30, -1.2, WIDTH)).toBe(1);
		expect(dragStep(30, 1.2, WIDTH)).toBe(-1);
	});

	it('ignores a flick that is shorter than the minimum flick distance', () => {
		expect(dragStep(-(DRAG_MIN_FLICK_DISTANCE - 1), -1.5, WIDTH)).toBe(0);
	});

	it('treats the distance and velocity thresholds as inclusive', () => {
		expect(dragStep(-WIDTH * 0.25, 0, WIDTH)).toBe(1);
		expect(dragStep(-(WIDTH * 0.25 - 0.1), 0, WIDTH)).toBe(0);
		expect(dragStep(-DRAG_MIN_FLICK_DISTANCE, -DRAG_FLICK_VELOCITY, WIDTH)).toBe(1);
	});

	// The regression this guards: a long drag or a hard flick can never advance
	// more than one month, in either direction.
	it('clamps any drag to a single month', () => {
		expect(dragStep(-WIDTH * 2, -5, WIDTH)).toBe(1);
		expect(dragStep(WIDTH * 2, 5, WIDTH)).toBe(-1);
	});

	it('is inert before the strip has a measured width', () => {
		expect(dragStep(-120, -1, 0)).toBe(0);
	});
});
