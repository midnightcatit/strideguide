import { describe, expect, it } from 'vitest';
import { settleStep } from './calendarCarousel';

describe('settleStep', () => {
	// The centre pane rests one pane-width in; a step of zero means no move.
	it('reads the centre pane as no step', () => {
		expect(settleStep(300, 300)).toBe(0);
	});

	it('steps back one month when the previous pane rests to the left', () => {
		expect(settleStep(0, 300)).toBe(-1);
	});

	it('steps forward one month when the next pane rests to the right', () => {
		expect(settleStep(600, 300)).toBe(1);
	});

	// The regression this guards: a hard swipe can carry two panes over before
	// the snap holds, and it must still advance exactly one month.
	it('clamps a two-pane overshoot to a single month, both directions', () => {
		expect(settleStep(900, 300)).toBe(1);
		expect(settleStep(-300, 300)).toBe(-1);
	});

	it('treats a position within tolerance of the centre as no step', () => {
		expect(settleStep(301, 300)).toBe(0);
		expect(settleStep(298, 300)).toBe(0);
		expect(settleStep(303, 300)).toBe(1);
	});

	it('is inert before the container has a measured width', () => {
		expect(settleStep(0, 0)).toBe(0);
	});
});
